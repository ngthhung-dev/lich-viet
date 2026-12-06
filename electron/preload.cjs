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
  onShown: (cb) => ipcRenderer.on('app:shown', () => cb()),
  latestRelease: () => ipcRenderer.invoke('update:latest'),
  installUpdate: (url) => ipcRenderer.invoke('update:install', url),
  onUpdateProgress: (cb) => {
    const h = (_e, p) => cb(p);
    ipcRenderer.on('update:progress', h);
    return () => ipcRenderer.removeListener('update:progress', h);
  },
  widgetGet: () => ipcRenderer.invoke('widget:get'),
  widgetSet: (p) => ipcRenderer.invoke('widget:set', p),
  widgetResize: (height, width, inset) => ipcRenderer.send('widget:resize', height, width, inset),
  widgetBounds: (b) => ipcRenderer.send('widget:bounds', b),
  widgetOpenApp: () => ipcRenderer.send('widget:open-app'),
  widgetOpenWeather: () => ipcRenderer.send('widget:open-weather'),
  onWidgetDblClick: (cb) => ipcRenderer.on('widget:dblclick', (_e, p) => cb(p)),
  onDataChanged: (cb) => ipcRenderer.on('data:changed', () => cb()),
  onWidgetPrefs: (cb) => ipcRenderer.on('widget:prefs', () => cb()),
  widgetMenu: (spec) => ipcRenderer.invoke('widget:menu', spec),
  widgetAction: (a) => ipcRenderer.send('widget:action', a),
  onWidgetAction: (cb) => ipcRenderer.on('widget:action', (_e, a) => cb(a)),
  onWidgetContext: (cb) => ipcRenderer.on('widget:context', (_e, p) => cb(p)),
  onWidgetWheel: (cb) => ipcRenderer.on('widget:wheel', (_e, p) => cb(p)),
  onWidgetHover: (cb) => ipcRenderer.on('widget:hover', (_e, p) => cb(p)),
  weatherGet: () => ipcRenderer.invoke('weather:get'),
  onWeather: (cb) => ipcRenderer.on('weather:changed', (_e, w) => cb(w)),
  copyText: (text) => ipcRenderer.send('clipboard:write', text),
  debugLog: (s) => ipcRenderer.send('debug:log', String(s)),
});
