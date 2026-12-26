// Follows the guide build: where it came from, whether it can be checked again, and which pieces changed.
import { rawLink } from './import.mjs';

// What the user gave: a link can be read again, a pasted code can't
export function originOf(text) {
  const t = text.trim().replace(/^http:/i, 'https:');
  return /^https:/i.test(t) && rawLink(t) ? { type: 'link', url: t } : { type: 'code' };
}
// These sites ask programs not to read builds on their own (robots.txt): the app reads them only when the user presses the button
const BY_HAND = /^https:\/\/(pobb\.in|pastebin\.com)\//;
export const checksAlone = s => s?.type === 'file' || (s?.type === 'link' && !BY_HAND.test(s.url));
export const canCheck = s => s?.type === 'file' || s?.type === 'link';
export const DAY = 864e5;
export const isDue = (g, now = Date.now()) => g?.source?.type === 'link' && checksAlone(g.source) && now - (g.checked ?? 0) >= DAY;

const keyed = items => { const n = {}, m = new Map(); for (const i of items) { const p = i.place ?? i.slot; n[p] = (n[p] ?? 0) + 1; m.set(p + '#' + n[p], { place: p, is: JSON.stringify([i.name, i.base ?? null, i.lines]) }); } return m; };
// Places whose item is new, different or gone, in the order of the build
export function changedPlaces(before, after) {
  const a = keyed(before), b = keyed(after), l = [];
  for (const [k, x] of b) if (a.get(k)?.is !== x.is) l.push(x.place);
  for (const [k, x] of a) if (!b.has(k)) l.push(x.place);
  return [...new Set(l)];
}
