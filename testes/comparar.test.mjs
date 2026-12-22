import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import path from 'node:path';
import { Motor } from '../app/nucleo/motor.mjs'; import { comparar, estadoDe } from '../app/nucleo/comparar.mjs'; import { avaliar } from '../app/nucleo/avaliar.mjs'; import { lerGuia } from '../app/nucleo/guia.mjs'; import { criarAviso } from '../app/nucleo/atalho.mjs'; import { BUILDS, ANEL } from './builds.mjs';
const R = path.resolve(import.meta.dirname, '..'), m = new Motor({ pob: path.join(R, 'recursos/pob'), pasta: path.join(R, 'app/motor') }), pede = (o, d) => m.pedir(o, d); after(() => m.fechar());
const guia = await lerGuia(JSON.stringify({ name: 'G', skills: [], inventory_slots: [{ inventory_id: 'Ring1', additional_text: 'Fraco Aro, Ruby Ring\n+10 to maximum Life' }, { inventory_id: 'Ring2', additional_text: 'Forte Aro, Ruby Ring\n+90 to maximum Life' }, { inventory_id: 'Boots1', unique_name: "Atziri's Step" }, { inventory_id: 'Helm1', unique_name: 'Nao Existe Mesmo' }, { inventory_id: 'Weapon1', additional_text: 'Clava Boa, Wooden Club\nAdds 40 to 80 Physical Damage' }] }));

test('equipar: a build nova dá o que o veredito prometeu, e volta', async () => {
  const xml = BUILDS[1].xml, antes = await m.pedir('carregar', { xml }), v = await avaliar(m, ANEL, 'en');
  const { xml: novo } = await m.pedir('equipar', { texto: v.texto, slot: v.slot }), depois = await m.pedir('carregar', { xml: novo });
  assert.equal(depois.stats.TotalEHP, v.valores.defesa[1]); assert.equal(depois.dps, v.valores.dano[1]); assert.equal(depois.principal, antes.principal);
  assert.equal((await avaliar(m, ANEL, 'en')).igual, true);
  assert.deepEqual((await m.pedir('carregar', { xml })).stats, antes.stats);
});
test('comparar com a guia: anéis em dedos diferentes, único pelo nome, ordem do que melhorar', async () => {
  const antes = await m.pedir('carregar', { xml: BUILDS[1].xml }), passos = [], c = await comparar(pede, guia, 'en', (a, b) => { passos.push(`${a}/${b}`); }), de = n => c.lugares.find(l => l.nome === n);
  assert.deepEqual(new Set([de('Forte Aro').slot, de('Fraco Aro').slot]), new Set(['Ring 1', 'Ring 2'])); assert.equal(de("Atziri's Step").medio, true); assert.ok(de("Atziri's Step").defesa > 0);
  assert.equal(de('Nao Existe Mesmo').estado, 'nada'); assert.equal(de('Clava Boa').slot, 'Weapon 1'); assert.equal(de('Clava Boa').meu.linhas.length, 0); assert.ok(c.melhorar.includes('Weapon 1')); assert.equal(passos.length, 5);
  assert.deepEqual((await m.pedir('conferir')).agora.stats, antes.stats);
});
test('único da guia já equipado é igual, sem medir', async () => {
  const xml = BUILDS[1].xml, { texto } = await m.pedir('unico', { nome: "Atziri's Step" }); await m.pedir('carregar', { xml }); await m.pedir('carregar', { xml: (await m.pedir('equipar', { texto, slot: 'Boots' })).xml });
  const c = await comparar(pede, guia, 'pt'); assert.equal(c.lugares.find(l => l.slot === 'Boots').estado, 'igual'); assert.ok(!c.melhorar.includes('Boots'));
});
test('mudou no meio: para', async () => { assert.equal(await comparar(pede, guia, 'en', n => n < 1), null); });
test('atalho Equipei: um aviso por aperto, só com o jogo na frente', () => {
  let jogo = false, n = 0; const reg = {}, a = criarAviso({ atalhos: { register: (k, f) => (reg[k] = f, true), unregister: k => { delete reg[k]; } }, jogoNaFrente: () => jogo, acao: () => n++ });
  a.usar('Alt+E'); a.olhar(true); assert.equal(reg['Alt+E'], undefined); jogo = true; a.olhar(true); reg['Alt+E'](); reg['Alt+E'](); assert.equal(n, 1); a.olhar(false); assert.equal(reg['Alt+E'], undefined);
});
test('perder de um lado para ganhar do outro é "depende"', () => { const e = (cor, dano, defesa) => estadoDe({ cor, dano, defesa }); assert.equal(e('bom', 5, 0), 'sobe'); assert.equal(e('bom', -5, 36), 'depende'); assert.equal(e('medio', 0, 3), 'depende'); assert.equal(e('ruim', -5, 1), 'fica'); });
