import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { clean, createLog, buildReport } from '../app/core/log.mjs';
const folder = () => fs.mkdtempSync(path.join(os.tmpdir(), 'poe2log'));

test('names, folders, accounts, links and codes are removed', () => {
  const t = clean(`${os.homedir()}\\Documents\\x.xml C:/Users/Someone/y Hérõ_ção: https://poe.ninja/poe2/profile/acc-1234/character/Z a.b@mail.com ${'eNrtPd'.repeat(40)}`, ['Hérõ_ção']);
  assert.doesNotMatch(t, /Hérõ|acc-1234|a\.b@|eNrtPdeNrt|Someone/); assert.ok(!t.includes(os.homedir())); assert.match(t, /~\\Documents\\x\.xml/); assert.match(t, /https:\/\/poe\.ninja\/\.\.\./);
  assert.equal(clean('Anna ran, Ann stayed', ['Ann']), 'Anna ran, <name> stayed');
});
test('the diary survives a restart, stays small and can be cleared', () => {
  const d = folder(), f = path.join(d, 'log.txt'); let l = createLog(f, () => ['Hero']); l.add('START'); l.add('ERROR item', new Error('Hero\nbroke')); l = createLog(f); assert.equal(l.tail().length, 2); assert.match(l.tail()[1], /ERROR item Error: <name> \| broke/);
  for (let i = 0; i < 1500; i++) l.add('item', 'x '.repeat(345)); assert.ok(fs.statSync(f).size < 450000); assert.match(l.tail(1)[0], /item x/); l.clear(); assert.ok(!fs.existsSync(f)); fs.rmSync(d, { recursive: true });
  createLog(path.join(d, 'gone', 'log.txt')).add('no folder, no crash');
});
test('the report has what is needed to repeat the problem', () => {
  const r = buildReport({ version: '1', system: 'Windows', checks: { engine: true, copy: false, files: null }, cfg: { scenario: 'boss', language: 'en', shown: ['damage'], source: { type: 'code' }, equipShortcut: 'Alt+E' }, build: { className: 'Witch', ascendancy: 'Lich', level: 9, mainSkill: 'x', dps: 1, stats: { TotalEHP: 2 } }, worn: [{ slot: 'Belt', name: 'A', base: null, lines: ['+1'] }], recent: [{ title: 'Swap', slot: 'Belt', text: 'Rarity: RARE\nB' }], events: ['e1'] });
  for (const re of [/engine: ok/, /copy: FAILED/, /files: not checked/, /Witch \/ Lich, level 9/, /> Rarity: RARE\n {2}> B/, /Belt: A \| \+1/, /e1/]) assert.match(r, re);
  assert.match(buildReport({ version: '1', system: '', checks: {}, cfg: { shown: [] }, build: null }), /CHARACTER\n {2}none/);
});
