// Saved files can be damaged or come from another version: what doesn't fit goes back to the default, so the app always opens.
import { validShortcut } from './shortcut.mjs'; import { STYLES, COLORS } from './filter.mjs';
const text = max => v => typeof v === 'string' && v.length <= max, orNull = f => v => v === null || f(v), object = v => !!v && typeof v === 'object' && !Array.isArray(v);
const FITS = {
  setupDone: v => typeof v === 'boolean', noticed: v => typeof v === 'boolean', enabled: v => typeof v === 'boolean', hints: Number.isInteger, seconds: v => [5, 10, 15, 20, 30, 60, 0].includes(v), scenario: v => ['boss', 'maps'].includes(v),
  filterStyle: v => Object.hasOwn(STYLES, v), filterUnique: v => Object.hasOwn(COLORS, v), filterBase: v => Object.hasOwn(COLORS, v), filterLevel: orNull(v => Number.isInteger(v) && v >= 0 && v <= 6), filterMade: orNull(v => object(v) && typeof v.name === 'string'), mainSkill: orNull(text(300)), spectre: orNull(text(200)), name: text(100), nameFrom: orNull(text(20)), page: orNull(text(500)), lastCode: orNull(text(80)), when: orNull(Number.isFinite),
  source: orNull(v => object(v) && typeof v.type === 'string' && (v.type !== 'file' || typeof v.file === 'string')), shortcut: orNull(validShortcut), equipShortcut: validShortcut, closeShortcut: orNull(validShortcut), pos: orNull(v => object(v) && Object.values(v).every(Number.isFinite)),
};
export const cleanSettings = (saved, defaults) => ({ ...defaults, ...Object.fromEntries(Object.entries(object(saved) ? saved : {}).filter(([k, v]) => FITS[k]?.(v) ?? true)) });
export const cleanRecent = l => Array.isArray(l) ? l.filter(r => object(r) && typeof r.name === 'string' && typeof r.title === 'string').slice(0, 4) : [];
