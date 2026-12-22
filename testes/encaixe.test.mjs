import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import path from 'node:path';
import { Motor } from '../app/nucleo/motor.mjs'; import { avaliar } from '../app/nucleo/avaliar.mjs'; import { TEXTOS } from '../app/nucleo/textos.mjs'; import { BUILDS } from './builds.mjs';
const R = path.resolve(import.meta.dirname, '..'), m = new Motor({ pob: path.join(R, 'recursos/pob'), pasta: path.join(R, 'app/motor') }); after(() => m.fechar());
const CETRO = 'Loath Blow\nRattling Sceptre', LINHAS = '+30 to maximum Mana\nAllies in your Presence deal 75% increased Damage';
const peca = (id, t, l) => `<Item id="${id}">Rarity: RARE\n${t}\nItem Level: 80\nImplicits: 0\n${l}\n</Item>`;
const RARO = l => 'Rarity: Rare\n' + l + '\n--------\nItem Level: 80\n--------\n';
const xml = BUILDS[5].xml.replace(/<Item id="1">[\s\S]*<\/Items>/, peca(1, CETRO, LINHAS) + peca(2, 'Bom Muro\nCrescent Targe', '+50 to maximum Life\nFrase que o calculo nao conhece') + peca(3, 'Laco\nRuby Ring', '+20 to maximum Life') + peca(4, 'Reserva\nRattling Sceptre', '+44 to maximum Mana')
  + '<ItemSet id="1"><Slot name="Weapon 1" itemId="1"/><Slot name="Weapon 2" itemId="2"/><Slot name="Ring 2" itemId="3"/><Slot name="Weapon 1 Swap" itemId="4"/></ItemSet></Items>');
const ver = (t, o) => avaliar(m, t, 'en', null, o), igual = r => { assert.equal(r.titulo, TEXTOS.en.equipado); assert.ok(!r.dano && !r.defesa); assert.deepEqual(r.outros, []); };
test('cetro não toma o lugar do escudo', async () => {
  await m.pedir('carregar', { xml });
  const r = await m.pedir('item', { texto: RARO('Outro\nRattling Sceptre') + '+60 to maximum Mana' }); assert.deepEqual(r.resultados.map(s => s.slot), ['Weapon 1']);
  const v = await ver(RARO('Outro\nRattling Sceptre') + '+60 to maximum Mana', true); assert.equal(v.slot, 'Weapon 1'); assert.equal(v.outros.length, 1); assert.match(v.outros[0].onde, /shield/i);
});
test('item equipado é reconhecido em qualquer lugar, mesmo com linha desconhecida', async () => {
  igual(await ver(RARO(CETRO) + LINHAS)); igual(await ver(RARO(CETRO) + LINHAS, true));
  igual(await ver(RARO(CETRO) + '40% increased Damage (rune)\n--------\n' + LINHAS)); // a runa vem num bloco proprio
  igual(await ver(RARO('Bom Muro\nCrescent Targe') + '+50 to maximum Life\nFrase que o calculo nao conhece'));
  const a = await ver(RARO('Laco\nRuby Ring') + '+20 to maximum Life'); igual(a); assert.equal(a.slot, 'Ring 2');
  igual(await ver(RARO('Reserva\nRattling Sceptre') + '+44 to maximum Mana')); // segundo conjunto de armas
});
test('mesmo nome com atributos melhores é comparado com ele mesmo', async () => {
  const r = await m.pedir('item', { texto: RARO('Laco\nRuby Ring') + '+90 to maximum Life' }); assert.deepEqual(r.resultados.map(s => s.slot), ['Ring 2']); assert.ok(!r.resultados[0].igual && r.resultados[0].stats.Life > r.antes.stats.Life);
});
test('tipo da peça para o desenho', async () => { assert.deepEqual((await m.pedir('tipos', { bases: ['Rattling Sceptre', 'Ashen Staff', 'Wrapped Quarterstaff', 'Crescent Targe', 'Nada'] })).tipos, ['Sceptre', 'Staff', 'Quarterstaff', 'Shield', false]); });
test('nada fica na build depois de medir', async () => { const c = await m.pedir('conferir'); assert.deepEqual(c.agora, c.antes); });
test('build de versão antiga abre, e uma quebrada não estraga a próxima', async () => {
  const { BUILDS } = await import('./builds.mjs'), boa = BUILDS[0].xml, antes = await m.pedir('carregar', { xml: boa });
  for (const v of ['0_1', '0_4', '0_5']) assert.ok((await m.pedir('carregar', { xml: boa.replace('treeVersion="1_0"', `treeVersion="${v}"`) })).stats.Life > 0);
  await assert.rejects(m.pedir('carregar', { xml: boa.replace(/<Tree [\s\S]*<\/Tree>/, '<Tree activeSpec="1"><Spec classId="99" treeVersion="1_0" nodes=""/></Tree>') }));
  assert.deepEqual((await m.pedir('carregar', { xml: boa })).stats, antes.stats);
});
test('segundo conjunto de armas: habilidade conta e a arma é comparada nele', async () => {
  const { BUILDS } = await import('./builds.mjs'), b = BUILDS[0].xml, r = await m.pedir('carregar', { xml: b });
  const xml = b.replace('<Slot name="Weapon 1" itemId="1"/>', '<Slot name="Weapon 1" itemId="2"/><Slot name="Weapon 1 Swap" itemId="1"/>').replace('<ItemSet id="1">', '<Item id="2">Rarity: RARE\nOutra\nWithered Wand\nItem Level: 40\nImplicits: 0\n</Item><ItemSet id="1">').replace('<Skill enabled="true"', '<Skill enabled="true" slot="Weapon 1 Swap"');
  const s = await m.pedir('carregar', { xml }); assert.equal(s.principal, r.principal); assert.ok(s.dps > 0);
  const q = await m.pedir('item', { texto: 'Rarity: RARE\nArco Bom\nCrude Bow\nItem Level: 40\nImplicits: 0\nAdds 30 to 60 Physical Damage' }), n = q.resultados.find(x => x.slot === 'Weapon 1 Swap');
  assert.ok(n.dps > s.dps * 1.5, `${s.dps} ${n.dps}`); assert.equal(q.resultados[0].slot, 'Weapon 1 Swap');
});
