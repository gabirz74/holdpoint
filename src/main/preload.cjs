const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('holdpoint', {
  snapshot: () => ipcRenderer.invoke('snapshot'),
  onSnapshot: (run) => ipcRenderer.on('snapshot', (_event, data) => run(data)),
  update: (patch, options) => ipcRenderer.send('update', patch, options),
  nudge: (dx, dy) => ipcRenderer.send('nudge', dx, dy),
  center: () => ipcRenderer.send('center'),
  pauseHotkeys: (paused) => ipcRenderer.send('hotkeys-pause', paused),
  resetHotkeys: () => ipcRenderer.send('hotkeys-reset'),
  copy: (text) => ipcRenderer.invoke('copy', text),
  paste: () => ipcRenderer.invoke('paste'),
  openData: () => ipcRenderer.send('open-data'),
  openRepo: () => ipcRenderer.send('open-repo'),
  testing: (on) => ipcRenderer.send('testing', on),
  quit: () => ipcRenderer.send('quit'),
});
