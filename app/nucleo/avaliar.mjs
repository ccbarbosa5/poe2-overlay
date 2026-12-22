// Da resposta do motor ao veredito que a pessoa le. Regras fixas; nada e estimado aqui.
import { emPortugues, traduzir } from '../traducao/pt.mjs';
import { TEXTOS } from './textos.mjs';
import { detalhar } from './detalhes.mjs';
import { noGuia } from './guia.mjs';

export const ehItem = t => /^(Rarity|Raridade): /m.test(t) && /^-{4,}$/m.test(t);
const pct = (d, a) => a > 0 ? Math.round((d / a - 1) * 1000) / 10 : null;

export function julgar(s, antes, r, T, incompleto) {
  const onde = T.encaixe[s.joia ? 'joia' : s.slot] ?? s.slot;
  if (s.erro) return { nota: -1, cor: 'ruim', titulo: T.nada, avisos: [] };
  const dano = pct(s.dps, antes.dps), defesa = pct(s.stats.TotalEHP, antes.stats.TotalEHP), d = dano ?? 0, e = defesa ?? 0, a = antes.stats, b = s.stats;
  const falta = ['Str', 'Dex', 'Int'].filter(k => b['Req' + k] > b[k] && !(a['Req' + k] > a[k])).map(k => T.falta(Math.ceil(b['Req' + k] - b[k]), T.attr[k]));
  if (b.SpiritUnreserved < 0 && a.SpiritUnreserved >= 0) falta.push(T.faltaSpirit);
  if (r.nivelPede > r.nivel) falta.unshift(T.nivel(r.nivelPede));
  const cai = ['FireResist', 'ColdResist', 'LightningResist'].filter(k => b[k] < 75 && b[k] < a[k]);
  const risco = cai.filter(k => a[k] - b[k] >= 15 || b[k] < 0);
  let v;
  if (Math.abs(d) < 1 && Math.abs(e) < 1) v = [1, 'neutro', T.tantoFaz];
  else if (d < 1 && e < 1) v = [0, 'ruim', T.naoTroque(onde)];
  else if (d > -1 && e > -1) v = [4, 'bom', s.atual ? T.troque(onde) : T.livre];
  else if (d > 0 && d >= -2 * e) v = [3, 'bom', T.peloDano(onde)];
  else if (e > 0 && e >= -2 * d) v = [3, 'bom', T.pelaDefesa(onde)];
  else if (Math.min(d, e) <= -2 * Math.max(d, e)) v = [0, 'ruim', T.naoTroque(onde)];
  else v = [2, 'medio', d > 0 ? T.soDano : T.soDefesa];
  if (v[0] >= 3 && risco.length) v = [2, 'medio', T.corrigir];
  if (v[0] >= 2 && falta.length) v = [1.5, 'medio', T.aindaNao];
  if (incompleto && v[1] === 'bom') v[1] = 'medio';
  return { nota: v[0], cor: v[1], titulo: v[2], dano, defesa, avisos: [...falta, ...cai.map(k => T.resCai(T.res[k], b[k]))],
    valores: { dano: [antes.dps, s.dps], defesa: [a.TotalEHP, b.TotalEHP] }, detalhes: detalhar(antes, s, T) };
}

export async function avaliar(motor, original, idioma = 'en', guia = null, comOutros = false) {
  const T = TEXTOS[idioma], texto = original.replace(/\r/g, '');
  if (!/^(Rarity|Raridade): /m.test(texto)) throw new Error('IDIOMA');
  let en = texto, fora = [], nome;
  if (emPortugues(texto)) { try { ({ texto: en, avisos: fora, nome } = traduzir(texto)); } catch { throw new Error('ITEM_DESCONHECIDO'); } }
  const oculto = /^(Unidentified|Não Identificado)$/m.test(texto);
  const r = await motor.pedir('item', { texto: en, outros: comOutros });
  fora = [...fora, ...r.naoCalculados];
  const base = { tipo: 'item', texto: en, peca: r.tipo, nome: nome ?? r.nome, raridade: r.raridade, base: r.base === r.nome ? null : r.base };
  if (!r.resultados.length) return { ...base, cor: 'neutro', titulo: T.semEncaixe, sub: T.semEncaixeSub, avisos: [], outros: [] };
  const l = r.resultados.map(s => ({ slot: s.slot, atual: s.atual ?? null, igual: !!s.igual, tira: !!s.tira, onde: s.tira ? T.noEscudo : T.encaixe[s.joia ? 'joia' : s.slot] ?? s.slot, ...julgar(s, r.antes, r, T, fora.length > 0 || oculto) }));
  const soma = x => (x.dano ?? 0) + (x.defesa ?? 0);
  l.sort((a, b) => a.tira - b.tira || b.nota - a.nota || soma(b) - soma(a));
  base.guia = noGuia(guia, { nome: r.nome, raridade: r.raridade, texto: en, slot: l[0].slot.replace(/^(Weapon \d) .+$/, '$1'), joia: !!r.resultados[0].joia }, T);
  const [m, ...outros] = l, igual = !oculto && l.find(x => x.igual || (!fora.length && x.atual === r.nome && !x.dano && !x.defesa && !x.avisos.length));
  if (igual) return { ...base, ...igual, cor: 'neutro', titulo: T.equipado, avisos: [], outros: [] };
  return { ...base, ...m, avisos: [...m.avisos, ...(oculto ? [T.oculto] : fora.length ? [T.incompleto] : []), ...(r.antes.dps > 0 ? [] : [T.semDano])], fora, outros: outros.slice(0, 2).map(({ onde, atual, dano, defesa, cor }) => ({ onde, atual, dano, defesa, cor })) };
}
