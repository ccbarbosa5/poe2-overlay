import test from 'node:test'; import assert from 'node:assert/strict'; import zlib from 'node:zlib';
import { copiedBuild } from '../app/core/import.mjs';
const code = xml => zlib.deflateSync(xml).toString('base64').replaceAll('+', '-').replaceAll('/', '_');
const noise = Array.from({ length: 400 }, (_, i) => (i * 7919 % 9973).toString(36)).join(' ');
const build = root => `<${root}><Build level="9" className="Witch" ascendClassName="Lich"/><Notes>${noise}</Notes></${root}>`;

test('only a whole PoE 2 build code is picked up from what the user copies', () => {
  const c = code(build('PathOfBuilding2')); assert.equal(copiedBuild(c).className, 'Witch'); assert.equal(copiedBuild(`\n${c} \n`).className, 'Witch');
  for (const t of ['', 'hello', 'https://poe.ninja/x', 'a'.repeat(900), c.slice(0, c.length / 2), code(build('PathOfBuilding')), code(noise), 'Rarity: Rare\n'.repeat(60)]) assert.equal(copiedBuild(t), null, t.slice(0, 30));
});
