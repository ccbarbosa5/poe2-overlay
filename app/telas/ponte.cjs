const { contextBridge, ipcRenderer: i } = require('electron');
contextBridge.exposeInMainWorld('app', { pedir: (n, ...a) => i.invoke('pedir', n, ...a), estado: f => i.on('estado', (_, e) => f(e)), resultado: f => i.on('resultado', (_, r, t) => f(r, t)), altura: h => i.send('altura', h) });
