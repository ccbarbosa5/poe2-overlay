// Character name: the game writes "Name (Class) is now level N" to its own log (logs/Client.txt).
// Only those lines are used; chat and the rest of the file are ignored, and nothing but the name is kept.
import fs from 'node:fs'; import path from 'node:path'; import { execFile } from 'node:child_process';

const TAIL = 80e6; // old files can exceed 1 GB: the tail is enough
const LINE = /\] : (\S{1,40}) \(([^()]{2,40})\) [^\d\r\n]*(\d{1,3})\D{0,12}$/;
const read = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const steam = () => new Promise(r => execFile('reg', ['query', 'HKCU\\Software\\Valve\\Steam', '/v', 'SteamPath'], { windowsHide: true, timeout: 4000 }, (e, t) => r(e ? null : t.match(/REG_SZ\s+(.+?)\s*$/m)?.[1] ?? null)));

export async function logFiles() {
  const pf = process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)', root = await steam() ?? path.join(pf, 'Steam'), folders = [root, ...[...read(path.join(root, 'steamapps', 'libraryfolders.vdf')).matchAll(/"path"\s+"([^"]+)"/g)].map(m => m[1].replaceAll('\\\\', '\\'))].map(p => path.join(p, 'steamapps', 'common', 'Path of Exile 2'));
  for (const p of [pf, process.env.ProgramFiles ?? 'C:\\Program Files']) folders.push(path.join(p, 'Grinding Gear Games', 'Path of Exile 2'));
  const epic = path.join(process.env.ProgramData ?? 'C:\\ProgramData', 'Epic', 'EpicGamesLauncher', 'Data', 'Manifests');
  try { for (const f of fs.readdirSync(epic)) if (f.endsWith('.item')) { const m = JSON.parse(read(path.join(epic, f)) || '{}'); if (/^Path of Exile 2/.test(m.DisplayName)) folders.push(m.InstallLocation); } } catch {}
  return [...new Set(folders.map(p => path.normalize(path.join(p, 'logs', 'Client.txt')).toLowerCase()))].filter(f => fs.existsSync(f));
}

// Class names as the game writes them in Portuguese
const PT = { Ranger: 'Patrulheira', Deadeye: 'Atiradora', Pathfinder: 'Desbravadora', Huntress: 'Caçadora', Amazon: 'Amazona', 'Spirit Walker': 'Andarilha Espiritual', Ritualist: 'Ritualista', Warrior: 'Guerreiro', Titan: 'Titã', Warbringer: 'Arauto da Guerra', 'Smith of Kitava': 'Ferreiro de Kitava', Duelist: 'Duelista', 'Master at Arms': 'Mestre de Armas', Knight: 'Cavaleiro', Mercenary: 'Mercenário', Tactician: 'Estrategista', Witchhunter: 'Caçador de Bruxas', 'Gemling Legionnaire': 'Legionário Gemante', Druid: 'Druida', Oracle: 'Oráculo', Shaman: 'Xamã', Witch: 'Bruxa', Infernalist: 'Infernalista', 'Blood Mage': 'Maga Sangrenta', Lich: 'Necromante', 'Abyssal Lich': 'Lich Abissal', Sorceress: 'Feiticeira', Stormweaver: 'Tempesta', Chronomancer: 'Cronomante', 'Disciple of Varashta': 'Discípula de Varashta', Shadow: 'Sombra', Assassin: 'Assassino', Infiltrator: 'Infiltrador', Monk: 'Monge', 'Martial Artist': 'Artista Marcial', Invoker: 'Invocador', 'Acolyte of Chayula': 'Acólito de Chayula' };
// Who reached the build's level with the same class. A party member shows up rarely; the user's own character, on every level.
export function choose(lines, { className, ascendancy, level }) {
  const l = new Map(), classes = [className, ascendancy, PT[className], PT[ascendancy]].filter(Boolean);
  lines.forEach((t, i) => { const m = t.match(LINE); if (!m) return; const p = l.get(m[1]) ?? { name: m[1], times: 0, when: -1 }; p.times++; if (+m[3] === level && classes.includes(m[2])) p.when = i; l.set(m[1], p); });
  const matches = [...l.values()].filter(p => p.when >= 0 && p.times > 1), most = Math.max(...matches.map(p => p.times));
  return matches.filter(p => p.times >= most / 2).sort((a, b) => b.when - a.when)[0]?.name ?? null;
}
export async function linesFrom(file) {
  const begin = Math.max(0, fs.statSync(file).size - TAIL), s = fs.createReadStream(file, { start: begin, highWaterMark: 1 << 20, encoding: 'utf8' }), r = []; let rest = '';
  for await (const p of s) { const t = (rest + p).split('\n'); rest = t.pop(); for (const x of t) if (x.length < 220 && x.includes('] : ') && LINE.test(x)) r.push(x); }
  return r;
}
export async function nameInGame(build, files) {
  for (const f of files ?? await logFiles()) try { const n = choose(await linesFrom(f), build); if (n) return n; } catch {}
  return null;
}
