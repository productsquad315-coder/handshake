import { ipcRenderer, contextBridge } from 'electron';

// Expose minimal API to the renderer to interact with the Main Process SQLite store
contextBridge.exposeInMainWorld('electronAPI', {
  storeGet: (key: string) => ipcRenderer.invoke('store:get', key),
  storeSet: (key: string, value: string) => ipcRenderer.invoke('store:set', key, value),
  storeRemove: (key: string) => ipcRenderer.invoke('store:remove', key),
  // M23.1 Secure Storage
  storeGetSecure: (key: string) => ipcRenderer.invoke('store:get-secure', key),
  storeSetSecure: (key: string, value: string) => ipcRenderer.invoke('store:set-secure', key, value),
  webFetch: (url: string) => ipcRenderer.invoke('web:fetch', url),
  startWebhookServer: (port: number) => ipcRenderer.invoke('webhook:start', port),
  stopWebhookServer: () => ipcRenderer.invoke('webhook:stop'),

  onWebhookReceived: (callback: (data: any) => void) => {
    ipcRenderer.on('webhook:received', (_, data) => callback(data));
  },
  linkedin: {
    ensureBrowserRunning: () => ipcRenderer.invoke('linkedin:ensure-browser'),
    checkHealth: () => ipcRenderer.invoke('linkedin:check-health'),
    openProfile: (url: string) => ipcRenderer.invoke('linkedin:open-profile', url),
    extractProfile: (url: string) => ipcRenderer.invoke('linkedin:extract-profile', url),
    search: (spec: any) => ipcRenderer.invoke('linkedin:search', spec),
    discoverPeople: (url: string) => ipcRenderer.invoke('linkedin:discover-people', url),
  },
  diagnostics: {
    openFolder: () => ipcRenderer.invoke('diagnostics:open-folder'),
    openLatest: () => ipcRenderer.invoke('diagnostics:open-latest'),
    getLatest: () => ipcRenderer.invoke('diagnostics:get-latest')
  }
});

