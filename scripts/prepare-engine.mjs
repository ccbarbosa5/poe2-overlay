// Builds resources/pob: only what PoB2's math needs (MIT code and data; no images, fonts or login).
import fs from 'node:fs';
import path from 'node:path';
const origin = process.env.POB2 || path.join(process.env.APPDATA, 'Path of Building Community (PoE2)');
const dest = path.resolve(import.meta.dirname, '..', 'resources', 'pob');
if (!fs.existsSync(path.join(origin, 'Launch.lua'))) throw new Error('PoB2 not found in ' + origin + '. Set the POB2 variable.');
fs.rmSync(dest, { recursive: true, force: true });
const versions = fs.readdirSync(path.join(origin, 'TreeData')).filter(v => /^\d+_\d+$/.test(v)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
const current = versions.at(-1), DLLS = ['lua51.dll', 'lua-utf8.dll', 'msvcr100.dll', 'vcruntime140.dll', 'vcruntime140_1.dll', 'msvcp140.dll'];
let n = 0, bytes = 0;
for (const e of fs.readdirSync(origin, { recursive: true, withFileTypes: true })) {
  if (!e.isFile()) continue;
  const abs = path.join(e.parentPath, e.name), rel = path.relative(origin, abs).replaceAll('\\', '/');
  const want = DLLS.includes(rel) || ['LICENSE.md', 'manifest.xml', 'help.txt', 'changelog.txt'].includes(rel)
    || /^[^/]+\.lua$/.test(rel) || /^(Classes|Modules|Data|lua)\/.*\.(lua|txt|json)$/.test(rel) || new RegExp(`^TreeData/(${current}|legion)/.*\\.(lua|json)$`).test(rel)
    || /^TreeData\/\d+_\d+\/tree\.lua$/.test(rel); // old trees: builds from earlier game versions still open
  if (!want) continue;
  fs.mkdirSync(path.dirname(path.join(dest, rel)), { recursive: true }); fs.copyFileSync(abs, path.join(dest, rel)); n++; bytes += fs.statSync(abs).size;
}
console.log(`engine: ${n} files, ${(bytes / 1e6).toFixed(0)} MB, tree ${current}`);
