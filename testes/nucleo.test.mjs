import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import path from 'node:path'; import zlib from 'node:zlib';
import { Motor } from '../app/nucleo/motor.mjs'; import { importar, linkBruto } from '../app/nucleo/importar.mjs'; import { avaliar, julgar, ehItem } from '../app/nucleo/avaliar.mjs'; import { TEXTOS } from '../app/nucleo/textos.mjs';
import { lerGuia, noGuia } from '../app/nucleo/guia.mjs'; import { NIVEIS, OPCOES, GRUPOS, nivelDe } from '../app/nucleo/detalhes.mjs';
import { BUILDS, ANEL, ANEL_PT } from './builds.mjs';
const R = path.resolve(import.meta.dirname, '..'), m = new Motor({ pob: path.join(R, 'recursos/pob'), pasta: path.join(R, 'app/motor') }), xml = BUILDS[0].xml;
const codigo = zlib.deflateSync(xml).toString('base64').replaceAll('+', '-').replaceAll('/', '_');
after(() => m.fechar());
test('código e link viram a build', async () => {
  assert.equal(await importar(codigo), xml);
  let url; assert.equal(await importar('https://pobb.in/abc-1', async u => { url = u; return new Response(codigo); }), xml); assert.equal(url, 'https://pobb.in/pob/abc-1');
  assert.equal(linkBruto('https://poe.ninja/poe2/pob/1a2b'), 'https://poe.ninja/poe2/pob/raw/1a2b'); assert.equal(linkBruto('https://pobb.in.golpe.com/x'), null);
});
test('erros de importação têm código próprio', async () => {
  const f = (t, c, b) => assert.rejects(importar(t, b), { codigo: c });
  await f('', 'VAZIO'); await f('banana', 'CODIGO_INVALIDO'); await f('https://exemplo.com/x', 'LINK_DESCONHECIDO'); await f(zlib.deflateSync('<PathOfBuilding><Build /></PathOfBuilding>').toString('base64'), 'POE1');
  await f('https://pobb.in/x', 'LINK_NAO_EXISTE', async () => new Response('', { status: 404 })); await f('https://pobb.in/x', 'SEM_INTERNET', async () => { throw new Error('x'); });
});
test('reconhece item e ignora texto comum', () => {
  assert.ok(ehItem(ANEL) && ehItem(ANEL_PT)); assert.ok(!ehItem('oi, tudo bem?'));
});
test('português e inglês dão o mesmo resultado para os mesmos atributos', async () => {
  await m.pedir('carregar', { xml });
  const en = ANEL.replace(/Adds.*\n.*Lightning Damage\n/, ''), a = await avaliar(m, en, 'en'), b = await avaliar(m, ANEL_PT, 'pt');
  assert.deepEqual(b.fora, []); assert.equal(a.defesa, b.defesa); assert.equal(b.cor, 'bom'); assert.equal(b.titulo, TEXTOS.pt.livre); assert.equal(a.titulo, TEXTOS.en.livre);
});
test('o que não foi calculado aparece como aviso e tira o verde', async () => {
  const x = await avaliar(m, ANEL + '\nAtributo que não existe 5', 'pt'); assert.equal(x.cor, 'medio'); assert.ok(x.avisos.includes(TEXTOS.pt.incompleto));
});
test('regras do veredito', () => {
  const st = o => ({ TotalEHP: 1000, FireResist: 75, ColdResist: 75, LightningResist: 75, Str: 50, Dex: 50, Int: 50, ReqStr: 0, ReqDex: 0, ReqInt: 0, SpiritUnreserved: 0, Life: 100, EnergyShield: 0, ...o });
  const j = (dps, o = {}, r = {}) => julgar({ slot: 'Helmet', atual: 'Velho', dps, stats: st(o) }, { dps: 100, stats: st() }, { nivelPede: 1, nivel: 10, ...r }, TEXTOS.pt, false);
  assert.equal(j(120).cor, 'bom'); assert.equal(j(120).titulo, 'Troque o capacete'); assert.equal(j(80).cor, 'ruim'); assert.equal(j(100).cor, 'neutro');
  assert.equal(j(120, { FireResist: 40 }).titulo, TEXTOS.pt.corrigir); assert.equal(j(120, { ReqStr: 60 }).titulo, TEXTOS.pt.aindaNao); assert.equal(j(120, {}, { nivelPede: 20 }).titulo, TEXTOS.pt.aindaNao);
  assert.equal(j(110, { TotalEHP: 920 }).titulo, TEXTOS.pt.soDano); assert.equal(j(110, { TotalEHP: 700 }).cor, 'ruim');
});
test('detalhes: so o que muda, com os numeros do motor', async () => {
  const antes = await m.pedir('carregar', { xml }), x = await avaliar(m, ANEL, 'en');
  const vida = x.detalhes.vida.find(l => l.nome === 'Life'); assert.equal(vida.de, Math.round(antes.stats.Life)); assert.ok(vida.para >= vida.de + 80);
  assert.deepEqual(x.detalhes.resist.map(l => [l.nome, l.para - l.de]), [['Fire', 25], ['Cold', 30]]); assert.ok(x.detalhes.golpes.length && x.detalhes.ofensa.some(l => l.nome === 'Damage per hit')); assert.ok(!x.detalhes.atributos);
  assert.equal(Math.round((x.valores.defesa[1] / x.valores.defesa[0] - 1) * 1000) / 10, x.defesa);
  for (const T of Object.values(TEXTOS)) { assert.deepEqual(Object.keys(T.grupo).sort(), [...OPCOES].sort()); for (const [k] of Object.values(GRUPOS).flat()) assert.ok(T.stat[k], k); }
  for (const n of Object.keys(NIVEIS)) assert.equal(nivelDe([...NIVEIS[n]].reverse()), n); assert.equal(nivelDe(['dano']), null);
});
test('build guia por arquivo .build e por codigo', async () => {
  const T = TEXTOS.en, g = await lerGuia(JSON.stringify({ name: 'Minha', passives: [], inventory_slots: [{ inventory_id: 'Ring1', additional_text: '<m>{<b>{Dusk Band, Ruby Ring}\n+99 to maximum Life\n+12% to Cold Resistance}' }, { inventory_id: 'Boots1', unique_name: 'Bones of Ullr' }, { inventory_id: 'Weapon2', additional_text: 'Troca' }, { inventory_id: 'Flask1', unique_name: 'X' }] }));
  assert.deepEqual(g.itens.map(i => i.slot), ['Ring', 'Boots']); await m.pedir('carregar', { xml });
  assert.equal((await avaliar(m, ANEL, 'en', g)).guia, T.guiaStatus('maximum Life, Cold Resistance')); assert.equal((await avaliar(m, ANEL, 'en')).guia, null);
  assert.equal(noGuia(g, { nome: 'Bones of Ullr, Lattice Sandals', raridade: 'UNIQUE', slot: 'Boots', texto: '' }, T), T.guiaItem); assert.equal(noGuia(g, { nome: 'Y', raridade: 'RARE', slot: 'Boots', texto: '+5 to x' }, T), T.guiaOutro('Bones of Ullr'));
  const h = await lerGuia(codigo); assert.equal(h.nome, 'Ranger'); assert.deepEqual(h.itens.map(i => [i.slot, i.nome]), [['Weapon', 'Teste']]);
  await assert.rejects(lerGuia('{"a":1}'), { codigo: 'GUIA_INVALIDO' }); await assert.rejects(lerGuia('{ruim'), { codigo: 'GUIA_INVALIDO' });
});
test('os dois idiomas têm os mesmos textos', () => { const k = (o, p = '') => Object.entries(o).flatMap(([a, v]) => typeof v === 'object' ? k(v, p + a + '.') : [p + a]); assert.deepEqual(k(TEXTOS.en).sort(), k(TEXTOS.pt).sort()); });
