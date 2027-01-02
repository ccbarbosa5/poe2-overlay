import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
// Diary of what the app did, for problem reports. It stays on this PC: only the user can copy it out, and names, accounts and folders are removed first.
const LIMIT = 200000;
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function clean(text, names = []) {
  let s = String(text);
  for (const h of [os.homedir(), os.homedir().replaceAll('\\', '/'), os.homedir().replaceAll('\\', '\\\\')]) s = s.replace(new RegExp(escape(h), 'gi'), '~');
  s = s.replace(/([a-z]:[\\/]+users[\\/]+)[^\\/\s"']+/gi, '$1<user>').replace(/https?:\/\/([^\/\s"']+)[^\s"']*/g, 'https://$1/...').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '<email>').replace(/[A-Za-z0-9+/_-]{120,}={0,2}/g, '<code>');
  for (const n of [os.userInfo().username, ...names]) if (n && n.length > 2) s = s.replace(new RegExp(`(?<![\\p{L}\\p{N}_])${escape(n)}(?![\\p{L}\\p{N}_])`, 'giu'), '<name>');
  return s;
}
export function createLog(file, names = () => []) {
  let lines = []; try { lines = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).slice(-300); } catch {}
  let size = lines.join('\n').length;
  const save = f => { try { f(); } catch {} }; // a full disk must not stop the app
  return {
    add(what, info = '') {
      const text = info instanceof Error ? info.stack ?? info.message : typeof info === 'string' ? info : JSON.stringify(info);
      const line = `${new Date().toISOString().slice(0, 19)} ${what} ${clean(text, names()).replace(/\s*\n\s*/g, ' | ').slice(0, 700)}`.trim();
      lines.push(line); size += line.length + 1;
      if (lines.length > 600 || size > LIMIT) { lines = lines.slice(-100); size = lines.join('\n').length; save(() => fs.writeFileSync(file, lines.join('\n') + '\n')); } else save(() => fs.appendFileSync(file, line + '\n'));
    },
    tail: (n = 60) => lines.slice(-n), clear() { lines = []; size = 0; save(() => fs.rmSync(file, { force: true })); },
  };
}

const num = v => Number.isFinite(v) ? Math.round(v * 10) / 10 : v ?? '?', yes = v => v == null ? 'not checked' : v ? 'ok' : 'FAILED';
// Text the user pastes to whoever helps them. Always in English, so anyone on the project can read it.
export function buildReport({ version, system, checks, cfg, build, worn = [], recent = [], guide, events = [] }, names = []) {
  const b = build, s = b?.stats ?? {}, l = [`PoE2 Overlay ${version}`, system, '', 'CHECKS', ...Object.entries(checks).map(([k, v]) => `  ${k}: ${yes(v)}`), '',
    'CHARACTER', b ? `  ${b.className} / ${b.ascendancy}, level ${b.level}, skill ${b.mainSkill}, ${b.compared ? `average of ${b.compared} skills` : `damage ${num(b.dps)}`}, survival ${num(s.TotalEHP)}` : '  none'];
  if (b) l.push(`  life ${num(s.Life)}, shield ${num(s.EnergyShield)}, resist ${['Fire', 'Cold', 'Lightning', 'Chaos'].map(k => num(s[k + 'Resist'])).join('/')}, spectre ${b.spectre ? b.spectre.name ?? 'not chosen' : 'none'}`);
  l.push(`  source ${cfg.source?.type ?? 'none'}, against ${cfg.scenario}, language ${cfg.language}, shows ${cfg.shown.join(' ')}, shortcut ${cfg.shortcut ?? 'Ctrl+C'} / ${cfg.equipShortcut}, guide ${guide ? guide.items.length + ' items' : 'none'}`);
  for (const [i, r] of recent.slice(0, 2).entries()) l.push('', i ? 'ITEM BEFORE IT' : 'LAST ITEM', `  verdict: ${r.title} (${r.slot}), damage ${num(r.damage)}%, survival ${num(r.survival)}%, replaces ${r.current ?? 'nothing'}`, ...(r.warnings ?? []).map(w => '  warning: ' + w), ...(r.leftOut ?? []).map(w => '  left out: ' + w), ...String(r.text ?? '').split('\n').map(x => '  > ' + x));
  if (worn.length) l.push('', 'WORN', ...worn.map(w => `  ${w.slot}: ${[w.name, w.base].filter(Boolean).join(', ')} | ${w.lines.join(' | ')}`));
  l.push('', 'WHAT HAPPENED', ...events.map(e => '  ' + e));
  return '```\n' + clean(l.join('\n'), names).replaceAll('```', "'''") + '\n```';
}
