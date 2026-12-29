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
// The build's own page, to open in the browser: the link the file carries, or the one the user pasted. Anyone can write a build file, so only a plain https address counts.
export function pageOf(g) {
  for (const l of [g?.link, g?.source?.type === 'link' && g.source.url]) try { const p = new URL(l.replace(/^http:/i, 'https:')); if (p.protocol === 'https:' && p.hostname.includes('.') && !p.username && !p.password) return { url: p.href, site: p.hostname.replace(/^www\./, '') }; } catch {}
  return null;
}
// Windows cuts an address this long, and poe-vault's carry the whole build: a small page of the app sends the browser there
export const LONG = 2000;
export const jumpPage = url => { const u = url.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); return `<!doctype html><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta http-equiv="refresh" content="0;url=${u}"><title>PoE2 Overlay</title><a href="${u}">Open the build</a>`; };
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
