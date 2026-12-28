// The runes of the guide's items (soul cores, idols and the like too) beside the ones in the character's items.
// A code carries them as "Rune: name". A .build file only has the author's text: "Runes: A and B", or a line with just the name.
const LABEL = /^(?:runas?|runes?|soul ?cores?|socketables?|socketed|sockets?|soquetes?|augments?)\s*:\s*(.+)$/i;
const RANKS = ['Lesser', '', 'Greater', 'Perfect'], rank = n => { const m = n.match(/^(Lesser|Greater|Perfect) (.+)$/); return m ? [m[2], RANKS.indexOf(m[1])] : [n, 1]; };
const times = s => { const [, n, name] = s.trim().match(/^(?:([1-9])\s*x\s+)?(.+)$/i) ?? [, 1, '']; return Array(+(n ?? 1)).fill(name.trim()); };

// said: what the guide calls runes. maybe: lines that only count if the game has a rune with that exact name
export function runeTexts(item) {
  if (item.raw) return { said: [...item.raw.matchAll(/^Rune: (.+)$/gm)].map(m => m[1].trim()).filter(n => n !== 'None'), maybe: [] };
  const said = [], maybe = [];
  for (const l of item.lines ?? []) {
    const m = l.match(LABEL); if (!m) { if (l.length < 60 && !/%|[+\d]\d/.test(l)) maybe.push(...times(l)); continue; }
    said.push(...m[1].split(/\s*[,;+/|&]\s*|\s+(?:and|e|y)\s+/i).filter(x => x && !/^(?:[\dS\s]+|none)$/i.test(x)).flatMap(times)); // "Sockets: S S" and "Sockets: 2" name nothing
  }
  return { said: said.slice(0, 8), maybe: maybe.slice(0, 40) };
}
// known: { name, effect } of each text the game has a rune for. worn: { runes, sockets } of the item in the same place
export function planRunes(texts, known, worn) {
  const find = n => known[n.toLowerCase()], list = [...texts.said.map(n => find(n) ?? { name: n }), ...texts.maybe.map(find).filter(Boolean)].slice(0, 8), free = [...worn?.runes ?? []], own = new Map();
  const take = ok => list.forEach((r, i) => { if (own.has(i)) return; const at = free.findIndex(f => ok(rank(f), rank(r.name))); if (at >= 0) own.set(i, free.splice(at, 1)[0]); });
  take((a, b) => a[0] === b[0] && a[1] === b[1]); take((a, b) => a[0] === b[0] && a[1] > b[1]); take((a, b) => a[0] === b[0]); // the same rune, a better one, a weaker one
  return list.map((r, i) => { const has = own.get(i) ?? null; return { name: r.name, effect: r.effect || null, has, state: !has ? 'missing' : rank(has)[1] < rank(r.name)[1] ? 'lower' : 'have' }; });
}
