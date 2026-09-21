import { app, BrowserWindow, ipcMain, safeStorage, shell } from 'electron';
import path from 'node:path';
import Database from 'better-sqlite3';
import fs from 'node:fs';

// __dirname is natively available in CommonJS
process.env.APP_ROOT = path.join(__dirname, '..');

// Use ['ENV_NAME'] avoid vite:define plugin - Vite@2.x
export const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL'];
export const MAIN_DIST = path.join(process.env.APP_ROOT, 'dist-electron');
export const RENDERER_DIST = path.join(process.env.APP_ROOT, 'dist');

process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL ? path.join(process.env.APP_ROOT, 'public') : RENDERER_DIST;

let win: BrowserWindow | null;

// Initialize SQLite Database
const dbPath = path.join(app.getPath('userData'), 'handshake.db');
console.log('[MAIN] Database path:', dbPath);
let db: any;
try {
  db = new Database(dbPath);
  console.log('[MAIN] SQLite Database initialized successfully!');
  db.pragma('journal_mode = WAL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS store (
      key TEXT PRIMARY KEY,
      value TEXT
    )
  `);
} catch (err) {
  console.error('[MAIN] SQLite Error:', err);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1200,
    height: 800,
    icon: path.join(process.env.VITE_PUBLIC, 'Logo.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  if (VITE_DEV_SERVER_URL) {
    win.loadURL(VITE_DEV_SERVER_URL);
  } else {
    win.loadFile(path.join(RENDERER_DIST, 'index.html'));
  }
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
    win = null;
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

import * as http from 'node:http';

let webhookServer: http.Server | null = null;

import * as crypto from 'node:crypto';

function getSecureStore(key: string): string | null {
  try {
    const row = db.prepare('SELECT value FROM store WHERE key = ?').get(key) as { value: string } | undefined;
    if (!row || !row.value) return null;
    if (safeStorage.isEncryptionAvailable()) {
      return safeStorage.decryptString(Buffer.from(row.value, 'base64'));
    }
    return row.value;
  } catch (e) {
    return null;
  }
}

function verifySvix(secret: string, headers: any, rawBody: string): boolean {
  try {
    const lowerHeaders: Record<string, string> = {};
    for (const k in headers) lowerHeaders[k.toLowerCase()] = headers[k];
    const svixId = lowerHeaders['svix-id'];
    const svixTimestamp = lowerHeaders['svix-timestamp'];
    const svixSignature = lowerHeaders['svix-signature'];
    if (!svixId || !svixTimestamp || !svixSignature) return false;
    
    const signedContent = `${svixId}.${svixTimestamp}.${rawBody}`;
    const secretB64 = secret.replace(/^whsec_/, '');
    const secretBytes = Buffer.from(secretB64, 'base64');
    
    const hmac = crypto.createHmac('sha256', secretBytes);
    hmac.update(signedContent);
    const computedSignature = hmac.digest('base64');
    
    const signatures = svixSignature.split(',').map((s: string) => s.split('v1=')[1]);
    return signatures.includes(computedSignature);
  } catch(e) {
    return false;
  }
}

import { checkBrowserHealth, openBrowserAndNavigate, extractProfileData, executeSearch, ensureBrowserRunning } from './playwrightLinkedIn';

app.whenReady().then(() => {
  ipcMain.handle('linkedin:ensure-browser', async () => {
    try {
      return await ensureBrowserRunning();
    } catch (e: any) {
      return { success: false, health: 'error', errorReason: e.message };
    }
  });

  ipcMain.handle('linkedin:check-health', async () => {
    return await checkBrowserHealth();
  });

  ipcMain.handle('linkedin:open-profile', async (_, url: string) => {
    try {
      return await openBrowserAndNavigate(url);
    } catch (e: any) {
      return { success: false, errorReason: e.message, health: 'error' };
    }
  });

  ipcMain.handle('linkedin:extract-profile', async (_, url: string) => {
    try {
      return await extractProfileData(url);
    } catch (e: any) {
      return { success: false, health: 'error', data: null };
    }
  });

  ipcMain.handle('linkedin:search', async (_, spec: any) => {
    try {
      return await executeSearch(spec);
    } catch (e: any) {
      return { success: false, health: 'error', results: [] };
    }
  });

  ipcMain.handle('linkedin:discover-people', async (_, url: string) => {
    try {
      return await discoverPeople(url);
    } catch (e: any) {
      return { success: false, results: [] };
    }
  });

  ipcMain.handle('diagnostics:open-folder', async () => {
    const diagDir = path.join(app.getPath('userData'), 'diagnostics');
    if (!fs.existsSync(diagDir)) fs.mkdirSync(diagDir, { recursive: true });
    await shell.openPath(diagDir);
  });

  ipcMain.handle('diagnostics:open-latest', async () => {
    const diagPath = path.join(app.getPath('userData'), 'diagnostics', 'm35.10.2_linkedin_runtime.json');
    if (fs.existsSync(diagPath)) {
      await shell.openPath(diagPath);
    }
  });

  ipcMain.handle('diagnostics:get-latest', async () => {
    const diagPath = path.join(app.getPath('userData'), 'diagnostics', 'm35.10.2_linkedin_runtime.json');
    if (fs.existsSync(diagPath)) {
      try {
        return { path: diagPath, content: JSON.parse(fs.readFileSync(diagPath, 'utf-8')) };
      } catch (e) {
        return null;
      }
    }
    return null;
  });

  // existing webhook handlers...

  ipcMain.handle('webhook:start', (_, port: number) => {
    if (webhookServer) return true;
    webhookServer = http.createServer((req, res) => {
      let body = '';
      req.on('data', chunk => body += chunk.toString());
      req.on('end', () => {
        const headers = req.headers;
        let authenticity = 'unverified';
        
        const secret = getSecureStore('RESEND_WEBHOOK_SECRET');
        if (secret) {
          authenticity = verifySvix(secret, headers, body) ? 'verified' : 'failed';
        }
        
        if (win) win.webContents.send('webhook:received', { body, headers, authenticity });
        res.writeHead(200);
        res.end('OK');
      });
    });
    webhookServer.listen(port, () => console.log('[MAIN] Webhook server listening on ' + port));
    return true;
  });
  ipcMain.handle('webhook:stop', () => {
    if (webhookServer) {
      webhookServer.close();
      webhookServer = null;
      console.log('[MAIN] Webhook server stopped.');
    }
    return true;
  });

  // IPC Handlers for Persistence Adapter
  ipcMain.handle('store:get', (_, key: string) => {
    try {
      const row = db.prepare('SELECT value FROM store WHERE key = ?').get(key) as { value: string } | undefined;
      return row ? row.value : null;
    } catch (err) {
      console.error('Failed to get from store', err);
      return null;
    }
  });

  ipcMain.handle('store:set', (_, key: string, value: string) => {
    try {
      db.prepare('INSERT INTO store (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
      return true;
    } catch (err) {
      console.error('Failed to set in store', err);
      return false;
    }
  });

  ipcMain.handle('store:remove', (_, key: string) => {
    try {
      db.prepare('DELETE FROM store WHERE key = ?').run(key);
      return true;
    } catch (err) {
      console.error('Failed to remove from store', err);
      return false;
    }
  });

  // Secure Storage for Credentials (M23.1)
  ipcMain.handle('store:get-secure', (_, key: string) => {
    try {
      const row = db.prepare('SELECT value FROM store WHERE key = ?').get(key) as { value: string } | undefined;
      if (!row || !row.value) return null;
      
      if (safeStorage.isEncryptionAvailable()) {
        const buffer = Buffer.from(row.value, 'base64');
        return safeStorage.decryptString(buffer);
      } else {
        // Fallback for systems without secure storage
        return row.value;
      }
    } catch (err) {
      console.error('Failed to decrypt from secure store', err);
      return null;
    }
  });

  ipcMain.handle('store:set-secure', (_, key: string, value: string) => {
    try {
      let finalValue = value;
      if (safeStorage.isEncryptionAvailable()) {
        finalValue = safeStorage.encryptString(value).toString('base64');
      }
      db.prepare('INSERT INTO store (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, finalValue);
      return true;
    } catch (err) {
      console.error('Failed to encrypt to secure store', err);
      return false;
    }
  });

  
  // IPC Handler for Web Fetching (Bypassing CORS for People Discovery)
  ipcMain.handle('web:fetch', async (_, url) => {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
      });
      if (!response.ok) {
        return { success: false, status: response.status, error: response.statusText };
      }
      const text = await response.text();
      return { success: true, status: response.status, data: text };
    } catch (err) {
      return { success: false, status: 500, error: err.message };
    }
  });

  createWindow();
});
