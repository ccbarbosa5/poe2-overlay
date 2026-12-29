// Shortcut picked by the user: on each press, with the game in front, sends a single Ctrl+C and reads the item once.
// Without a custom shortcut (cfg.shortcut is null) the user presses the game's own Ctrl+C and nothing is sent.
const MOD = '(?:(?:Ctrl|Alt|Shift)\\+)';
const SINGLE = new RegExp(`^${MOD}{0,3}(?:F(?:[1-9]|1\\d|2[0-4])|Insert|Delete|Home|End|PageUp|PageDown|num(?:\\d|add|sub|mult|div|dec))$`), COMBO = new RegExp(`^(?=.*(?:Ctrl|Alt)\\+)${MOD}{1,3}(?:[A-Z0-9]|Space)$`);
export const validShortcut = a => typeof a === 'string' && (SINGLE.test(a) || COMBO.test(a));
const CTRL = 0x11, C = 0x43, OTHERS = [0x10, 0x12, 0x5b, 0x5c], RELEASE = 2; // Shift, Alt and Windows get in the way of Ctrl+C
const wait = ms => new Promise(r => setTimeout(r, ms));

export const CLOSE_KEYS = ['Alt+Q', 'Alt+W', 'Alt+X']; // closes the verdict; the first one the user doesn't use for something else
// Key that only tells the app something (nothing is sent to the game). Also held only while the game is in front.
export function createNotifyKey({ shortcuts, gameInFront, action, limit = 600 }) {
  let current = null, registered = null, last = -1e9;
  const release = () => { if (registered) shortcuts.unregister(registered); registered = null; };
  const onPress = () => { const now = Date.now(), holding = now - last < limit; last = now; if (!holding && gameInFront()) action(); };
  return { use(a) { release(); current = a; }, release, onPress, held: () => !!registered, watch(active) { const want = active && current && gameInFront(); if (want && !registered) { try { if (shortcuts.register(current, onPress)) registered = current; } catch {} } else if (!want && registered) release(); } };
}

// The clipboard is read once for each copy the user makes by hand, and never for another reason: Ctrl+C with the game in front or,
// while the connect screen is open and says it is waiting, Ctrl+C or a click on the site's copy button. Anything else that changes the clipboard is not read.
// When the game runs as administrator Windows hides its keys. Then a text the game itself wrote counts as the user's hand: it only writes one on Ctrl+C.
// The game's Market has a button that copies a listed item, where Ctrl+C does nothing: a click with the game in front counts when the text comes right after it and no other program is known to have written it.
const LEFT_BUTTON = 0x01, CLICK_PATIENCE = 1000, PATIENCE = 2000, SITE_PATIENCE = 15000; // a site may take a while to fetch the code after the click
export function createCopyWatch({ user32, gameInFront, gameWrote = () => false, otherWrote = () => false, onMissed = () => {}, now = Date.now }) {
  const isDown = user32.func('int16_t __stdcall GetAsyncKeyState(int vk)'), seq = user32.func('uint32_t __stdcall GetClipboardSequenceNumber()');
  let last = seq(), before = last, pressed = -1e9, clicked = -1e9, cHeld = false, ctrlHeld = false, clickHeld = false, seen = false, readAt = -1e9; // seen: the keys pressed in the game are visible
  return {
    skip() { last = before = seq(); pressed = clicked = -1e9; }, // the app itself wrote there
    // Called all the time. 'keys' or 'click': the user has just copied something that way, read it now
    tick(waiting) {
      const c = isDown(C), ctrl = isDown(CTRL), click = isDown(LEFT_BUTTON); // the low bit is a press quicker than the interval
      if (!cHeld && c & 0x8001 && (ctrl & 0x8001 || ctrlHeld) && (waiting || gameInFront())) { pressed = now(); seen ||= gameInFront(); }
      if (!clickHeld && click & 0x8001) { if (waiting) pressed = now(); else if (gameInFront()) clicked = now(); }
      cHeld = !!(c & 0x8000); ctrlHeld = !!(ctrl & 0x8000); clickHeld = !!(click & 0x8000);
      const s = seq(), settled = s === before; before = s; if (s === last || !settled) return false; // one copy can change it a few times in a row
      last = s; const byHand = now() - pressed < (waiting ? SITE_PATIENCE : PATIENCE) || !seen && now() - readAt > 1000 && gameWrote(), byClick = !byHand && now() - clicked < CLICK_PATIENCE && gameInFront() && !otherWrote(); pressed = clicked = -1e9; if (byHand || byClick) readAt = now(); else if (gameInFront()) onMissed(); return byHand ? 'keys' : byClick ? 'click' : false;
    },
  };
}

