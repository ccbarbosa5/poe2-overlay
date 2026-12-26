// The stored guide builds: usually one, or the variations of the same one. Each has an id, so it can be replaced where it is.
export const MAX_GUIDES = 5;
const newId = l => String(Math.max(0, ...l.map(g => +g.id || 0)) + 1);
const same = (a, b) => a.source?.type === b.source?.type && (b.source?.type === 'file' ? a.source.file === b.source.file : b.source?.type === 'link' && a.source.url === b.source.url);
// What was stored: up to 0.9.0 there was only the guide in use
export function stored(list, inUse) {
  const named = g => typeof g.name === 'string' ? g : { ...g, name: 'Build' }, l = (Array.isArray(list) ? list : []).filter(g => g?.id && Array.isArray(g.items)).slice(0, MAX_GUIDES).map(named);
  if (!Array.isArray(inUse?.items)) return { guides: l, guide: l[0] ?? null };
  const i = l.findIndex(g => g.id === inUse.id); if (i >= 0) return { guides: l, guide: l[i] };
  const g = named({ ...inUse, id: newId(l) }); return { guides: [g, ...l].slice(0, MAX_GUIDES), guide: g };
}
// Adds a guide, or puts it in the place of another: the one being replaced, or one from the same file or link. null when it is full.
export function put(guides, g, replaceId = null) {
  const old = guides.find(x => x.id === replaceId) ?? guides.find(x => same(x, g));
  if (!old && guides.length >= MAX_GUIDES) return null;
  const fresh = { ...g, id: old?.id ?? newId(guides) }; return { guides: old ? guides.map(x => x === old ? fresh : x) : [...guides, fresh], guide: fresh };
}
export function remove(guides, id) { const i = guides.findIndex(g => g.id === id), l = guides.filter(g => g.id !== id); return { guides: l, guide: l[Math.min(Math.max(i, 0), l.length - 1)] ?? null }; }
// Names short enough for a button: what all of them start with ("Minion Army - Campaign", "Minion Army - Endgame") is left out
export function shortNames(names) {
  const parts = names.map(n => n.split(' - ')); let k = 0;
  if (names.length > 1) while (parts.every(p => p.length > k + 1 && p[k] === parts[0][k])) k++;
  const l = parts.map(p => p.slice(k).join(' - ')); return l.map((n, i) => l.indexOf(n) === i ? n : `${n} (${l.slice(0, i + 1).filter(x => x === n).length})`);
}
