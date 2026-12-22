// Converte o texto de um item copiado em portugues para o formato em ingles aceito pelo PoB2.
// Nada e adivinhado: linha sem equivalente vira aviso; base sem equivalente vira erro.
import fs from 'node:fs';
import path from 'node:path';
const NUM = /[+-]?\d+(?:[.,]\d+)?|#/g;
const chave = s => s.replace(NUM, '#').replace(/\s+/g, ' ').trim().toLowerCase();
let _t; const T = () => _t ??= JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'pt.json'), 'utf8'));
const RAR = [['normal', 'Normal'], ['mágic', 'Magic'], ['rar', 'Rare'], ['únic', 'Unique']];
const SUF = { implícito: 'implicit', implicito: 'implicit', runa: 'rune', encantamento: 'enchant', profanado: 'desecrated', rompido: 'fractured', criado: 'crafted', aumentado: 'augmented' };
export const emPortugues = t => /^(Classe d[eo] Item|Raridade): /m.test(t);

function maior(mapa, nome) { // nome exato ou o nome conhecido mais longo contido na linha
  const s = nome.toLowerCase().trim();
  if (mapa[s]) return mapa[s];
  let m; for (const k in mapa) if (!k.startsWith('u:') && (!m || k.length > m.length) && (' ' + s + ' ').includes(' ' + k + ' ')) m = k;
  return m && mapa[m];
}
function mod(linha) {
  const nums = linha.match(NUM) ?? [], c = (T().stats[chave(linha)] ?? []).map(v => {
    const usados = [];
    for (let i = 0; i < v.l.length; i++) if (v.l[i] === '#') usados.push(nums[i]); else if (v.l[i].replace(',', '.') !== nums[i].replace(',', '.')) return null;
    let k = 0; return v.en.replace(/[+-]?#/g, m => { const n = usados[k++].replace(',', '.'); return m.length > 1 && !/^[+-]/.test(n) ? m[0] + n : n; });
  }).filter(Boolean);
  return [...new Set(c)];
}
export function traduzir(texto) {
  const avisos = [], out = [], secoes = texto.replace(/[\r\u3164]/g, '').trim().split(/\n-{4,}\n?/).map(s => s.split('\n').map(l => l.trim()).filter(Boolean));
  const [cab, ...resto] = secoes;
  const r = cab.find(l => l.startsWith('Raridade: '))?.slice(10).toLowerCase() ?? '', rar = RAR.find(([p]) => r.startsWith(p))?.[1];
  if (!rar) throw new Error('raridade não reconhecida: ' + r);
  const nomes = cab.slice(cab.findIndex(l => l.startsWith('Raridade: ')) + 1).filter(l => !/^Você não pode usar/.test(l));
  const linhaBase = (nomes[1] ?? nomes[0] ?? '').replace(/ (Superior|Excepciona(l|is))$/, ''), base = maior(T().itens, linhaBase);
  if (!base) throw new Error('base não reconhecida em português: ' + linhaBase);
  out.push('Rarity: ' + rar);
  if (rar === 'Unique' && nomes[1]) { const u = T().itens['u:' + nomes[0].toLowerCase()]; if (!u) avisos.push('nome do único sem tradução: ' + nomes[0]); out.push(u ?? nomes[0], base); }
  else if (rar === 'Rare' && nomes[1]) out.push(nomes[0], base); else out.push(base);
  for (const sec of resto) {
    const s = [], falhas = []; let achou = false;
    for (let i = 0; i < sec.length; i++) {
      let l = sec[i], m;
      if (/^[({]/.test(l)) continue; // explicacoes e cabecalhos da copia avancada
      if (m = l.match(/^(Nível do Item|Qualidade|Encaixes)(?: \([^)]*\))?: (.*)$/)) { s.push({ 'Nível do Item': 'Item Level', Qualidade: 'Quality', Encaixes: 'Sockets' }[m[1]] + ': ' + m[2].replace(/\s*\(aumentad[oa]\)/, ' (augmented)')); achou = true; continue; }
      if (/^Corrompido( Duas Vezes)?$/.test(l)) { s.push('Corrupted'); achou = true; continue; }
      if (/^(Espelhado|Santificado|Não Modificável|Item Rompido|Não Identificado)$/.test(l)) { achou = true; if (l === 'Não Identificado') avisos.push('item não identificado: os atributos estão ocultos'); continue; }
      if (m = l.match(/^Concede Habilidade: (.*)$/)) {
        achou = true; const n = m[1].match(/\d+/)?.[0], g = T().hab[base] ?? maior(T().gemas, m[1].replace(/\(?(?:de )?nível \d+\)?/i, '').replace(/\s+/g, ' ').trim());
        g ? s.push(`Grants Skill: ${n ? `Level ${n} ` : ''}${g}`) : falhas.push(l); continue;
      }
      if (/^(Requer: |Requisitos:?$|Nota: )/.test(l) || /^[^\d+-][^:]{2,40}: [\d+.,%-]/.test(l) && !mod(l).length) { achou = true; continue; } // propriedades recalculadas pelo PoB2
      l = l.replace(/(\d)\([^)]*\)/g, '$1').replace(/ — Valor não escalável$/, '');
      const sf = l.match(/ \((implicit|rune|enchant|desecrated|fractured|crafted|augmented|implícito|implicito|runa|encantamento|profanado|rompido|criado|aumentado)\)$/i);
      const limpa = x => x.replace(/ \([a-zíçã]+\)$/i, '');
      let en = [], n = 0;
      for (n = Math.min(5, sec.length - i); n >= 1; n--) { en = mod([limpa(l), ...sec.slice(i + 1, i + n).map(limpa)].join(' ')); if (en.length) break; }
      if (!en.length) { falhas.push(l); if (sf) achou = true; continue; }
      if (en.length > 1) avisos.push(`tradução ambígua: "${limpa(l)}" (${en.join(' ou ')})`);
      i += n - 1; achou = true;
      const tag = sf ? ` (${SUF[sf[1].toLowerCase()] ?? sf[1].toLowerCase()})` : '';
      s.push(...en[0].split('\n').map(x => x + tag));
    }
    // em unicos, uma secao inteira sem atributos e o texto de ambientacao
    if (falhas.length && (achou || rar !== 'Unique')) avisos.push(...falhas.map(f => 'atributo não traduzido, ficou fora do cálculo: ' + f));
    if (s.length) out.push('--------', ...s);
  }
  return { texto: out.join('\n'), avisos, nome: nomes.slice(0, 2).join(', ') };
}
