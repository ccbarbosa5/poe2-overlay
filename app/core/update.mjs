// Checks for, downloads and installs new versions published on GitHub. "u" is electron-updater's autoUpdater.
export function createUpdater(u, notify) {
  const a = { phase: 'idle', version: null, pct: 0 };
  const change = o => { Object.assign(a, o); notify(); };
  u.autoDownload = true; u.autoInstallOnAppQuit = true;
  u.on('update-available', i => change({ phase: 'downloading', version: i.version, pct: 0 }));
  u.on('update-not-available', () => change({ phase: 'up_to_date' }));
  u.on('download-progress', p => { const pct = Math.floor(p.percent); if (pct !== a.pct) change({ pct }); });
  u.on('update-downloaded', i => change({ phase: 'ready', version: i.version }));
  u.on('error', () => { if (a.phase !== 'ready') change({ phase: 'failed' }); });
  return {
    state: a,
    async check() { if (['checking', 'downloading', 'ready'].includes(a.phase)) return; change({ phase: 'checking' }); try { await u.checkForUpdates(); } catch { if (a.phase !== 'ready') change({ phase: 'failed' }); } },
    install() { if (a.phase === 'ready') u.quitAndInstall(true, true); }, // no questions asked; the app reopens by itself
  };
}
