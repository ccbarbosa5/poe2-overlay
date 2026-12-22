const { contextBridge, ipcRenderer: i } = require('electron');
contextBridge.exposeInMainWorld('app', { pedir: (n, ...a) => i.invoke('pedir', n, ...a), estado: f => i.on('estado', (_, e) => f(e)), ir: f => i.on('ir', (_, a) => f(a)), resultado: f => i.on('resultado', (_, r, t, m) => f(r, t, m)), altura: h => i.send('altura', h) });
