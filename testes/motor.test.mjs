import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import path from 'node:path';
import { Motor } from '../app/nucleo/motor.mjs'; import { BUILDS, ANEL } from './builds.mjs';
const R = path.resolve(import.meta.dirname, '..'), m = new Motor({ pob: path.join(R, 'recursos/pob'), pasta: path.join(R, 'app/motor') });
after(() => m.fechar());
for (const b of BUILDS) test(`${b.classe}: ${b.hab} tem dano, o anel muda os números e tudo volta`, async () => {
  const x = await m.pedir('carregar', { xml: b.xml });
  assert.equal(x.classe, b.classe); assert.ok(x.dps > 0, 'sem dano: ' + JSON.stringify(x.habilidades)); assert.match(x.principal, new RegExp('^' + b.hab));
  const r = await m.pedir('item', { texto: ANEL });
  assert.deepEqual(r.resultados.map(s => s.slot), ['Ring 1', 'Ring 2']);
  assert.ok(r.resultados[0].stats.TotalEHP > x.stats.TotalEHP); assert.equal(r.resultados[0].stats.FireResist - x.stats.FireResist, 25);
  if (/Arrow|Bone|Flurry|Spear/.test(b.hab)) assert.ok(r.resultados[0].dps > x.dps);
  const c = await m.pedir('conferir'); assert.deepEqual(c.agora, c.antes);
});
test('texto que não é item dá erro conhecido', async () => { await assert.rejects(m.pedir('item', { texto: 'Rarity: Rare\nNada\nBase Falsa' }), /ITEM_DESCONHECIDO/); });
