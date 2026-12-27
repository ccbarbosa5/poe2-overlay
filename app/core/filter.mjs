// A loot filter made from NeverSink's: the newest one, untouched, with the guide's items the player still lacks highlighted on top. It never hides anything by itself.
import fs from 'node:fs'; import path from 'node:path'; import { Failure } from './import.mjs';
export const LEVEL_FILES = ['0-SOFT', '1-REGULAR', '2-SEMI-STRICT', '3-STRICT', '4-VERY-STRICT', '5-UBER-STRICT', '6-UBER-PLUS-STRICT'];
const REPO = 'https://raw.githubusercontent.com/NeverSinkDev/NeverSink-Filter-for-PoE2/HEAD/', MARK = '# PoE2 Overlay filter';
// Short on purpose: the list in the game cuts long names. "Infernalist 3" is the build and how much it hides
export const filterName = (build, level) => `${String((build?.ascendancy && build.ascendancy !== 'None' ? build.ascendancy : build?.className) ?? '').replace(/[^\p{L}\p{N} ]/gu, '').trim().slice(0, 24) || 'PoE2 Overlay'} ${level}`;
const title = n => String(n ?? '').split(',')[0].trim();

// What to highlight: guide uniques the player doesn't wear, and the bases of the guide’s rares the player doesn’t wear
export function wantedDrops(items, worn, bases) { // bases: the game's base for each item, or false
  const r = { uniques: [], rares: [] };
  items.forEach((i, n) => {
    const base = bases[n]; if (!base || /[("\n]/.test(base)) return;
    if (i.unique ? worn.some(w => w.unique && title(w.name) === title(i.name)) : worn.some(w => w.base === base)) return;
    const l = i.unique ? r.uniques : r.rares; if (!l.some(x => x.base === base && (!i.unique || x.name === title(i.name)))) l.push(i.unique ? { name: title(i.name), base } : { base });
  });
  return r;
}
const quoted = l => [...new Set(l.map(x => x.base))].map(b => `"${b}"`).join(' ');
const block = (what, rarity, bases, style) => `Show # PoE2 Overlay: ${what}\n\tRarity ${rarity}\n\tBaseType == ${bases}\n${style.map(s => `\t${s}\n`).join('')}\n`;
const LICENSE = 'NeverSink\'s filter is used under the MIT License. Copyright (c) 2026 NeverSink\nPermission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\nThe above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.';
export function makeFilter(source, drops) {
  const text = source.replace(/\r\n/g, '\n').replace(/^\ufeff/, ''), first = text.search(/^(Show|Hide)\b/m);
  if (first < 0 || !/NeverSink/.test(text.slice(0, 2000)) || (text.match(/^Show\b/gm) ?? []).length < 50) throw new Failure('FILTER_BAD');
  const ours = [drops.uniques.length && block('uniques from the guide', 'Unique', quoted(drops.uniques), ['SetFontSize 45', 'SetTextColor 255 255 255 255', 'SetBorderColor 255 190 90 255', 'SetBackgroundColor 120 40 160 255', 'PlayAlertSound 6 300', 'PlayEffect Purple', 'MinimapIcon 0 Purple Star']),
    drops.rares.length && block('bases from the guide', 'Rare', quoted(drops.rares), ['SetFontSize 45', 'SetTextColor 255 240 140 255', 'SetBorderColor 190 110 255 255', 'SetBackgroundColor 60 20 90 255', 'PlayEffect Purple', 'MinimapIcon 1 Purple Diamond'])].filter(Boolean).join('');
  return { version: text.match(/^# VERSION:\s*(\S+)/m)?.[1] ?? null, text: `${MARK}: NeverSink's filter with your guide's items highlighted on top. Made again by the app, so changes here are lost.\n${LICENSE.split('\n').map(l => '# ' + l).join('\n')}\n#\n${text.slice(0, first)}${ours}${text.slice(first)}` };
}
export async function download(level, get = fetch) {
  let r; try { r = await get(REPO + encodeURIComponent(`NeverSink's filter 2 - ${LEVEL_FILES[level]}.filter`), { headers: { 'User-Agent': 'poe2-overlay' }, signal: AbortSignal.timeout(30000) }); } catch { throw new Failure('OFFLINE'); }
  if (!r.ok) throw new Failure('SITE_REFUSED'); return r.text();
}
// Only ever replaces a file this app made
export function saveFilter(folder, text, title) {
  if (!fs.existsSync(folder)) throw new Failure('FILTER_FOLDER');
  for (let n = 1; n < 10; n++) {
    const name = title + (n > 1 ? ` (${n})` : ''), file = path.join(folder, name + '.filter');
    if (fs.existsSync(file) && !fs.readFileSync(file, 'utf8').startsWith(MARK)) continue;
    fs.writeFileSync(file + '.tmp', text); fs.renameSync(file + '.tmp', file); return name;
  }
  throw new Failure('FILTER_FOLDER');
}
