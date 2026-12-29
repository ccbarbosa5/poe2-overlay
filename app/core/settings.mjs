// Saved files can be damaged or come from another version: what doesn't fit goes back to the default, so the app always opens.
import { validShortcut } from './shortcut.mjs'; import { STYLES, COLORS, validPick } from './filter.mjs';
const text = max => v => typeof v === 'string' && v.length <= max, orNull = f => v => v === null || f(v), object = v => !!v && typeof v === 'object' && !Array.isArray(v);
const FITS = {
  chatModel: v => v === null || (typeof v === 'string' && /^[\w.:-]{1,80}$/.test(v)),
  marketEqual: v => typeof v === 'boolean', marketLanguage: orNull(v => ['en', 'pt'].includes(v)), searchPos: orNull(v => object(v) && Object.values(v).every(Number.isFinite)),
  setupDone: v => typeof v === 'boolean', noticed: v => typeof v === 'boolean', enabled: v => typeof v === 'boolean', hints: Number.isInteger, seconds: v => [5, 10, 15, 20, 30, 60, 0].includes(v), scenario: v => ['boss', 'maps'].includes(v),
  filterPicks: v => object(v) && Object.values(v).every(validPick), filterStyle: v => Object.hasOwn(STYLES, v), filterUnique: v => Object.hasOwn(COLORS, v), filterBase: v => Object.hasOwn(COLORS, v), filterLevel: orNull(v => Number.isInteger(v) && v >= 0 && v <= 6), filterMade: orNull(v => object(v) && typeof v.name === 'string'), mainSkill: orNull(text(300)), spectres: v => Array.isArray(v) && v.length <= 20 && v.every(x => object(x) && ['was', 'id'].every(k => x[k] === undefined || text(200)(x[k])) && (x.count === undefined || Number.isInteger(x.count) && x.count >= 1 && x.count <= 20)), planned: v => Array.isArray(v) && v.length <= 5 && v.every(x => object(x) && text(200)(x.id) && x.id && (x.count === undefined || Number.isInteger(x.count) && x.count >= 1 && x.count <= 20)), name: text(100), nameFrom: orNull(text(20)), page: orNull(text(500)), lastCode: orNull(text(80)), when: orNull(Number.isFinite),
  source: orNull(v => object(v) && typeof v.type === 'string' && (v.type !== 'file' || typeof v.file === 'string')), shortcut: orNull(validShortcut), equipShortcut: validShortcut, closeShortcut: orNull(validShortcut), pos: orNull(v => object(v) && Object.values(v).every(Number.isFinite)),
};
export const cleanSettings = (saved, defaults) => {
  const { spectre, ...s } = object(saved) ? saved : {}; if (text(200)(spectre) && spectre && !s.spectres) s.spectres = [{ id: spectre }]; // up to 0.16.0 there was one monster for every gem
  return { ...defaults, ...Object.fromEntries(Object.entries(s).filter(([k, v]) => FITS[k]?.(v) ?? true)) };
};
export const cleanRecent = l => Array.isArray(l) ? l.filter(r => object(r) && typeof r.name === 'string' && typeof r.title === 'string').slice(0, 4) : [];
