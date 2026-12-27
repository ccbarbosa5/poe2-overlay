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
const LEFT_BUTTON = 0x01, PATIENCE = 2000;
export function createCopyWatch({ user32, gameInFront, now = Date.now }) {
  const isDown = user32.func('int16_t __stdcall GetAsyncKeyState(int vk)'), seq = user32.func('uint32_t __stdcall GetClipboardSequenceNumber()');
  let last = seq(), before = last, pressed = -1e9, cHeld = false, clickHeld = false;
  return {
    skip() { last = before = seq(); pressed = -1e9; }, // the app itself wrote there
    // Called all the time. True: the user has just copied something, read it now
    tick(waiting) {
      const c = isDown(C), ctrl = isDown(CTRL), click = isDown(LEFT_BUTTON); // the low bit is a press quicker than the interval
      if (!cHeld && c & 0x8001 && ctrl & 0x8001 && (waiting || gameInFront())) pressed = now();
      if (waiting && !clickHeld && click & 0x8001) pressed = now();
      cHeld = !!(c & 0x8000); clickHeld = !!(click & 0x8000);
      const s = seq(), settled = s === before; before = s; if (s === last || !settled) return false; // one copy can change it a few times in a row
      last = s; const byHand = now() - pressed < PATIENCE; pressed = -1e9; return byHand;
    },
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
