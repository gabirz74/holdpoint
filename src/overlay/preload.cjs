const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('overlay', {
  onRender: (run) => ipcRenderer.on('overlay', (_event, data) => run(data)),
});
