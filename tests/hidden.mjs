// Runs the real app without showing anything or taking the focus: the windows exist and draw, but are fully transparent, let the mouse through and stay out of the taskbar. The tray icon goes away too.
import { app, BrowserWindow, Tray } from 'electron';
export function hideApp({ app, BrowserWindow, Tray }) {
  for (const s of ['disable-renderer-backgrounding', 'disable-backgrounding-occluded-windows']) app.commandLine.appendSwitch(s);
  app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion'); // a window behind a full-screen game would stop drawing
  const P = BrowserWindow.prototype, showInactive = P.showInactive, ghost = w => { w.setOpacity(0); w.setIgnoreMouseEvents(true); w.setSkipTaskbar(true); };
  P.show = P.showInactive = function () { ghost(this); showInactive.call(this); ghost(this); };
  P.focus = P.moveTop = P.flashFrame = () => {}; P.restore = P.show;
  const T = Tray.prototype; T.setToolTip = function () { this.destroy(); }; T.setContextMenu = T.displayBalloon = T.setImage = T.popUpContextMenu = () => {};
}
hideApp({ app, BrowserWindow, Tray });
