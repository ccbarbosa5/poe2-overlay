// Turns what the user pasted (link or code) into the build XML. Only talks to the site in the link itself.
import { createHash } from 'node:crypto';
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';

const SITES = [
  [/^https:\/\/(?:www\.)?poe2?\.ninja\/(?:poe2\/)?pob\/([\w-]+)/, 'https://poe.ninja/poe2/pob/raw/'],
  [/^https:\/\/pobb\.in\/(?:pob\/)?([\w-]+)/, 'https://pobb.in/pob/'],
  [/^https:\/\/maxroll\.gg\/poe2\/pob\/([\w-]+)/, 'https://maxroll.gg/poe2/api/pob/'],
  [/^https:\/\/pob\.codes\/b\/([\w-]+)/, 'https://api.pob.codes/', '/raw'],
  [/^https:\/\/poe2db\.tw\/(?:\w+\/)?pob\/([\w-]+)/, 'https://poe2db.tw/pob/', '/raw'],
  [/^https:\/\/pastebin\.com\/(?:raw\/)?(\w+)/, 'https://pastebin.com/raw/'],
];
export const rawLink = t => { for (const [re, before, after = ''] of SITES) { const m = t.match(re); if (m) return before + m[1] + after; } return null; };
// Character page on poe.ninja: the app only keeps the address to open it in the browser. The user still copies the code.
export function ninjaPage(t) {
  const m = t.trim().match(/^https:\/\/(?:www\.)?(poe\.ninja\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?poe2\/(?:profile|builds)\/[\w.~%\/-]*?character\/(?:[^\/?#\s]+\/)?([^\/?#\s]+))\/?(?:[?#]\S*)?$/);
  try { return m && { url: 'https://' + m[1], name: decodeURIComponent(m[2]).slice(0, 40) }; } catch { return null; }
}
// The list of characters of the same account, from the address of one of them without its name
export const characterList = profile => { const m = profile.match(/\/poe2\/(?:profile\/([^\/]+)\/|builds\/.*character\/([^\/]+)\/$)/); return m ? 'https://poe.ninja/poe2/profile/' + (m[1] ?? m[2]) : 'https://poe.ninja/account'; };
export class Failure extends Error { constructor(code) { super(code); this.code = code; } }

export function validate(xml) {
  if (/<PathOfBuilding>/.test(xml)) throw new Failure('POE1');
  if (!/<PathOfBuilding2>/.test(xml) || !/<Build /.test(xml) || !/<\/PathOfBuilding2>\s*$/.test(xml)) throw new Failure('INVALID_CODE');
  return xml;
}
export function decode(code) {
  const b = Buffer.from(code.replace(/\s+/g, '').replaceAll('-', '+').replaceAll('_', '/'), 'base64');
  let xml; try { xml = zlib.inflateSync(b, { maxOutputLength: 50e6 }).toString('utf8'); } catch { throw new Failure('INVALID_CODE'); }
  return validate(xml);
}
// A copied text that is a whole PoE 2 build code: gives the build, or null for anything else
export function copiedBuild(text) {
  const t = text.trim(); if (t.length < 300 || !/^[\w+/=-]+$/.test(t)) return null;
  try { const xml = decode(t); return { xml, className: xml.match(/<Build [^>]*?\bclassName="([^"]*)"/)?.[1] ?? null }; } catch { return null; }
}
// What makes two copies of a build the same character: level, passives, skills and gear
export function sameness(xml) {
  const part = re => xml.match(re)?.[0] ?? '', nodes = [...xml.matchAll(/<Spec\b[^>]*?\bnodes="([^"]*)"/g)].map(m => m[1].split(',').sort().join()).join('|');
  return createHash('sha1').update([part(/<Build\b[^>]*?\blevel="\d+"/).match(/level="(\d+)"/)?.[1], nodes, part(/<Skills\b[\s\S]*?<\/Skills>/), part(/<Items\b[\s\S]*?<\/Items>/)].join('\n')).digest('hex');
}
export async function importBuild(text, search = fetch) {
  const t = text.trim();
  if (!t) throw new Failure('EMPTY');
  if (/^</.test(t)) return validate(t);
  if (!/^https?:/i.test(t)) return decode(t);
  const url = rawLink(t.replace(/^http:/i, 'https:'));
  if (!url) throw new Failure('UNKNOWN_LINK');
  let r; try { r = await search(url, { headers: { 'User-Agent': 'poe2-overlay' }, signal: AbortSignal.timeout(20000) }); } catch { throw new Failure('OFFLINE'); }
  if (!r.ok) throw new Failure(r.status === 404 ? 'LINK_NOT_FOUND' : 'SITE_REFUSED');
  return decode(await r.text());
}
// Builds saved by PoB2 on this PC. Never opens PoB2's settings file, which stores the login.
export function pobBuilds(documents) {
  const root = path.join(documents, 'Path of Building (PoE2)', 'Builds');
  let l; try { l = fs.readdirSync(root, { recursive: true, withFileTypes: true }); } catch { return []; }
  return l.filter(e => e.isFile() && /\.xml$/i.test(e.name)).map(e => { const file = path.join(e.parentPath, e.name); return { name: path.relative(root, file).slice(0, -4), file, when: fs.statSync(file).mtimeMs }; }).sort((a, b) => b.when - a.when);
}
