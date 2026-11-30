const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('lichApp', {
  load: () => ipcRenderer.invoke('data:load'),
  save: (json) => ipcRenderer.invoke('data:save', json),
  notify: (title, body) => ipcRenderer.send('notify', { title, body }),
  getAutoStart: () => ipcRenderer.invoke('autostart:get'),
  setAutoStart: (on) => ipcRenderer.invoke('autostart:set', on),
  saveFile: (name, content) => ipcRenderer.invoke('file:save', { name, content }),
  openFile: () => ipcRenderer.invoke('file:open'),
  version: () => ipcRenderer.invoke('app:version'),
});
