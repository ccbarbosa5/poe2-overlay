// Nome do personagem: o jogo anota "Nome (Classe) is now level N" no proprio registro (logs/Client.txt).
// So essas linhas sao usadas; conversas e o resto do arquivo sao ignorados e nada e guardado alem do nome.
import fs from 'node:fs'; import path from 'node:path'; import { execFile } from 'node:child_process';

const FIM = 80e6; // arquivos antigos passam de 1 GB: basta o final
const LINHA = /\] : (\S{1,40}) \(([^()]{2,40})\) [^\d\r\n]*(\d{1,3})\D{0,12}$/;
const ler = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const steam = () => new Promise(r => execFile('reg', ['query', 'HKCU\\Software\\Valve\\Steam', '/v', 'SteamPath'], { windowsHide: true, timeout: 4000 }, (e, t) => r(e ? null : t.match(/REG_SZ\s+(.+?)\s*$/m)?.[1] ?? null)));

export async function registros() {
  const pf = process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)', raiz = await steam() ?? path.join(pf, 'Steam'), pastas = [raiz, ...[...ler(path.join(raiz, 'steamapps', 'libraryfolders.vdf')).matchAll(/"path"\s+"([^"]+)"/g)].map(m => m[1].replaceAll('\\\\', '\\'))].map(p => path.join(p, 'steamapps', 'common', 'Path of Exile 2'));
  for (const p of [pf, process.env.ProgramFiles ?? 'C:\\Program Files']) pastas.push(path.join(p, 'Grinding Gear Games', 'Path of Exile 2'));
  const epic = path.join(process.env.ProgramData ?? 'C:\\ProgramData', 'Epic', 'EpicGamesLauncher', 'Data', 'Manifests');
  try { for (const f of fs.readdirSync(epic)) if (f.endsWith('.item')) { const m = JSON.parse(ler(path.join(epic, f)) || '{}'); if (/^Path of Exile 2/.test(m.DisplayName)) pastas.push(m.InstallLocation); } } catch {}
  return [...new Set(pastas.map(p => path.normalize(path.join(p, 'logs', 'Client.txt')).toLowerCase()))].filter(f => fs.existsSync(f));
}

// Quem chegou ao nivel da build com a mesma classe. Colega de grupo aparece pouco; o personagem da pessoa, em todo nivel.
export function escolher(linhas, { classe, ascendencia, nivel }) {
  const l = new Map();
  linhas.forEach((t, i) => { const m = t.match(LINHA); if (!m) return; const p = l.get(m[1]) ?? { nome: m[1], vezes: 0, quando: -1 }; p.vezes++; if (+m[3] === nivel && [classe, ascendencia].includes(m[2])) p.quando = i; l.set(m[1], p); });
  const bons = [...l.values()].filter(p => p.quando >= 0 && p.vezes > 1), mais = Math.max(...bons.map(p => p.vezes));
  return bons.filter(p => p.vezes >= mais / 2).sort((a, b) => b.quando - a.quando)[0]?.nome ?? null;
}
export async function linhasDe(arquivo) {
  const inicio = Math.max(0, fs.statSync(arquivo).size - FIM), s = fs.createReadStream(arquivo, { start: inicio, highWaterMark: 1 << 20, encoding: 'utf8' }), r = []; let resto = '';
  for await (const p of s) { const t = (resto + p).split('\n'); resto = t.pop(); for (const x of t) if (x.length < 220 && x.includes('] : ') && LINHA.test(x)) r.push(x); }
  return r;
}
export async function nomeNoJogo(build, arquivos) {
  for (const f of arquivos ?? await registros()) try { const n = escolher(await linhasDe(f), build); if (n) return n; } catch {}
  return null;
}
