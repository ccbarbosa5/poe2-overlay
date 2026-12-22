import fs from 'node:fs'; import path from 'node:path';
// Up to 0.4.0 the app stored its files with Portuguese names and keys. This reads them once and writes the English ones; the old files are kept.
const KEYS = {
  idioma: 'language', mostra: 'shown', preparado: 'setupDone', dicas: 'hints', ligado: 'enabled', segundos: 'seconds', cenario: 'scenario', principal: 'mainSkill', espectro: 'spectre', fonte: 'source', quando: 'when', avisou: 'noticed', nome: 'name', nomeDe: 'nameFrom', pagina: 'page', atalho: 'shortcut', atalhoEq: 'equipShortcut', pos: 'pos',
  tipo: 'type', arquivo: 'file', itens: 'items', slot: 'slot', lugar: 'place', base: 'base', unico: 'unique', linhas: 'lines', peca: 'piece', bruto: 'raw',
};
const SHOWN = { dano: 'damage', defesa: 'survival', avisos: 'warnings', guia: 'guide', valores: 'amounts', vida: 'life', resist: 'resist', defesas: 'defences', golpes: 'hits', ofensa: 'offence', recupera: 'recovery', atributos: 'attributes', outros: 'others' };
const VALUES = { cenario: { chefe: 'boss', mapa: 'maps' }, principal: { lacaios: 'minions' }, nomeDe: { jogo: 'game', pessoa: 'user' }, tipo: { codigo: 'code', arquivo: 'file' } };
export const OLD_HIDDEN = '--oculto';

const keys = o => o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).filter(([k]) => Object.hasOwn(KEYS, k)).map(([k, v]) => [KEYS[k], VALUES[k]?.[v] ?? v])) : o;
const settings = o => { const r = keys(o); if (Array.isArray(r.shown)) r.shown = r.shown.map(x => SHOWN[x]).filter(Boolean); if (r.source) r.source = keys(r.source); return r; };
const guide = o => { const r = keys(o); r.items = (r.items ?? []).map(keys); return r; };

export function migrate(folder) {
  const from = n => path.join(folder, n), pending = (a, b) => fs.existsSync(from(a)) && !fs.existsSync(from(b));
  const convert = (a, b, f) => { if (!pending(a, b)) return; try { const t = f(fs.readFileSync(from(a), 'utf8')); fs.writeFileSync(from(b + '.tmp'), t); fs.renameSync(from(b + '.tmp'), from(b)); } catch {} };
  convert('ajustes.json', 'settings.json', t => JSON.stringify(settings(JSON.parse(t)), null, 1));
  convert('personagem.xml', 'character.xml', t => t);
  convert('guia.json', 'guide.json', t => JSON.stringify(guide(JSON.parse(t))));
  convert('recentes.json', 'recent.json', () => '[]'); // verdicts are measured again
}
