const { contextBridge, ipcRenderer } = require('electron');

/**
 * Secure preload bridge exposed to the UnarAi web application as `window.unaraiDesktop`.
 * Runs with contextIsolation: true and sandbox: true.
 */
contextBridge.exposeInMainWorld('unaraiDesktop', {
  isDesktop: true,
  platform: process.platform,
  arch: process.arch,
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
  },
  getAppInfo: () => ipcRenderer.invoke('desktop:get-app-info'),
  checkForUpdates: () => ipcRenderer.invoke('desktop:check-for-updates'),
  openExternal: (url) => ipcRenderer.invoke('desktop:open-external', url),
  retryLoad: () => ipcRenderer.invoke('desktop:retry-load'),
  switchMode: (mode) => ipcRenderer.invoke('desktop:switch-mode', mode),
  toggleMaximize: () => ipcRenderer.invoke('desktop:toggle-maximize'),
  minimize: () => ipcRenderer.invoke('desktop:minimize'),
  close: () => ipcRenderer.invoke('desktop:close'),
  onDeepLink: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const listener = (_event, url) => callback(url);
    ipcRenderer.on('desktop:deep-link', listener);
    return () => ipcRenderer.removeListener('desktop:deep-link', listener);
  },
  offline: {
    list: (userId) => ipcRenderer.invoke('desktop:offline-list', userId),
    download: (payload) => ipcRenderer.invoke('desktop:offline-download', payload),
    cancel: (lessonId) => ipcRenderer.invoke('desktop:offline-cancel', lessonId),
    delete: (lessonId) => ipcRenderer.invoke('desktop:offline-delete', lessonId),
    clearAll: (userId) => ipcRenderer.invoke('desktop:offline-clear', userId),
    getStreamUrl: (lessonId, userId = null) => ipcRenderer.invoke('desktop:offline-stream-url', lessonId, userId),
    onProgress: (callback) => {
      if (typeof callback !== 'function') return () => {};
      const listener = (_event, progress) => callback(progress);
      ipcRenderer.on('desktop:offline-progress', listener);
      return () => ipcRenderer.removeListener('desktop:offline-progress', listener);
    },
  },
});
