// Aba Comparar: mede cada item da build guia, um por vez, no lugar do que a pessoa usa hoje.
import { avaliar } from './avaliar.mjs';

const titulo = n => String(n ?? '').split(',')[0].trim();
const base = i => i.base ?? i.nome.split(', ').slice(1).join(', ');
const cabe = (slot, i) => slot === i.lugar || slot === i.slot || slot.replace(/ \d$/, '') === i.slot;
export const estadoDe = v => { const a = v.dano ?? 0, b = v.defesa ?? 0; return v.igual ? 'igual' : v.cor === 'bom' && Math.min(a, b) > -1 ? 'sobe' : ['bom', 'medio'].includes(v.cor) && Math.max(a, b) > 0 ? 'depende' : 'fica'; }; // perder mais de 1% de um lado: a pessoa decide
const soma = v => (v.dano ?? 0) + (v.defesa ?? 0);
export const textoDoGuia = i => i.bruto ?? `Rarity: RARE\n${titulo(i.nome)}\n${base(i)}\n--------\nItem Level: 80\n--------\n${i.linhas.join('\n')}`;

// pedir(op, dados) fala com o motor. aoAndar(feito, total) devolve false para parar no meio (a build ou o guia mudou).
export async function comparar(pedir, guia, idioma, aoAndar = () => true) {
  const { itens: meus } = await pedir('vestidos'), prontos = [], medidos = [];
  for (const [n, i] of guia.itens.entries()) {
    if (aoAndar(n, guia.itens.length) === false) return null;
    const igual = i.unico && meus.find(m => m.unico && cabe(m.slot, i) && titulo(m.nome) === titulo(i.nome) && !prontos.some(p => p.slot === m.slot));
    if (igual) { prontos.push({ i, slot: igual.slot, estado: 'igual' }); continue; }
    try {
      const texto = i.unico && !i.bruto ? (await pedir('unico', { nome: titulo(i.nome) })).texto : textoDoGuia(i);
      if (!texto) { medidos.push({ i }); continue; }
      const r = await pedir('item', { texto }), so = r.resultados.filter(x => x.slot === i.lugar);
      if (/^Weapon/.test(i.lugar) && so.length) r.resultados = so;
      medidos.push({ i, texto, r, v: await avaliar({ pedir: async () => r }, texto, idioma) });
    } catch (e) { if (/^MOTOR/.test(e.message)) throw e; medidos.push({ i }); }
  }
  // Dois aneis do guia nao podem ir para o mesmo dedo: o melhor escolhe primeiro
  const usados = new Set(prontos.map(p => p.slot));
  medidos.sort((a, b) => (b.v?.nota ?? -1) - (a.v?.nota ?? -1) || soma(b.v ?? {}) - soma(a.v ?? {}));
  for (const m of medidos) {
    const livres = m.r?.resultados.filter(x => !usados.has(x.slot)) ?? [];
    if (!livres.length) { const slot = [m.i.lugar, `${m.i.slot} 1`, `${m.i.slot} 2`, m.i.slot].find(s => !usados.has(s)) ?? m.i.lugar; usados.add(slot); prontos.push({ i: m.i, slot, estado: 'nada' }); continue; }
    const v = livres.length === m.r.resultados.length ? m.v : await avaliar({ pedir: async () => ({ ...m.r, resultados: livres }) }, m.texto, idioma);
    usados.add(v.slot); prontos.push({ i: m.i, slot: v.slot, v, estado: estadoDe(v) });
  }
  const lugares = prontos.map(({ i, slot, v, estado }) => ({ slot: slot.replace(/^(Weapon \d) .+$/, '$1'), estado, nome: titulo(i.nome), base: base(i) || null, peca: v?.peca ?? i.peca ?? null, unico: i.unico, linhas: i.linhas, titulo: v?.titulo ?? null, dano: v?.dano ?? null, defesa: v?.defesa ?? null, avisos: v?.avisos ?? [], medio: !!(i.unico && !i.bruto && v), meu: meus.find(m => m.slot === slot) ?? null }));
  for (const m of meus) if (!lugares.some(l => l.slot === m.slot)) lugares.push({ slot: m.slot, estado: 'fora', nome: null, linhas: [], avisos: [], meu: m });
  const ordem = { sobe: 0, depende: 1 };
  return { lugares, melhorar: lugares.filter(l => l.estado in ordem).sort((a, b) => ordem[a.estado] - ordem[b.estado] || soma(b) - soma(a)).map(l => l.slot) };
}
