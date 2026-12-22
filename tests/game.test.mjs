import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { nameInGame } from '../app/core/game.mjs';
const l = (n, c, v) => `2026/12/22 01:18:10 21911765 3ef23181 [INFO Client 28676] : ${n} (${c}) is now level ${v}`, levelsOf = (n, c, from, until) => Array.from({ length: until - from + 1 }, (_, i) => l(n, c, from + i));
test('name from the game log: same class and level; chat and party members do not count', async () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'poe2log')), 'Client.txt'), me = { className: 'Witch', ascendancy: 'Infernalist', level: 40 };
  fs.writeFileSync(f, [...levelsOf('Other', 'Ranger', 2, 50), ...levelsOf('Older', 'Witch', 2, 30), ...levelsOf('Hérõ_ção', 'Witch', 2, 30), ...levelsOf('Hérõ_ção', 'Infernalist', 31, 41), l('Mate', 'Infernalist', 39), l('Mate', 'Infernalist', 40), '2026/12/22 01:18:35 1 a [INFO Client 1] #Troll: x] : Fake (Infernalist) is now level 40', '2026/12/22 01:18:35 1 a [INFO Client 1] : Fake has been slain.'].join('\r\n') + '\r\n');
  assert.equal(await nameInGame(me, [f]), 'Hérõ_ção'); assert.equal(await nameInGame({ ...me, level: 90 }, [f]), null); assert.equal(await nameInGame({ className: 'Monk', ascendancy: 'None', level: 40 }, [f]), null); assert.equal(await nameInGame(me, ['missing.txt']), null);
});
