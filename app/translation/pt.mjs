// Converts the text of an item copied in Portuguese to the English format PoB2 accepts.
// Nothing is guessed: a line without a match becomes a warning; a base without a match becomes an error.
import fs from 'node:fs';
import path from 'node:path';
const NUM = /[+-]?\d+(?:[.,]\d+)?|#/g;
const key = s => s.replace(NUM, '#').replace(/\s+/g, ' ').trim().toLowerCase();
let _t; const T = () => _t ??= JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'pt.json'), 'utf8'));
const RAR = [['normal', 'Normal'], ['mágic', 'Magic'], ['rar', 'Rare'], ['únic', 'Unique']];
const SUF = { implícito: 'implicit', implicito: 'implicit', runa: 'rune', encantamento: 'enchant', profanado: 'desecrated', rompido: 'fractured', criado: 'crafted', aumentado: 'augmented' };
export const isPortuguese = t => /^(Classe d[eo] Item|Raridade): /m.test(t);

function longest(maps, name) { // exact name, or the longest known name contained in the line
  const s = name.toLowerCase().trim();
  if (maps[s]) return maps[s];
  let m; for (const k in maps) if (!k.startsWith('u:') && (!m || k.length > m.length) && (' ' + s + ' ').includes(' ' + k + ' ')) m = k;
  return m && maps[m];
}
function mod(line) {
  const nums = line.match(NUM) ?? [], c = (T().stats[key(line)] ?? []).map(v => {
    const used = [];
    for (let i = 0; i < v.l.length; i++) if (v.l[i] === '#') used.push(nums[i]); else if (v.l[i].replace(',', '.') !== nums[i].replace(',', '.')) return null;
    let k = 0; return v.en.replace(/[+-]?#/g, m => { const n = used[k++].replace(',', '.'); return m.length > 1 && !/^[+-]/.test(n) ? m[0] + n : n; });
  }).filter(Boolean);
  return [...new Set(c)];
}
export function translate(text) {
  const warnings = [], out = [], sections = text.replace(/[\r\u3164]/g, '').trim().split(/\n-{4,}\n?/).map(s => s.split('\n').map(l => l.trim()).filter(Boolean));
  const [header, ...rest] = sections;
  const r = header.find(l => l.startsWith('Raridade: '))?.slice(10).toLowerCase() ?? '', rar = RAR.find(([p]) => r.startsWith(p))?.[1];
  if (!rar) throw new Error('unknown rarity: ' + r);
  const names = header.slice(header.findIndex(l => l.startsWith('Raridade: ')) + 1).filter(l => !/^Você não pode usar/.test(l));
  const baseLine = (names[1] ?? names[0] ?? '').replace(/ (Superior|Excepciona(l|is))$/, ''), base = longest(T().items, baseLine);
  if (!base) throw new Error('unknown Portuguese base: ' + baseLine);
  out.push('Rarity: ' + rar);
  if (rar === 'Unique' && names[1]) { const u = T().items['u:' + names[0].toLowerCase()]; if (!u) warnings.push('unique name without a translation: ' + names[0]); out.push(u ?? names[0], base); }
  else if (rar === 'Rare' && names[1]) out.push(names[0], base); else out.push(base);
  const isWeapon = !!header[0]?.startsWith('Classe') && !/An[eé]i|Amuleto|Cinto|Luva|Bota|Elmo|Capacete|Peitor|Armadura|Joia|Aljava|Escudo|Broqu|Foco|Frasco|Amuleto/i.test(header[0]);
  for (const sec of rest) {
    const s = [], misses = []; let matched = false;
    for (let i = 0; i < sec.length; i++) {
      let l = sec[i], m;
      if (/^[({]/.test(l)) continue; // explanations and headers from the advanced copy
      if (m = l.match(/^(Nível do Item|Qualidade|Encaixes)(?: \([^)]*\))?: (.*)$/)) { s.push({ 'Nível do Item': 'Item Level', Qualidade: 'Quality', Encaixes: 'Sockets' }[m[1]] + ': ' + m[2].replace(/\s*\(aumentad[oa]\)/, ' (augmented)')); matched = true; continue; }
      if (/^Corrompido( Duas Vezes)?$/.test(l)) { s.push('Corrupted'); matched = true; continue; }
      if (/^(Espelhado|Santificado|Não Modificável|Item Rompido|Não Identificado)$/.test(l)) { matched = true; if (l === 'Não Identificado') warnings.push('unidentified item: its stats are hidden'); continue; }
      if (m = l.match(/^Concede Habilidade: (.*)$/)) {
        matched = true; const n = m[1].match(/\d+/)?.[0], g = T().skill[base] ?? longest(T().gems, m[1].replace(/\(?(?:de )?nível \d+\)?/i, '').replace(/\s+/g, ' ').trim());
        g ? s.push(`Grants Skill: ${n ? `Level ${n} ` : ''}${g}`) : misses.push(l); continue;
      }
      if (/^(Requer: |Requisitos:?$|Nota: )/.test(l) || /^[^\d+-][^:]{2,40}: [\d+.,%-]/.test(l) && !mod(l).length) { matched = true; continue; } // properties PoB2 recalculates
      l = l.replace(/(\d)\([^)]*\)/g, '$1').replace(/ — Valor não escalável$/, '');
      const sf = l.match(/ \((implicit|rune|enchant|desecrated|fractured|crafted|augmented|implícito|implicito|runa|encantamento|profanado|rompido|criado|aumentado)\)$/i);
      const strip = x => x.replace(/ \([a-zíçã]+\)$/i, '');
      let en = [], n = 0;
      for (n = Math.min(5, sec.length - i); n >= 1; n--) { en = mod([strip(l), ...sec.slice(i + 1, i + n).map(strip)].join(' ')); if (en.length) break; }
      if (!en.length) { misses.push(l); if (sf) matched = true; continue; }
      if (en.length === 2 && en.every(x => /^Leech(es)? /.test(x))) en = en.filter(x => /^Leeches /.test(x) === isWeapon); // the game uses the same Portuguese line for a weapon's own leech and for the other items
      if (en.length > 1) warnings.push(`ambiguous translation: "${strip(l)}" (${en.join(' or ')})`);
      i += n - 1; matched = true;
      const tag = sf ? ` (${SUF[sf[1].toLowerCase()] ?? sf[1].toLowerCase()})` : '';
      s.push(...en[0].split('\n').map(x => x + tag));
    }
    // in uniques, a whole section without stats is flavour text
    if (misses.length && (matched || rar !== 'Unique')) warnings.push(...misses.map(f => 'untranslated stat, left out of the math: ' + f));
    if (s.length) out.push('--------', ...s);
  }
  return { text: out.join('\n'), warnings, name: names.slice(0, 2).join(', ') };
}
