// What a new version brings, in every language of the app, shown before updating. Each version carries the whole list in news.json, and the app reads the one of the version to come from its tag on GitHub.
const MOST = 5, parts = v => String(v).split('.').map(Number), isVersion = v => /^\d+\.\d+\.\d+$/.test(v);
export const newer = (a, b) => { const x = parts(a), y = parts(b), i = [0, 1, 2].find(n => x[n] !== y[n]); return i !== undefined && x[i] > y[i]; };
const lines = l => Array.isArray(l) ? l.filter(t => typeof t === 'string' && t.trim() && t.length <= 400).slice(0, 10) : [];
// "New: Title. The rest." The lines stay plain text, because the versions already installed show them as they are
const KINDS = { new: /^(?:New|Novo): /, changed: /^(?:Changed|Mudou): /, fixed: /^(?:Fixed|Corrigido): /, other: /^/ }, ORDER = Object.keys(KINDS);
export function readLine(t) {
  const kind = ORDER.find(k => KINDS[k].test(t)), rest = t.replace(KINDS[kind], ''), m = rest.match(/^(.{3,80}?)\. (.+)$/s);
  return { kind, title: m ? m[1] : rest, text: m ? m[2] : null };
}
// The pictures of a version go to its new things, in order: "portrait" is the player's own class, and the others are the items in ui/art/pieces
const withArt = (l, art) => { const names = Array.isArray(art) ? [...art] : []; return l.map(x => { const a = x.kind === 'new' ? names.shift() : null; return /^[a-z-]{1,30}$/.test(a ?? '') ? { ...x, art: a } : x; }); };
// The versions after "from" up to "to", the newest first
export function newsBetween(all, from, to, language) {
  if (!all || typeof all !== 'object') return [];
  return Object.keys(all).filter(v => isVersion(v) && !newer(v, to) && newer(v, from)).sort((a, b) => newer(a, b) ? -1 : 1).slice(0, MOST)
    .map(v => ({ version: v, lines: withArt(lines(all[v]?.[language] ?? all[v]?.en).map(readLine), all[v]?.art).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)) })).filter(x => x.lines.length);
}
// The list of a version that isn't installed yet. Null when it can't be read: the update works the same without it
export async function newsOf(version, get = fetch) {
  if (!isVersion(version)) return null;
  try { const r = await get(`https://raw.githubusercontent.com/ccbarbosa5/poe2-overlay/v${version}/app/core/news.json`, { signal: AbortSignal.timeout(15000) }); if (!r.ok) return null; const t = await r.text(); return t.length < 300000 ? JSON.parse(t) : null; } catch { return null; }
}