// What Windows tells about the program in front. Asks only who it is: nothing is read from it
export function createGameInfo({ user32, kernel32, advapi32 }) {
  const foreground = user32.func('intptr_t __stdcall GetForegroundWindow()'), owner = user32.func('intptr_t __stdcall GetClipboardOwner()'), pidOf = user32.func('uint32_t __stdcall GetWindowThreadProcessId(intptr_t hwnd, _Out_ uint32_t *pid)');
  const open = kernel32.func('intptr_t __stdcall OpenProcess(uint32_t access, int inherit, uint32_t pid)'), close = kernel32.func('int __stdcall CloseHandle(intptr_t h)'), token = advapi32.func('int __stdcall OpenProcessToken(intptr_t process, uint32_t access, _Out_ intptr_t *token)');
  const pid = w => { const p = [0]; return w && pidOf(w, p) ? p[0] : 0; };
  return {
    wroteClipboard() { const p = pid(foreground()); return p > 0 && p === pid(owner()); },
    // Some programs leave no owner: then it isn't known
    otherWrote() { const o = pid(owner()); return o > 0 && o !== pid(foreground()); },
    // A program without administrator rights can find one that has them, but can't look at its token
    isAdmin() { const h = open(0x1000, 0, pid(foreground())); if (!h) return false; const t = [0], ok = token(h, 8, t); if (ok) close(t[0]); close(h); return !ok; },
  };
}

// The monitor the game is on, in real pixels, or null when the game is not open. A minimized game counts where it was
export function createGameScreen({ user32, game = 'Path of Exile 2' }) {
  const find = user32.func('intptr_t __stdcall FindWindowW(str16 kind, str16 title)'), monitorOf = user32.func('intptr_t __stdcall MonitorFromWindow(intptr_t hwnd, uint32_t otherwise)'), about = user32.func('int __stdcall GetMonitorInfoW(intptr_t monitor, _Inout_ void *info)');
  return () => {
    const w = find('POEWindowClass', game) || find(null, game); if (!w) return null;
    const info = Buffer.alloc(40); info.writeUInt32LE(40); if (!about(monitorOf(w, 2), info)) return null; // 2: the nearest one
    const [x, y, right, bottom] = [4, 8, 12, 16].map(i => info.readInt32LE(i)); return right > x && bottom > y ? { x, y, width: right - x, height: bottom - y } : null;
  };
}

export function createShortcut({ user32, shortcuts, read, onRead, onFail, game = 'Path of Exile 2', limit = 600 }) {
  const foreground = user32.func('intptr_t __stdcall GetForegroundWindow()'), title = user32.func('int __stdcall GetWindowTextW(intptr_t mainWindow, _Out_ uint16_t *text, int max)');
  const sendKey = user32.func('void __stdcall keybd_event(uint8_t vk, uint8_t scan, uint32_t flags, uintptr_t extra)'), isDown = user32.func('int16_t __stdcall GetAsyncKeyState(int vk)'), seq = user32.func('uint32_t __stdcall GetClipboardSequenceNumber()');
  const buf = new Uint16Array(256); let current = null, registered = null, last = -1e9, reading = false;
  const gameInFront = () => { const n = title(foreground(), buf, 256); return String.fromCharCode(...buf.subarray(0, Math.max(0, n))) === game; };
  async function copy() {
    const myCtrl = !(isDown(CTRL) & 0x8000); if (myCtrl) sendKey(CTRL, 0x1d, 0, 0);
    for (const k of OTHERS) if (isDown(k) & 0x8000) sendKey(k, 0, RELEASE, 0);
    sendKey(C, 0x2e, 0, 0); await wait(30); sendKey(C, 0x2e, RELEASE, 0); if (myCtrl) sendKey(CTRL, 0x1d, RELEASE, 0);
  }
  async function onPress() {
    const now = Date.now(), holding = now - last < limit; last = now; // a held key repeats: counts as one press
    if (holding || reading || !gameInFront()) return;
    reading = true;
    try { const before = seq(); await copy(); for (let i = 0; i < 25 && seq() === before; i++) await wait(20); if (seq() === before) onFail(); else onRead(await read()); } catch { onFail(); } finally { reading = false; }
  }
  const release = () => { if (registered) shortcuts.unregister(registered); registered = null; };
  return {
    free(a) { if (a === registered) return true; let ok = false; try { ok = shortcuts.register(a, () => {}); } catch {} if (ok) shortcuts.unregister(a); return ok; },
    use(a) { release(); current = a; },
    // Only takes the key while the game is in front: in other programs it keeps working as usual
    watch(active) { const want = active && current && gameInFront(); if (want && !registered) { try { if (shortcuts.register(current, onPress)) registered = current; } catch {} } else if (!want && registered) release(); },
    release, onPress, gameInFront,
  };
}
