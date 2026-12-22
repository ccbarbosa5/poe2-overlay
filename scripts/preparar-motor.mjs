// Monta recursos/pob: so o que o calculo do PoB2 precisa (codigo e dados MIT; sem imagens, fontes ou login).
import fs from 'node:fs';
import path from 'node:path';
const origem = process.env.POB2 || path.join(process.env.APPDATA, 'Path of Building Community (PoE2)');
const destino = path.resolve(import.meta.dirname, '..', 'recursos', 'pob');
if (!fs.existsSync(path.join(origem, 'Launch.lua'))) throw new Error('PoB2 não encontrado em ' + origem + '. Defina a variável POB2.');
fs.rmSync(destino, { recursive: true, force: true });
const versoes = fs.readdirSync(path.join(origem, 'TreeData')).filter(v => /^\d+_\d+$/.test(v)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
const atual = versoes.at(-1), DLLS = ['lua51.dll', 'lua-utf8.dll', 'msvcr100.dll', 'vcruntime140.dll', 'vcruntime140_1.dll', 'msvcp140.dll'];
let n = 0, bytes = 0;
for (const e of fs.readdirSync(origem, { recursive: true, withFileTypes: true })) {
  if (!e.isFile()) continue;
  const abs = path.join(e.parentPath, e.name), rel = path.relative(origem, abs).replaceAll('\\', '/');
  const quer = DLLS.includes(rel) || ['LICENSE.md', 'manifest.xml', 'help.txt', 'changelog.txt'].includes(rel)
    || /^[^/]+\.lua$/.test(rel) || /^(Classes|Modules|Data|lua)\/.*\.(lua|txt|json)$/.test(rel) || new RegExp(`^TreeData/(${atual}|legion)/.*\\.(lua|json)$`).test(rel)
    || /^TreeData\/\d+_\d+\/tree\.lua$/.test(rel); // árvores antigas: builds de versões anteriores do jogo ainda abrem
  if (!quer) continue;
  fs.mkdirSync(path.dirname(path.join(destino, rel)), { recursive: true }); fs.copyFileSync(abs, path.join(destino, rel)); n++; bytes += fs.statSync(abs).size;
}
console.log(`motor: ${n} arquivos, ${(bytes / 1e6).toFixed(0)} MB, árvore ${atual}`);
