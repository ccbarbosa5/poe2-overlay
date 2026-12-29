// Runs the real app without showing anything or taking the focus: the windows exist and draw, but are fully transparent, let the mouse through and stay out of the taskbar. The tray icon goes away too.
import { app, BrowserWindow, dialog, Tray } from 'electron'; import os from 'node:os';
try { os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); } catch {} // whatever you are doing comes first; what the test starts takes the same priority
const setPriority = os.setPriority; os.setPriority = (pid, v) => setPriority(pid, Math.max(v ?? 0, os.constants.priority.PRIORITY_BELOW_NORMAL)); // the app may not raise it
export function hideApp({ app, BrowserWindow, Tray }) {
  for (const s of ['disable-renderer-backgrounding', 'disable-backgrounding-occluded-windows']) app.commandLine.appendSwitch(s);
  app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion'); // a window behind a full-screen game would stop drawing
  const P = BrowserWindow.prototype, showInactive = P.showInactive, ghost = w => { w.setOpacity(0); w.setIgnoreMouseEvents(true); w.setSkipTaskbar(true); };
  P.show = P.showInactive = function () { ghost(this); showInactive.call(this); ghost(this); };
  P.focus = P.moveTop = P.flashFrame = () => {}; P.restore = P.show;
  const T = Tray.prototype; T.setToolTip = function () { this.destroy(); }; T.setContextMenu = T.displayBalloon = T.setImage = T.popUpContextMenu = () => {};
}
hideApp({ app, BrowserWindow, Tray });
// An error in a test goes to the terminal: Electron would open a window about it. If the test doesn't deal with errors by itself, it ends here.
dialog.showErrorBox = (title, text) => console.log('ERROR BOX', title, text);
const own = process.listenerCount('uncaughtException') + 1; // Electron's and this one
process.on('uncaughtException', e => { if (process.listenerCount('uncaughtException') > own) return; console.log('UNCAUGHT', e?.stack ?? e); app.exit(1); });
