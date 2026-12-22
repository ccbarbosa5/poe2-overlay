import fs from 'node:fs'; import path from 'node:path'; import { Motor } from '../app/nucleo/motor.mjs';
const R = path.resolve(import.meta.dirname, '..'), m = new Motor({ pob: path.join(R, 'recursos/pob'), pasta: path.join(R, 'app/motor') });
const [arq, esp] = process.argv.slice(2); let t = Date.now(); const T = n => { console.log(n, Date.now() - t, 'ms'); t = Date.now(); };
const b = await m.pedir('carregar', { xml: fs.readFileSync(arq, 'utf8'), espectro: esp }); T('carregar'); console.log(JSON.stringify({ ...b, stats: { ehp: b.stats.TotalEHP } }));
for (const s of ['Weapon 1', 'Ring 1', 'Helmet']) { const { texto } = await m.pedir('texto', { slot: s }); if (!texto) continue; t = Date.now(); const r = await m.pedir('item', { texto }); T(s); console.log(r.nome, r.nivelPede, r.naoCalculados, r.resultados.map(d => [d.slot, d.atual, d.erro, d.dps, d.stats?.TotalEHP])); }
const c = await m.pedir('conferir'); console.log('reverteu', JSON.stringify(c.antes) === JSON.stringify(c.agora)); m.fechar();
