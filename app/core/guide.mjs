// Guide build: where the user wants to get. Only used to point out when an item appears in it; never part of the math.
import { Failure, importBuild } from './import.mjs';

const SLOTS = { Helm: 'Helmet', BodyArmour: 'Body Armour', Gloves: 'Gloves', Boots: 'Boots', Amulet: 'Amulet', Ring: 'Ring', Belt: 'Belt', Weapon: 'Weapon', Offhand: 'Weapon' };
const baseSlot = s => s.replace(/ ?\d+$/, '').replace(/ Swap$/, '').replace(/ ?\d+$/, '');
const entities = s => s.replace(/&(lt|gt|quot|apos|amp|#\d+);/g, (_, e) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[e] ?? String.fromCodePoint(+e.slice(1)));
const place = s => s.replace(/^(Weapon|Offhand|Ring)(\d?)$/, (_, n, d) => n === 'Offhand' ? 'Weapon 2' : n === 'Weapon' ? 'Weapon 1' : `Ring ${d || 1}`); // exact slot, to draw the inventory
const brief = (s, n = 200) => typeof s === 'string' ? s.replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n) : '';
// "+80(70-90) to maximum Life (implicit)" -> "# to maximum life"
const template = l => l.replace(/\([\d.,–-]+\)/g, '').replace(/\s*\((?:implicit|rune|enchant|crafted|fractured|desecrated|augmented)\)\s*$/i, '').replace(/[+-]?\d+(?:\.\d+)?/g, '#').trim().toLowerCase();
const label = l => l.replace(/\([\d.,–-]+\)/g, '').replace(/^[+-]?\d+(?:\.\d+)?%?\s*(?:to|of)?\s*/, '').trim();

function fromBuild(t) {
  let b; try { b = JSON.parse(t); } catch { throw new Failure('INVALID_GUIDE'); }
  if (!Array.isArray(b?.passives) && !Array.isArray(b?.inventory_slots) && !Array.isArray(b?.skills)) throw new Failure('INVALID_GUIDE');
  const items = [];
  for (const s of Array.isArray(b.inventory_slots) ? b.inventory_slots : []) {
    const id = String(s?.inventory_id), slot = SLOTS[id.replace(/\d+$/, '')]; if (!slot || /^(Weapon|Offhand)[^1]/.test(id)) continue; // 2 and 3 are the swap sets
    const l = String(s.additional_text ?? '').replace(/<[^<>{}]+>\{/g, '').replace(/[{}]/g, '').split('\n').map(x => brief(x)).filter(Boolean);
    const where = /^(Weapon|Offhand|Ring)\d?$/.test(id) ? place(id) : slot;
    if (s.unique_name) items.push({ slot, place: where, name: brief(s.unique_name), unique: true, lines: [] });
    else if (l.length) items.push({ slot, place: where, name: l[0], base: l[0].split(', ')[1] ?? null, unique: false, lines: l.slice(1, 30) });
  }
  return { name: brief(b.name, 80) || 'Build', items };
}
function fromXml(xml) {
  const at = (tag, k) => entities(tag.match(new RegExp(`\\b${k}="([^"]*)"`))?.[1] ?? ''), rawItems = new Map(), items = [];
  for (const [, tag, body] of xml.matchAll(/<Item\b([^>]*)>([\s\S]*?)<\/Item>/g)) rawItems.set(at(tag, 'id'), entities(body.replace(/<[^>]*>/g, '')).split('\n').map(x => x.trim()).filter(Boolean));
  const active = xml.match(/<Items\b[^>]*activeItemSet="(\d+)"/)?.[1], sets = [...xml.matchAll(/<ItemSet\b([^>]*)>([\s\S]*?)<\/ItemSet>/g)], set = sets.find(j => at(j[1], 'id') === active) ?? sets[0];
  for (const [tag] of (set?.[2] ?? '').matchAll(/<Slot\b[^>]*>/g)) {
    const name = at(tag, 'name'), l = rawItems.get(at(tag, 'itemId')), slot = baseSlot(name); if (!l || /Swap/.test(name) || !Object.values(SLOTS).includes(slot)) continue;
    const r = l.findIndex(x => /^Rarity:/.test(x)), i = l.findIndex(x => /^Implicits:/.test(x));
    items.push({ slot, place: name, name: brief(l[r + 1]), base: brief(l[r + 2]) || null, unique: /UNIQUE|RELIC/.test(l[r] ?? ''), raw: r < 0 ? undefined : l.slice(r).join('\n').slice(0, 5000), lines: i < 0 ? [] : l.slice(i + 1).map(x => brief(x.replace(/\{[^}]*\}/g, ''))).filter(Boolean).slice(0, 30) });
  }
  const b = xml.match(/<Build\b[^>]*>/)?.[0] ?? '', asc = at(b, 'ascendClassName');
  return { name: asc && asc !== 'None' ? asc : at(b, 'className') || 'Build', items };
}
export async function readGuide(text, search) { const t = text.trim(); return t.startsWith('{') ? fromBuild(t) : fromXml(await importBuild(t, search)); }

export function guideTip(guide, item, T) {
  if (!guide?.items?.length) return null;
  if (/UNIQUE|RELIC/.test(item.rarity)) return guide.items.some(i => i.unique && item.name.split(',')[0] === i.name.split(',')[0]) ? T.guideHasItem : null;
  if (item.jewel) return null;
  const target = guide.items.filter(i => i.slot === baseSlot(item.slot)), want = new Set(target.flatMap(i => i.lines.map(template)));
  const common = [...new Set(item.text.split('\n').filter(l => /\d/.test(l) && !/\(implicit\)/.test(l) && want.has(template(l))).map(l => label(l.trim())))];
  if (common.length) return T.guideStats(common.slice(0, 3).join(', ') + (common.length > 3 ? ` +${common.length - 3}` : ''));
  const u = target.length === 1 && target[0].unique ? target[0].name : null;
  return u ? T.guideOther(u) : null;
}
