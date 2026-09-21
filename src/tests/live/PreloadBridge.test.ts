// @ts-nocheck
import * as fs from 'fs';
import * as path from 'path';

export async function runPreloadDiagnostic() {
  console.log('--- STARTING PRELOAD DIAGNOSTIC ---');

  // Test 1: Vite config validates CJS for preload
  const viteConfig = fs.readFileSync(path.join(process.cwd(), 'vite.config.ts'), 'utf-8');
  if (!viteConfig.includes("format: 'cjs'") || !viteConfig.includes("entryFileNames: '[name].cjs'")) {
    console.error('[DIAGNOSTIC] Vite config missing cjs output format for preload');
    return false;
  }
  console.log('[DIAGNOSTIC] SUCCESS: vite.config.ts configured for CJS preload.');

  // Test 2: Main.ts points to .cjs
  const mainTs = fs.readFileSync(path.join(process.cwd(), 'electron/main.ts'), 'utf-8');
  if (!mainTs.includes("preload: path.join(__dirname, 'preload.cjs')")) {
    console.error('[DIAGNOSTIC] main.ts is not pointing to preload.cjs');
    return false;
  }
  console.log('[DIAGNOSTIC] SUCCESS: main.ts references preload.cjs properly.');

  // Test 3: Preload exposes ensureBrowserRunning
  const preloadTs = fs.readFileSync(path.join(process.cwd(), 'electron/preload.ts'), 'utf-8');
  if (!preloadTs.includes("ensureBrowserRunning: () => ipcRenderer.invoke('linkedin:ensure-browser')")) {
    console.error('[DIAGNOSTIC] preload.ts missing ensureBrowserRunning IPC');
    return false;
  }
  console.log('[DIAGNOSTIC] SUCCESS: preload.ts exposes ensureBrowserRunning.');

  // Test 4: RealLinkedInBrowserProvider checks electronAPI accurately
  const providerTs = fs.readFileSync(path.join(process.cwd(), 'src/services/providers/RealLinkedInBrowserProvider.ts'), 'utf-8');
  if (!providerTs.includes("errorReason: 'Electron API unavailable'")) {
    console.error('[DIAGNOSTIC] RealLinkedInBrowserProvider missing errorReason surfacing.');
    return false;
  }
  console.log('[DIAGNOSTIC] SUCCESS: Renderer correctly handles missing API.');

  return true;
}

const isMain = import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}`;
if (isMain || process.argv[1].includes('PreloadBridge.test')) {
  runPreloadDiagnostic().then(success => {
    if (!success) process.exit(1);
    process.exit(0);
  });
}
