const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('fps', { ao: (fn) => ipcRenderer.on('fps', (_e, d) => fn(d)) });
