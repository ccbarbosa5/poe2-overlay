// Runs every test, hidden and out of the way: low priority and three things at a time. Usage: npm run check. With names (node tests/all.mjs heavy switch) only those run: heavy, example, switch, unit.
// tests/private/heavy.json, if there is one, adds a heavy character: { "XML": "...", "GUIDE": "..." }. FULL=1 runs everything with it too, PICTURES=1 keeps a picture of each screen.
import { spawn } from 'node:child_process'; import { createRequire } from 'node:module'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); // what starts from here takes the same priority
const ROOT = path.join(import.meta.dirname, '..'), OUT = path.join(ROOT, 'tests', 'private'), electron = createRequire(import.meta.url)('electron'), start = Date.now(); fs.mkdirSync(path.join(OUT, 'real'), { recursive: true });
const seconds = t => `${((Date.now() - t) / 1000).toFixed(0)} s`, unit = fs.readdirSync(path.join(ROOT, 'tests')).filter(f => f.endsWith('.test.mjs')).map(f => 'tests/' + f), heavyFile = path.join(OUT, 'heavy.json'), heavy = fs.existsSync(heavyFile) ? JSON.parse(fs.readFileSync(heavyFile, 'utf8')) : null;
let failed = 0;
const only = process.argv.slice(2), run = (name, cmd, args, good, extra = {}) => new Promise(done => {
  if (only.length && !only.includes(name)) return done(console.log('skipped', name));
  const t = Date.now(), env = { ...process.env, ...extra }; delete env.ELECTRON_RUN_AS_NODE; const p = spawn(cmd, args, { cwd: ROOT, env, windowsHide: true }), late = setTimeout(() => p.kill(), 540000); let out = '';
  for (const s of [p.stdout, p.stderr]) s.on('data', d => { out += d; }); p.on('error', e => { out += e; });
  p.on('close', () => { clearTimeout(late); fs.writeFileSync(path.join(OUT, name + '.txt'), out); const ok = good.test(out); if (!ok) failed++; console.log(ok ? 'ok    ' : 'FAILED', name, seconds(t), ok ? out.match(/^. pass \d+$/m)?.[0].slice(2) ?? '' : '\n' + (out.match(/^(✖|FAILED|UNCAUGHT|Error)[^]{0,900}/m)?.[0] ?? out.slice(-900))); done(); });
});
const APP = /^APP OK$/m;
await Promise.all([
  heavy && run('heavy', electron, ['tests/app.mjs'], APP, { SHOTS: 'real', ...heavy }),
  run('example', electron, ['tests/app.mjs'], APP),
  run('switch', electron, ['tests/switch.mjs'], /^SWITCH OK$/m).then(() => run('unit', process.execPath, ['--test', '--test-concurrency=2', ...unit], /^. fail 0$/m)),
]);
console.log(failed ? `${failed} FAILED` : 'ALL OK', seconds(start)); process.exitCode = failed ? 1 : 0;
