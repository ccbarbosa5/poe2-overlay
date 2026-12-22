import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { nomeNoJogo } from '../app/nucleo/jogo.mjs';
const l = (n, c, v) => `2026/12/22 01:18:10 21911765 3ef23181 [INFO Client 28676] : ${n} (${c}) is now level ${v}`, conta = (n, c, de, ate) => Array.from({ length: ate - de + 1 }, (_, i) => l(n, c, de + i));
test('nome pelo registro do jogo: classe e nível iguais; conversa e colega não valem', async () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'poe2log')), 'Client.txt'), eu = { classe: 'Witch', ascendencia: 'Infernalist', nivel: 40 };
  fs.writeFileSync(f, [...conta('Outro', 'Ranger', 2, 50), ...conta('Antigo', 'Witch', 2, 30), ...conta('Herói_ção', 'Witch', 2, 30), ...conta('Herói_ção', 'Infernalist', 31, 41), l('Colega', 'Infernalist', 39), l('Colega', 'Infernalist', 40), '2026/12/22 01:18:35 1 a [INFO Client 1] #Troll: x] : Falso (Infernalist) is now level 40', '2026/12/22 01:18:35 1 a [INFO Client 1] : Falso has been slain.'].join('\r\n') + '\r\n');
  assert.equal(await nomeNoJogo(eu, [f]), 'Herói_ção'); assert.equal(await nomeNoJogo({ ...eu, nivel: 90 }, [f]), null); assert.equal(await nomeNoJogo({ classe: 'Monk', ascendencia: 'None', nivel: 40 }, [f]), null); assert.equal(await nomeNoJogo(eu, ['nada.txt']), null);
});
