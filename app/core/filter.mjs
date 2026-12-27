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
// NeverSink's own color styles, only the ones with the same rules as the default. What each label looks like in them: [text, border, background]
export const STYLES = {
  default: [['0 0 0', '0 0 0', '245 139 87'], ['0 240 190', '0 240 190', '0 75 30'], ['0 0 0', '0 0 0', '188 96 37'], ['20 240 240', '20 240 240', null], ['0 0 0', null, '235 235 235']],
  aura: [['154 222 210', '154 222 210', '20 20 0'], ['164 234 166', '164 234 166', '20 20 0'], ['255 119 119', '234 226 164', '20 20 0'], ['184 205 255', '184 205 255', null], ['255 255 255', '255 255 255', '50 50 50']],
  cobalt: [['255 255 255', '255 255 255', '130 30 190'], ['0 240 190', '0 240 190', '20 20 0'], ['255 255 255', '255 255 255', '188 96 37'], ['20 240 240', '20 240 240', null], ['255 255 255', '255 255 255', '50 50 50']],
  darkmode: [['245 139 87', '245 139 87', null], ['0 240 190', '0 240 190', '20 20 0'], ['188 96 37', '188 96 37', '53 13 13'], ['20 240 240', '20 240 240', null], ['255 255 255', '255 255 255', '50 50 50']],
  nebula: [['0 0 0', '0 0 0', '148 228 255'], ['255 255 255', '255 255 255', '146 8 68'], ['0 0 0', '0 0 0', '255 122 42'], ['42 244 244', '42 244 244', null], ['0 0 0', null, '237 245 252']],
  sunprism: [['0 0 0', '0 0 0', '255 176 32'], ['0 240 190', '0 240 190', '0 75 30'], ['0 0 0', '0 0 0', '255 154 134'], ['79 224 255', '79 224 255', '9 36 64'], ['0 0 0', null, '235 235 235']],
  vaal: [['0 0 0', '0 0 0', '180 76 58'], ['0 240 190', '0 240 190', '0 75 30'], ['0 0 0', '0 0 0', '188 96 37'], ['20 240 240', '20 240 240', null], ['0 0 0', null, '235 235 235']],
};
// Colors for the guide's items. The names are the ones the game has for the light beam and the map icon. [background of a unique, background of a base, border of a base]
const TINTS = { Purple: ['120 40 160', '60 20 90', '190 110 255'], Red: ['170 20 30', '80 10 15', '255 90 90'], Orange: ['190 85 10', '85 38 5', '255 160 60'], Yellow: ['165 135 0', '75 60 0', '255 225 70'], Green: ['20 125 45', '8 60 22', '90 235 120'], Cyan: ['0 125 135', '0 58 64', '80 235 245'], Blue: ['30 70 190', '12 30 90', '110 160 255'], Pink: ['190 40 120', '90 18 56', '255 130 200'] };
export const COLORS = Object.fromEntries(Object.entries(TINTS).map(([k, [strong, dark, bright]]) => [k, { unique: ['255 255 255', '255 190 90', strong], base: ['255 240 140', bright, dark] }]));
const label = ([text, border, back]) => ['SetFontSize 45', `SetTextColor ${text} 255`, `SetBorderColor ${border} 255`, `SetBackgroundColor ${back} 255`];
const quoted = l => [...new Set(l.map(x => x.base))].map(b => `"${b}"`).join(' ');
const block = (what, rarity, bases, style) => `Show # PoE2 Overlay: ${what}\n\tRarity ${rarity}\n\tBaseType == ${bases}\n${style.map(s => `\t${s}\n`).join('')}\n`;
const LICENSE = 'NeverSink\'s filter is used under the MIT License. Copyright (c) 2026 NeverSink\nPermission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\nThe above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.';
// Gives the rules of a filter the look of one of NeverSink's styles. What shows and what hides stays the same
const LOOK = /^\s*(Set|Play|MinimapIcon|DisableDropSound|EnableDropSound)/, parts = t => t.split(/^(?=(?:Show|Hide)\b)/m), tagOf = b => b.match(/^(?:Show|Hide)\b[^\n]*?(\$type\S+ \$tier\S+)/)?.[1];
export function paint(source, style) {
  const clean = t => t.replace(/\r\n/g, '\n').replace(/^\ufeff/, ''), looks = new Map(parts(clean(style)).map(b => [tagOf(b), b.split('\n').filter(l => LOOK.test(l))])); looks.delete(undefined); if (looks.size < 50) throw new Failure('FILTER_BAD');
  return parts(clean(source)).map(b => {
    const look = looks.get(tagOf(b)); if (!look) return b; const lines = b.split('\n'); let at = lines.findIndex(l => LOOK.test(l)); if (at < 0) at = 1 + lines.findLastIndex((l, i) => !i || /^\s+[A-Z]/.test(l));
    return [...lines.slice(0, at), ...look, ...lines.slice(at).filter(l => !LOOK.test(l))].join('\n');
  }).join('');
}
// The game keeps a copy of the NeverSink filters the player follows, and it is rebuilt more often than the one on GitHub. Answers the copy of this level, or null
const versionOf = t => t?.match(/^# VERSION:\s*(\S+)/m)?.[1] ?? '', release = t => versionOf(t).match(/^(\d+)\.(\d+)\.(\d+)([a-z]?)/)?.slice(1).map((x, i) => i < 3 ? String(x).padStart(4, '0') : x).join('.') ?? '', built = t => versionOf(t).split('.').slice(3).map(x => x.padStart(4, '0')).join('.');
export function followed(folder, level) {
  let best = null, files = []; try { files = fs.readdirSync(path.join(folder, 'OnlineFilters')); } catch { return null; }
  for (const f of files) try {
    const file = path.join(folder, 'OnlineFilters', f), s = fs.statSync(file); if (!s.isFile() || s.size > 5e6) continue;
    const t = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'), head = t.slice(0, 2500), at = t.search(/^#=+$/m);
    if (at < 0 || !/^#name:NeverSink-\d\w+-PoE2$/m.test(head) || !new RegExp(`^# TYPE:\\s*${LEVEL_FILES[level]}$`, 'm').test(head) || !/^# STYLE:\s*DEFAULT$/m.test(head) || !release(t) || (t.match(/^Show\b/gm) ?? []).length < 50) continue;
    if (!best || release(t) + built(t) > release(best) + built(best)) best = t.slice(at);
  } catch {}
  return best;
}
// The newest NeverSink filter there is, in the style the player chose
export async function newest(folder, level, style = 'default', get = fetch) {
  const local = followed(folder, level); let text;
  try { text = await download(level, get); } catch (e) { if (!local) throw e; text = local; }
  if (local && release(local) >= release(text)) text = local;
  return style === 'default' ? text : paint(text, await download(level, get, style));
}
export function makeFilter(source, drops, colors = {}) {
  const text = source.replace(/\r\n/g, '\n').replace(/^\ufeff/, ''), first = text.search(/^(Show|Hide)\b/m);
  if (first < 0 || !/NeverSink/.test(text.slice(0, 2000)) || (text.match(/^Show\b/gm) ?? []).length < 50) throw new Failure('FILTER_BAD');
  const look = (who, kind) => { const k = who in COLORS ? who : 'Purple'; return { name: k, lines: label(COLORS[k][kind]) }; }, u = look(colors.unique, 'unique'), b = look(colors.base, 'base');
  const ours = [drops.uniques.length && block('uniques from the guide', 'Unique', quoted(drops.uniques), [...u.lines, 'PlayAlertSound 6 300', `PlayEffect ${u.name}`, `MinimapIcon 0 ${u.name} Star`]),
    drops.rares.length && block('bases from the guide', 'Rare', quoted(drops.rares), [...b.lines, `PlayEffect ${b.name}`, `MinimapIcon 1 ${b.name} Diamond`])].filter(Boolean).join('');
  return { version: text.match(/^# VERSION:\s*(\S+)/m)?.[1] ?? null, text: `${MARK}: NeverSink's filter with your guide's items highlighted on top. Made again by the app, so changes here are lost.\n${LICENSE.split('\n').map(l => '# ' + l).join('\n')}\n#\n${text.slice(0, first)}${ours}${text.slice(first)}` };
}
export async function download(level, get = fetch, style = 'default') {
  const file = style === 'default' ? encodeURIComponent(`NeverSink's filter 2 - ${LEVEL_FILES[level]}.filter`) : `${encodeURIComponent(`(STYLE) ${style.toUpperCase()}`)}/${encodeURIComponent(`NeverSink's filter 2 - ${LEVEL_FILES[level]} (${style}) .filter`)}`;
  let r; try { r = await get(REPO + file, { headers: { 'User-Agent': 'poe2-overlay' }, signal: AbortSignal.timeout(30000) }); } catch { throw new Failure('OFFLINE'); }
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
