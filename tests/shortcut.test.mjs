import test from 'node:test'; import assert from 'node:assert/strict'; import { createGameScreen, validShortcut, createShortcut, createCopyWatch } from '../app/core/shortcut.mjs'; import { ninjaPage, characterList } from '../app/core/import.mjs'; import { overlayCorner, positionOf } from '../app/core/position.mjs';
const setup = (o = {}) => { // Fake Windows: no key leaves this test
  const v = { title: 'Path of Exile 2', seq: 1, hotkeys: [], held: new Set(), reg: {}, reads: [], misses: 0, copied: true, ...o };
  const fn = { GetForegroundWindow: () => 7, GetWindowTextW: (_, b) => { [...v.title].forEach((c, i) => { b[i] = c.charCodeAt(0); }); return v.title.length; }, keybd_event: (k, s, f) => { v.hotkeys.push([k, f]); if (k === 0x43 && !f && v.copied) v.seq++; }, GetAsyncKeyState: k => v.held.has(k) ? -32768 : 0, GetClipboardSequenceNumber: () => v.seq };
  v.a = createShortcut({ user32: { func: s => fn[s.match(/(\w+)\(/)[1]] }, shortcuts: { register: (k, f) => { if (k === 'F5' || v.reg[k]) return false; v.reg[k] = f; return true; }, unregister: k => { delete v.reg[k]; } }, read: async () => 'text', onRead: t => v.reads.push(t), onFail: () => v.misses++, limit: 100 }); return v;
};
const watch = () => { const v = { seq: 1, keys: {}, game: true, time: 0 }; v.w = createCopyWatch({ user32: { func: s => s.includes('KeyState') ? k => v.keys[k] ?? 0 : () => v.seq }, gameInFront: () => v.game, gameWrote: () => !!v.wrote, otherWrote: () => !!v.other, onMissed: () => { v.missed = (v.missed ?? 0) + 1; }, now: () => v.time }); v.ticks = (n, waiting = false) => { let reads = 0; for (let i = 0; i < n; i++) { v.time += 40; if (v.w.tick(waiting)) reads++; } return reads; }; return v; }, DOWN = -32768, TAP = 1;
test('the clipboard is read once for each Ctrl+C in the game, however it changes', () => {
  const v = watch(); v.seq++; assert.equal(v.ticks(10), 0); // changed by something else
  v.keys = { 0x11: DOWN, 0x43: DOWN }; v.w.tick(false); v.seq += 2; assert.equal(v.ticks(20), 1); v.seq++; assert.equal(v.ticks(10), 0); // the key still held is the same press
  v.keys = {}; v.ticks(1); v.keys = { 0x11: DOWN, 0x43: TAP }; v.seq++; v.w.tick(false); v.keys = {}; v.seq++; assert.equal(v.ticks(5), 1); // a quick tap, with the clipboard changing twice
  v.keys = { 0x43: DOWN }; v.seq++; assert.equal(v.ticks(5), 0); v.keys = {}; v.ticks(1); // C without Ctrl
  v.keys = { 0x11: DOWN, 0x43: DOWN }; v.ticks(1); v.keys = {}; v.ticks(60); v.seq++; assert.equal(v.ticks(5), 0); // long after the press
});
test('other programs: read only while the app says it is waiting for the code', () => {
  const v = watch(); v.game = false; const press = (keys, waiting) => { v.keys = keys; v.ticks(1, waiting); v.keys = {}; v.seq++; return v.ticks(5, waiting); };
  assert.equal(press({ 0x11: DOWN, 0x43: DOWN }, false), 0); assert.equal(press({ 1: DOWN }, false), 0); assert.equal(press({ 0x11: DOWN, 0x43: DOWN }, true), 1); assert.equal(press({ 1: TAP }, true), 1); v.seq++; assert.equal(v.ticks(5, true), 0);
  v.keys = { 1: DOWN }; v.ticks(1, true); v.seq++; v.w.skip(); assert.equal(v.ticks(5, true), 0); // what the app itself wrote
});
test('a quick tap with Ctrl already let go, a site that takes its time, and a game whose keys are hidden', () => {
  const v = watch(); v.keys = { 0x11: DOWN }; v.ticks(1); v.keys = { 0x43: TAP }; v.ticks(1); v.keys = {}; v.seq++; assert.equal(v.ticks(5), 1);
  v.game = false; v.keys = { 1: DOWN }; v.ticks(1, true); v.keys = {}; v.ticks(200, true); v.seq++; assert.equal(v.ticks(5, true), 1); // 8 s after the click
  v.keys = { 1: DOWN }; v.ticks(1, true); v.keys = {}; v.ticks(400, true); v.seq++; assert.equal(v.ticks(5, true), 0); // 16 s
  const h = watch(); h.seq++; assert.equal(h.ticks(5), 0); assert.equal(h.missed, 1); h.wrote = true; h.seq++; assert.equal(h.ticks(5), 1); h.seq++; assert.equal(h.ticks(5), 0); h.ticks(30); h.seq++; assert.equal(h.ticks(5), 1); // hidden keys: only what the game wrote
  h.ticks(30); h.keys = { 0x11: DOWN, 0x43: DOWN }; h.seq++; assert.equal(h.ticks(5), 1); h.ticks(30); h.seq++; assert.equal(h.ticks(5), 0); // once a key is seen, only the keys count
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
test('which keys are valid', () => { for (const a of ['F2', 'F24', 'Ctrl+D', 'Ctrl+Alt+Space', 'Shift+F1', 'num5', 'Insert', 'Alt+3']) assert.ok(validShortcut(a), a); for (const a of ['D', 'Shift+D', 'F25', 'Ctrl+', 'Ctrl+<', '', null, 'Space', 'Win+D']) assert.ok(!validShortcut(a), String(a)); });
test('one press sends one Ctrl+C and reads once, even with the key held', async () => {
  const v = setup(); v.a.use('F2'); v.a.watch(true); const p = v.reg.F2(); v.reg.F2(); v.reg.F2(); await p;
  assert.deepEqual(v.hotkeys, [[0x11, 0], [0x43, 0], [0x43, 2], [0x11, 2]]); assert.deepEqual(v.reads, ['text']); await sleep(120); await v.reg.F2(); assert.equal(v.reads.length, 2);
});
test('outside the game the key is not held and nothing is sent', async () => {
  const v = setup({ title: 'Notepad' }); v.a.use('F2'); v.a.watch(true); assert.deepEqual(v.reg, {}); await v.a.onPress(); assert.deepEqual(v.hotkeys, []);
  v.title = 'Path of Exile 2'; v.a.watch(true); assert.ok(v.reg.F2); v.title = 'Discord'; v.a.watch(true); assert.deepEqual(v.reg, {}); v.title = 'Path of Exile 2'; v.a.watch(false); assert.deepEqual(v.reg, {});
});
test('releases Shift and Alt before copying and respects a Ctrl the user is holding', async () => { const v = setup({ held: new Set([0x11, 0x12]) }); await v.a.onPress(); assert.deepEqual(v.hotkeys, [[0x12, 2], [0x43, 0], [0x43, 2]]); });
test('tells when there is no item under the mouse', async () => { const v = setup({ copied: false }); await v.a.onPress(); assert.equal(v.misses, 1); assert.deepEqual(v.reads, []); });
test('shortcut taken by another program', () => { const v = setup(); assert.equal(v.a.free('F5'), false); assert.equal(v.a.free('F2'), true); assert.deepEqual(v.reg, {}); });
test('character page on poe.ninja', () => {
  const p = ninjaPage(' https://poe.ninja/poe2/profile/someone-1234/conquerorsofwraeclast/character/My%20Name?x=1#i=0 '); assert.deepEqual(p, { url: 'https://poe.ninja/poe2/profile/someone-1234/conquerorsofwraeclast/character/My%20Name', name: 'My Name' });
  for (const u of ['profile/someone-1234/league/character/', 'builds/league/character/someone-1234/']) assert.equal(characterList('https://poe.ninja/poe2/' + u), 'https://poe.ninja/poe2/profile/someone-1234');
  assert.equal(ninjaPage('https://poe.ninja/pt-br/poe2/builds/x/character/a-1/Bia').name, 'Bia');
  for (const u of ['https://poe.ninja/poe2/pob/1a2b', 'https://poe.ninja.scam.com/poe2/profile/a/b/character/c', 'https://scam.com/poe.ninja/poe2/character/x', 'eNrtPd', 'https://poe.ninja/poe1/profile/a/b/character/c', 'https://poe.ninja/poe2/profile/a/b/character/%E0%A4%A']) assert.equal(ninjaPage(u), null, u);
});
test('overlay position: keeps proportions and never leaves the screen', () => {
  const t1 = { x: 0, y: 0, width: 1920, height: 1080 }, t2 = { x: -1280, y: 100, width: 1280, height: 720 };
  assert.deepEqual(overlayCorner(t1, null, 300), { x: 740, y: 14 }); const p = positionOf({ x: 1480, y: 540 }, t1); assert.deepEqual(overlayCorner(t1, p, 300), { x: 1480, y: 540 });
  assert.deepEqual(overlayCorner(t1, p, 800), { x: 1480, y: 280 }); assert.deepEqual(overlayCorner(t2, p, 300), { x: -440, y: 460 }); assert.deepEqual(positionOf({ x: -50, y: 5000 }, t1), { x: 0, y: 1 });
});
test('the monitor the game is on, and none without the game', () => {
  let open = [], rect = [-1920, 0, 0, 1080], ok = 1; const fakes = { FindWindowW: (kind, title) => open.includes(kind ?? title) ? 7 : 0, MonitorFromWindow: (w, f) => { assert.deepEqual([w, f], [7, 2]); return 9; }, GetMonitorInfoW: (m, b) => { assert.equal(m, 9); assert.equal(b.readUInt32LE(0), 40); rect.forEach((v, i) => b.writeInt32LE(v, 4 + 4 * i)); return ok; } }, at = createGameScreen({ user32: { func: a => fakes[a.match(/(\w+)\(/)[1]] } });
  assert.equal(at(), null); open = ['POEWindowClass']; assert.deepEqual(at(), { x: -1920, y: 0, width: 1920, height: 1080 }); open = ['Path of Exile 2']; assert.equal(at().x, -1920); ok = 0; assert.equal(at(), null); ok = 1; rect = [0, 0, 0, 0]; assert.equal(at(), null);
});
test('the copy button of the Market: a click in the game and a text right after it', () => {
  const v = watch(), click = (n = 1) => { v.keys = { 1: DOWN }; v.ticks(1); v.keys = {}; v.ticks(n); v.seq++; return v.ticks(5); };
  assert.equal(click(), 1); v.seq++; assert.equal(v.ticks(5), 0); // one click, one reading
  assert.equal(click(40), 0); v.other = true; assert.equal(click(), 0); v.other = false; v.game = false; assert.equal(click(), 0); v.game = true; // too late, another program, outside the game
  v.keys = { 1: DOWN }; v.ticks(1); v.keys = {}; v.seq++; v.w.skip(); assert.equal(v.ticks(5), 0); // what the app itself wrote
  v.keys = { 1: DOWN }; v.w.tick(false); v.keys = {}; v.seq++; v.w.tick(false); assert.equal(v.w.tick(false), 'click'); v.keys = { 0x11: DOWN, 0x43: DOWN }; v.seq++; v.w.tick(false); assert.equal(v.w.tick(false), 'keys');
});
