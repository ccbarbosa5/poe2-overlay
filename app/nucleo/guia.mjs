// Build guia: aonde a pessoa quer chegar. Serve so para avisar quando um item aparece nela; nunca entra na conta.
import { Falha, importar } from './importar.mjs';

const ENCAIXES = { Helm: 'Helmet', BodyArmour: 'Body Armour', Gloves: 'Gloves', Boots: 'Boots', Amulet: 'Amulet', Ring: 'Ring', Belt: 'Belt', Weapon: 'Weapon', Offhand: 'Weapon' };
const encaixe = s => s.replace(/ ?\d+$/, '').replace(/ Swap$/, '').replace(/ ?\d+$/, '');
const entidades = s => s.replace(/&(lt|gt|quot|apos|amp|#\d+);/g, (_, e) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[e] ?? String.fromCodePoint(+e.slice(1)));
const lugar = s => s.replace(/^(Weapon|Offhand|Ring)(\d?)$/, (_, n, d) => n === 'Offhand' ? 'Weapon 2' : n === 'Weapon' ? 'Weapon 1' : `Ring ${d || 1}`); // encaixe exato, para desenhar o inventario
const curto = (s, n = 200) => typeof s === 'string' ? s.replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n) : '';
// "+80(70-90) to maximum Life (implicit)" -> "# to maximum life"
const modelo = l => l.replace(/\([\d.,–-]+\)/g, '').replace(/\s*\((?:implicit|rune|enchant|crafted|fractured|desecrated|augmented)\)\s*$/i, '').replace(/[+-]?\d+(?:\.\d+)?/g, '#').trim().toLowerCase();
const rotulo = l => l.replace(/\([\d.,–-]+\)/g, '').replace(/^[+-]?\d+(?:\.\d+)?%?\s*(?:to|of)?\s*/, '').trim();

function deBuild(t) {
  let b; try { b = JSON.parse(t); } catch { throw new Falha('GUIA_INVALIDO'); }
  if (!Array.isArray(b?.passives) && !Array.isArray(b?.inventory_slots) && !Array.isArray(b?.skills)) throw new Falha('GUIA_INVALIDO');
  const itens = [];
  for (const s of Array.isArray(b.inventory_slots) ? b.inventory_slots : []) {
    const id = String(s?.inventory_id), slot = ENCAIXES[id.replace(/\d+$/, '')]; if (!slot || /^(Weapon|Offhand)[^1]/.test(id)) continue; // 2 e 3 sao os conjuntos de troca
    const l = String(s.additional_text ?? '').replace(/<[^<>{}]+>\{/g, '').replace(/[{}]/g, '').split('\n').map(x => curto(x)).filter(Boolean);
    const onde = /^(Weapon|Offhand|Ring)\d?$/.test(id) ? lugar(id) : slot;
    if (s.unique_name) itens.push({ slot, lugar: onde, nome: curto(s.unique_name), unico: true, linhas: [] });
    else if (l.length) itens.push({ slot, lugar: onde, nome: l[0], base: l[0].split(', ')[1] ?? null, unico: false, linhas: l.slice(1, 30) });
  }
  return { nome: curto(b.name, 80) || 'Build', itens };
}
function deXml(xml) {
  const at = (tag, k) => entidades(tag.match(new RegExp(`\\b${k}="([^"]*)"`))?.[1] ?? ''), crus = new Map(), itens = [];
  for (const [, tag, corpo] of xml.matchAll(/<Item\b([^>]*)>([\s\S]*?)<\/Item>/g)) crus.set(at(tag, 'id'), entidades(corpo.replace(/<[^>]*>/g, '')).split('\n').map(x => x.trim()).filter(Boolean));
  const ativo = xml.match(/<Items\b[^>]*activeItemSet="(\d+)"/)?.[1], jogos = [...xml.matchAll(/<ItemSet\b([^>]*)>([\s\S]*?)<\/ItemSet>/g)], jogo = jogos.find(j => at(j[1], 'id') === ativo) ?? jogos[0];
  for (const [tag] of (jogo?.[2] ?? '').matchAll(/<Slot\b[^>]*>/g)) {
    const nome = at(tag, 'name'), l = crus.get(at(tag, 'itemId')), slot = encaixe(nome); if (!l || /Swap/.test(nome) || !Object.values(ENCAIXES).includes(slot)) continue;
    const r = l.findIndex(x => /^Rarity:/.test(x)), i = l.findIndex(x => /^Implicits:/.test(x));
    itens.push({ slot, lugar: nome, nome: curto(l[r + 1]), base: curto(l[r + 2]) || null, unico: /UNIQUE|RELIC/.test(l[r] ?? ''), bruto: r < 0 ? undefined : l.slice(r).join('\n').slice(0, 5000), linhas: i < 0 ? [] : l.slice(i + 1).map(x => curto(x.replace(/\{[^}]*\}/g, ''))).filter(Boolean).slice(0, 30) });
  }
  const b = xml.match(/<Build\b[^>]*>/)?.[0] ?? '', asc = at(b, 'ascendClassName');
  return { nome: asc && asc !== 'None' ? asc : at(b, 'className') || 'Build', itens };
}
export async function lerGuia(texto, buscar) { const t = texto.trim(); return t.startsWith('{') ? deBuild(t) : deXml(await importar(t, buscar)); }

export function noGuia(guia, item, T) {
  if (!guia?.itens?.length) return null;
  if (/UNIQUE|RELIC/.test(item.raridade)) return guia.itens.some(i => i.unico && item.nome.split(',')[0] === i.nome.split(',')[0]) ? T.guiaItem : null;
  if (item.joia) return null;
  const alvo = guia.itens.filter(i => i.slot === encaixe(item.slot)), quer = new Set(alvo.flatMap(i => i.linhas.map(modelo)));
  const comuns = [...new Set(item.texto.split('\n').filter(l => /\d/.test(l) && !/\(implicit\)/.test(l) && quer.has(modelo(l))).map(l => rotulo(l.trim())))];
  if (comuns.length) return T.guiaStatus(comuns.slice(0, 3).join(', ') + (comuns.length > 3 ? ` +${comuns.length - 3}` : ''));
  const u = alvo.length === 1 && alvo[0].unico ? alvo[0].nome : null;
  return u ? T.guiaOutro(u) : null;
}
