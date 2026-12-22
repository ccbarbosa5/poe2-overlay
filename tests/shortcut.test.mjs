import test from 'node:test'; import assert from 'node:assert/strict'; import { validShortcut, createShortcut } from '../app/core/shortcut.mjs'; import { ninjaPage } from '../app/core/import.mjs'; import { overlayCorner, positionOf } from '../app/core/position.mjs';
const setup = (o = {}) => { // Fake Windows: no key leaves this test
  const v = { title: 'Path of Exile 2', seq: 1, hotkeys: [], held: new Set(), reg: {}, reads: [], misses: 0, copied: true, ...o };
  const fn = { GetForegroundWindow: () => 7, GetWindowTextW: (_, b) => { [...v.title].forEach((c, i) => { b[i] = c.charCodeAt(0); }); return v.title.length; }, keybd_event: (k, s, f) => { v.hotkeys.push([k, f]); if (k === 0x43 && !f && v.copied) v.seq++; }, GetAsyncKeyState: k => v.held.has(k) ? -32768 : 0, GetClipboardSequenceNumber: () => v.seq };
  v.a = createShortcut({ user32: { func: s => fn[s.match(/(\w+)\(/)[1]] }, shortcuts: { register: (k, f) => { if (k === 'F5' || v.reg[k]) return false; v.reg[k] = f; return true; }, unregister: k => { delete v.reg[k]; } }, read: async () => 'text', onRead: t => v.reads.push(t), onFail: () => v.misses++, limit: 100 }); return v;
};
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
  assert.equal(ninjaPage('https://poe.ninja/pt-br/poe2/builds/x/character/a-1/Bia').name, 'Bia');
  for (const u of ['https://poe.ninja/poe2/pob/1a2b', 'https://poe.ninja.scam.com/poe2/profile/a/b/character/c', 'https://scam.com/poe.ninja/poe2/character/x', 'eNrtPd', 'https://poe.ninja/poe1/profile/a/b/character/c', 'https://poe.ninja/poe2/profile/a/b/character/%E0%A4%A']) assert.equal(ninjaPage(u), null, u);
});
test('overlay position: keeps proportions and never leaves the screen', () => {
  const t1 = { x: 0, y: 0, width: 1920, height: 1080 }, t2 = { x: -1280, y: 100, width: 1280, height: 720 };
  assert.deepEqual(overlayCorner(t1, null, 300), { x: 740, y: 14 }); const p = positionOf({ x: 1480, y: 540 }, t1); assert.deepEqual(overlayCorner(t1, p, 300), { x: 1480, y: 540 });
  assert.deepEqual(overlayCorner(t1, p, 800), { x: 1480, y: 280 }); assert.deepEqual(overlayCorner(t2, p, 300), { x: -440, y: 460 }); assert.deepEqual(positionOf({ x: -50, y: 5000 }, t1), { x: 0, y: 1 });
});
