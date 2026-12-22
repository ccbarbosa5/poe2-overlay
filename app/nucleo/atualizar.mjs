// Procura, baixa e instala versoes novas publicadas no GitHub. "u" e o autoUpdater do electron-updater.
export function atualizador(u, avisa) {
  const a = { fase: 'parado', versao: null, pct: 0 };
  const muda = o => { Object.assign(a, o); avisa(); };
  u.autoDownload = true; u.autoInstallOnAppQuit = true;
  u.on('update-available', i => muda({ fase: 'baixando', versao: i.version, pct: 0 }));
  u.on('update-not-available', () => muda({ fase: 'em_dia' }));
  u.on('download-progress', p => { const pct = Math.floor(p.percent); if (pct !== a.pct) muda({ pct }); });
  u.on('update-downloaded', i => muda({ fase: 'pronta', versao: i.version }));
  u.on('error', () => { if (a.fase !== 'pronta') muda({ fase: 'falhou' }); });
  return {
    estado: a,
    async procurar() { if (['procurando', 'baixando', 'pronta'].includes(a.fase)) return; muda({ fase: 'procurando' }); try { await u.checkForUpdates(); } catch { if (a.fase !== 'pronta') muda({ fase: 'falhou' }); } },
    instalar() { if (a.fase === 'pronta') u.quitAndInstall(true, true); }, // sem perguntas; o app abre de novo sozinho
  };
}
