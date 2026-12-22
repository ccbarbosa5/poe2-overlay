import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { migrate } from '../app/core/migrate.mjs'; import { OPTIONS } from '../app/core/details.mjs';
const setup = files => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'poe2mig')); for (const [n, t] of Object.entries(files)) fs.writeFileSync(path.join(d, n), typeof t === 'string' ? t : JSON.stringify(t)); return [d, n => JSON.parse(fs.readFileSync(path.join(d, n), 'utf8'))]; };

test('data from 0.4.0 or earlier becomes the new format and the old files stay', () => {
  const old = { idioma: 'pt', mostra: ['dano', 'defesa', 'avisos', 'guia', 'valores', 'vida', 'resist', 'defesas', 'golpes', 'ofensa', 'recupera', 'atributos', 'outros'], preparado: true, dicas: 3, ligado: false, segundos: 15, cenario: 'mapa', principal: 'lacaios', espectro: 'Metadata/Monsters/X', fonte: { tipo: 'arquivo', arquivo: 'C:/a.xml' }, quando: 5, avisou: true, nome: 'Me', nomeDe: 'pessoa', pagina: null, atalho: 'Alt+D', atalhoEq: 'Alt+E', pos: { x: .5, y: .1 } };
  const [d, json] = setup({ 'ajustes.json': old, 'personagem.xml': '<PathOfBuilding2/>', 'recentes.json': [{ nome: 'x' }], 'guia.json': { nome: 'Guide', itens: [{ slot: 'Ring', lugar: 'Ring 1', nome: 'A, Ruby Ring', base: 'Ruby Ring', unico: false, linhas: ['+1 to x'], peca: 'Ring', bruto: 'r' }] } });
  migrate(d);
  assert.deepEqual(json('settings.json'), { language: 'pt', shown: json('settings.json').shown, setupDone: true, hints: 3, enabled: false, seconds: 15, scenario: 'maps', mainSkill: 'minions', spectre: 'Metadata/Monsters/X', source: { type: 'file', file: 'C:/a.xml' }, when: 5, noticed: true, name: 'Me', nameFrom: 'user', page: null, shortcut: 'Alt+D', equipShortcut: 'Alt+E', pos: { x: .5, y: .1 } });
  assert.deepEqual(json('settings.json').shown.toSorted(), OPTIONS.toSorted());
  assert.deepEqual(json('guide.json'), { name: 'Guide', items: [{ slot: 'Ring', place: 'Ring 1', name: 'A, Ruby Ring', base: 'Ruby Ring', unique: false, lines: ['+1 to x'], piece: 'Ring', raw: 'r' }] });
  assert.equal(fs.readFileSync(path.join(d, 'character.xml'), 'utf8'), '<PathOfBuilding2/>'); assert.deepEqual(json('recent.json'), []); assert.deepEqual(json('ajustes.json'), old);
  fs.writeFileSync(path.join(d, 'settings.json'), '{"language":"en"}'); migrate(d); assert.deepEqual(json('settings.json'), { language: 'en' }); fs.rmSync(d, { recursive: true });
});
test('broken or missing old files do not stop the app', () => { const [d] = setup({ 'ajustes.json': '{bad' }); migrate(d); assert.deepEqual(fs.readdirSync(d), ['ajustes.json']); fs.rmSync(d, { recursive: true }); });
