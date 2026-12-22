// Transforma o que a pessoa colou (link ou codigo) no XML da build. So fala com o site do proprio link.
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';

const SITES = [
  [/^https:\/\/(?:www\.)?poe2?\.ninja\/(?:poe2\/)?pob\/([\w-]+)/, 'https://poe.ninja/poe2/pob/raw/'],
  [/^https:\/\/pobb\.in\/(?:pob\/)?([\w-]+)/, 'https://pobb.in/pob/'],
  [/^https:\/\/maxroll\.gg\/poe2\/pob\/([\w-]+)/, 'https://maxroll.gg/poe2/api/pob/'],
  [/^https:\/\/pob\.codes\/b\/([\w-]+)/, 'https://api.pob.codes/', '/raw'],
  [/^https:\/\/poe2db\.tw\/(?:\w+\/)?pob\/([\w-]+)/, 'https://poe2db.tw/pob/', '/raw'],
  [/^https:\/\/pastebin\.com\/(?:raw\/)?(\w+)/, 'https://pastebin.com/raw/'],
];
export const linkBruto = t => { for (const [re, antes, depois = ''] of SITES) { const m = t.match(re); if (m) return antes + m[1] + depois; } return null; };
// Pagina do personagem no poe.ninja: o app so guarda o endereco para abrir no navegador. O codigo continua sendo copiado pela pessoa.
export function paginaNinja(t) {
  const m = t.trim().match(/^https:\/\/(?:www\.)?(poe\.ninja\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?poe2\/(?:profile|builds)\/[\w.~%\/-]*?character\/(?:[^\/?#\s]+\/)?([^\/?#\s]+))\/?(?:[?#]\S*)?$/);
  try { return m && { url: 'https://' + m[1], nome: decodeURIComponent(m[2]).slice(0, 40) }; } catch { return null; }
}
export class Falha extends Error { constructor(codigo) { super(codigo); this.codigo = codigo; } }

export function validar(xml) {
  if (/<PathOfBuilding>/.test(xml)) throw new Falha('POE1');
  if (!/<PathOfBuilding2>/.test(xml) || !/<Build /.test(xml)) throw new Falha('CODIGO_INVALIDO');
  return xml;
}
export function decodificar(codigo) {
  const b = Buffer.from(codigo.replace(/\s+/g, '').replaceAll('-', '+').replaceAll('_', '/'), 'base64');
  let xml; try { xml = zlib.inflateSync(b, { maxOutputLength: 50e6 }).toString('utf8'); } catch { throw new Falha('CODIGO_INVALIDO'); }
  return validar(xml);
}
export async function importar(texto, buscar = fetch) {
  const t = texto.trim();
  if (!t) throw new Falha('VAZIO');
  if (/^</.test(t)) return validar(t);
  if (!/^https?:/i.test(t)) return decodificar(t);
  const url = linkBruto(t.replace(/^http:/i, 'https:'));
  if (!url) throw new Falha('LINK_DESCONHECIDO');
  let r; try { r = await buscar(url, { headers: { 'User-Agent': 'poe2-overlay' }, signal: AbortSignal.timeout(20000) }); } catch { throw new Falha('SEM_INTERNET'); }
  if (!r.ok) throw new Falha(r.status === 404 ? 'LINK_NAO_EXISTE' : 'SITE_RECUSOU');
  return decodificar(await r.text());
}
// Builds salvas pelo PoB2 neste PC. Nao abre o arquivo de configuracoes do PoB2, que guarda o login.
export function buildsDoPob(documentos) {
  const raiz = path.join(documentos, 'Path of Building (PoE2)', 'Builds');
  let l; try { l = fs.readdirSync(raiz, { recursive: true, withFileTypes: true }); } catch { return []; }
  return l.filter(e => e.isFile() && /\.xml$/i.test(e.name)).map(e => { const arquivo = path.join(e.parentPath, e.name); return { nome: path.relative(raiz, arquivo).slice(0, -4), arquivo, quando: fs.statSync(arquivo).mtimeMs }; }).sort((a, b) => b.quando - a.quando);
}
