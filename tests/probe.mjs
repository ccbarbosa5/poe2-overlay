import fs from 'node:fs'; import path from 'node:path'; import { Engine } from '../app/core/engine.mjs';
const R = path.resolve(import.meta.dirname, '..'), m = new Engine({ pob: path.join(R, 'resources/pob'), folder: path.join(R, 'app/engine') });
const [fileArg, spectreName] = process.argv.slice(2); let t = Date.now(); const T = n => { console.log(n, Date.now() - t, 'ms'); t = Date.now(); };
const b = await m.request('load', { xml: fs.readFileSync(fileArg, 'utf8'), spectre: spectreName }); T('load'); console.log(JSON.stringify({ ...b, stats: { ehp: b.stats.TotalEHP } }));
for (const s of ['Weapon 1', 'Ring 1', 'Helmet']) { const { text } = await m.request('text', { slot: s }); if (!text) continue; t = Date.now(); const r = await m.request('item', { text }); T(s); console.log(r.name, r.requiredLevel, r.notCalculated, r.results.map(d => [d.slot, d.current, d.error, d.dps, d.stats?.TotalEHP])); }
const c = await m.request('verify'); console.log('reverted', JSON.stringify(c.before) === JSON.stringify(c.now)); m.close();
