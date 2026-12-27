// Search list for the game's Market: what to look for to find an item like the guide's.
// The names come from the official trade site's own list (shipped with PoB2), so a stat it doesn't have is never shown as something to search.
import fs from 'node:fs';
import { guideText } from './compare.mjs';

const NUM = /[+-]?\d+(?:\.\d+)?/g, plain = s => s.replace(/\([\d.,–-]+\)/g, '').replace(/\s*\((?:implicit|rune|enchant|crafted|fractured|desecrated|augmented)\)\s*$/i, '').trim();
const key = s => s.replace(/[+-]?#/g, '#').replace(NUM, '#').replace(/\s+/g, ' ').trim().toLowerCase(), local = ' (local)';
const ELEMENTAL = /^#% to (fire|cold|lightning|all elemental) resistances?$/, TOTAL = '+#% total Elemental Resistance';
const ALWAYS = /^# to level of all .*skills$|^# to spirit$|^#% increased spirit$|^#% increased movement speed$/; // worth more than the measured numbers show
const LOCAL = { armour: /^#(?:% increased| to) (?:maximum )?(?:armour|evasion rating|energy shield)$|^#% increased block chance$/, weapon: /^# to accuracy rating$|^#% increased attack speed$/ };
const ARMOUR = new Set(['Helmet', 'Body Armour', 'Gloves', 'Boots', 'Shield', 'Focus']), OTHER = new Set(['Amulet', 'Ring', 'Belt', 'Quiver', 'Jewel']);

export function readStats(file) { // key of the line -> the text the Market uses
  const m = new Map(), s = fs.readFileSync(file, 'utf8');
  for (const [, id, text, type] of s.matchAll(/\["id"\] = "([^"]+)",\s*\["text"\] = "((?:[^"\\]|\\.)*)",\s*\["type"\] = "([^"]+)"/g)) if (type === 'explicit') { const t = text.replace(/\\n/g, '\n').replace(/\\(.)/g, '$1'), k = key(t); if (!m.has(k)) m.set(k, { id, text: t }); }
  return m;
}
export function portugueseStats(stats) { // the Portuguese data is Portuguese -> English: turned around here
  const m = new Map(); for (const [pt, l] of Object.entries(stats)) for (const x of l) if (x.l.every(v => v === '#')) { const k = key(x.en); if (!m.has(k)) m.set(k, pt); } return m;
}
const FLIP = [[/\breduced\b/, 'increased'], [/\bless\b/, 'more'], [/\bincreased\b/, 'reduced'], [/\bmore\b/, 'less']];
// A little under the guide's value finds far more items. Skill levels and other small whole numbers stay as they are.
const least = (v, k) => Number.isInteger(v) && (Math.abs(v) <= 5 || /^# to level of/.test(k)) ? v : Math.sign(v) * (Number.isInteger(v) || Math.abs(v) >= 10 ? Math.floor(Math.abs(v) * .8) : Math.floor(Math.abs(v) * 8 + 1e-6) / 10);

// lines: [{ text, score, own }]. own: comes with the base, so there is nothing to search. score: what the character loses without the line, or null if it wasn't measured
// Names of bases and uniques in Portuguese, from the same data
export function portugueseNames(items) { const m = new Map(), up = s => s.replace(/^\p{L}/u, c => c.toUpperCase()); for (const [pt, en] of Object.entries(items)) { const u = pt.startsWith('u:'), k = (u ? 'u:' : '') + en; if (!m.has(k)) m.set(k, up(u ? pt.slice(2) : pt)); } return m; }

export function searchList(item, lines, stats, { equal = false, pt = null } = {}) {
  const piece = item.piece ?? item.slot, kind = ARMOUR.has(piece) ? 'armour' : OTHER.has(piece) ? null : 'weapon', found = new Map(), unknown = [];
  for (const l of lines) {
    const text = plain(l.text), k = key(text); if (l.own || !k || !/#/.test(k) || /^(allocates|grants skill|bonded)/.test(k)) continue;
    let s = kind && LOCAL[kind].test(k) && stats.get(k + local) || stats.get(k), flipped = false;
    if (!s) for (const [from, to] of FLIP) if (from.test(k) && (s = stats.get(k.replace(from, to)))) { flipped = true; break; }
    if (!s) { unknown.push(text); continue; }
    const n = (text.match(NUM) ?? []).map(Number), value = n.length > 1 && /# to #/.test(k) ? (n[0] + n[1]) / 2 : n[0], old = found.get(s.id), at = key(s.text).replace(local, '');
    if (old) { old.score = l.score == null ? old.score : (old.score ?? 0) + l.score; if (Math.abs(value) > Math.abs(old.value)) old.value = value; continue; } // the same line twice is a rune beside the item's own
    found.set(s.id, { key: at, text: s.text.replace(/\n/g, ' '), value: flipped ? -value : value, flipped, average: n.length > 1 && /# to #/.test(k), score: l.score ?? null });
  }
  let l = [...found.values()]; const res = l.filter(x => ELEMENTAL.test(x.key));
  if (!equal && !pt && res.length > 1) { // any mix of the three does the same job, and is much easier to find
    const sum = { key: 'total', text: TOTAL, value: res.reduce((s, x) => s + x.value * (/all/.test(x.key) ? 3 : 1), 0), total: true, score: res.some(x => x.score != null) ? res.reduce((s, x) => s + (x.score ?? 0), 0) : null }; l.splice(l.indexOf(res[0]), 0, sum); l = l.filter(x => !res.includes(x));
  }
  const measured = l.some(x => x.score != null), always = x => ALWAYS.test(x.key), rank = x => always(x) ? 1e6 : x.score ?? 0;
  if (measured || l.some(always)) l = l.map((x, i) => [x, i]).sort((a, b) => rank(b[0]) - rank(a[0]) || a[1] - b[1]).map(x => x[0]);
  return { measured, unknown, lines: l.map((x, i) => {
    const own = pt?.get(x.key), name = pt && own ? own.replace(/^\p{L}/u, c => c.toUpperCase()) : x.text, v = equal ? x.value : least(x.value, x.key);
    return { name, copy: (name.replace(/ \(Local\)$/, '').replace(/^[+#%\s-]+/, '')), english: !!pt && !own, value: Number.isFinite(v) ? v : null, limit: x.flipped ? 'max' : 'min', average: !!x.average, total: !!x.total, first: equal || i < 3 && (always(x) || !measured || x.score >= .5), none: measured && !always(x) && x.score < .1 };
  }) };
}

// Measures what each line of the guide's item does for this character: the item is put on, and the lines are taken out one at a time.
export async function measureLines(request, item) {
  const plainLines = item.lines.map(text => ({ text, score: null }));
  if (item.unique || !item.lines.length) return [];
  try {
    const text = guideText(item), r = await request('item', { text, slot: / (Swap|Set \d)$/.test(item.place) ? item.place : undefined }), slot = (r.results.find(x => x.slot === item.place) ?? r.results[0])?.slot; if (!slot) return plainLines;
    const tag = 'market' + Math.random(), begin = () => request('why', { first: true, slot, text, alone: true, tag }); let w = await begin(), again = 0;
    for (let i = 0; w.more && i < 80; i++) try { w = await request('why', { tag }); } catch (e) { if (!/^NO_WHY/.test(e.message) || again++ > 8) throw e; w = await begin(); }
    if (w.more || !w.lines.length) return plainLines; // none: with this item on, the main skill stops, so there is nothing to compare
    const part = (v, total) => total > 0 ? 100 * v / total : 0;
    return w.lines.map(l => ({ text: l.text, own: l.own, score: part(l.dps, w.with.dps) + part(l.ehp, w.with.ehp) }));
  } catch (e) { if (/^ENGINE|^STOPPED/.test(e.message)) throw e; return plainLines; }
}
