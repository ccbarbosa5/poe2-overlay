// Guide build: where the user wants to get. Only used to point out when an item appears in it; never part of the math.
import { brotliDecompressSync } from 'node:zlib';
import { Failure, importBuild } from './import.mjs';

const SLOTS = { Helm: 'Helmet', BodyArmour: 'Body Armour', Gloves: 'Gloves', Boots: 'Boots', Amulet: 'Amulet', Ring: 'Ring', Belt: 'Belt', Weapon: 'Weapon', Offhand: 'Weapon' };
const baseSlot = s => s.replace(/ (Swap|Set \d)$/, '').replace(/ ?\d+$/, '');
const SETS = { 1: '', 2: ' Swap', 3: ' Set 3' }; // Weapon2 and Offhand2 in the file are the second weapon set
const entities = s => s.replace(/&(lt|gt|quot|apos|amp|#\d+);/g, (_, e) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[e] ?? String.fromCodePoint(+e.slice(1)));
const place = s => s.replace(/^(Weapon|Offhand|Ring)(\d?)$/, (_, n, d) => n === 'Ring' ? `Ring ${d || 1}` : (n === 'Offhand' ? 'Weapon 2' : 'Weapon 1') + (SETS[d || 1] ?? '')); // exact slot, to draw the inventory
const brief = (s, n = 200) => typeof s === 'string' ? s.replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n) : '';
// "+80(70-90) to maximum Life (implicit)" -> "# to maximum life"
const template = l => l.replace(/\([\d.,–-]+\)/g, '').replace(/\s*\((?:implicit|rune|enchant|crafted|fractured|desecrated|augmented)\)\s*$/i, '').replace(/[+-]?\d+(?:\.\d+)?/g, '#').trim().toLowerCase();
const label = l => l.replace(/\([\d.,–-]+\)/g, '').replace(/^[+-]?\d+(?:\.\d+)?%?\s*(?:to|of)?\s*/, '').trim();

// Skills and passive points. A guide may give each one a range of levels: "from 15 to 29, use this"
const LAST = 100, range = x => { const [a, b] = Array.isArray(x?.level_interval) ? x.level_interval : []; return { from: +a > 1 ? +a : 1, to: +b > 0 ? +b : LAST }; };
const gemId = s => String(s ?? '').split('/').pop().slice(0, 80), objects = l => (Array.isArray(l) ? l : []).map(x => typeof x === 'string' ? { id: x } : x).filter(x => x && typeof x === 'object' && x.id != null);
// Which monster each Spectre is: the .build format has no place for it, but poe-vault's link inside the file carries the whole build, compressed. Nothing is downloaded.
const SUMMONS = /Spectre|Beast|Companion/, setup = l => l.map(s => [s.id, ...s.supports.map(x => x.id).sort()].join()).join(';');
function withMonsters(skills, link) {
  const code = SUMMONS.test(skills.map(s => s.id).join()) && typeof link === 'string' && link.match(/^https:\/\/(?:www\.)?poe-vault\.com\/[^\s#]*[?&]hash=([^&#\s]+)/)?.[1]; if (!code) return skills;
  try {
    const { vs } = JSON.parse(brotliDecompressSync(Buffer.from(decodeURIComponent(code), 'base64'), { maxOutputLength: 4e6 })), want = setup(skills);
    for (const v of vs) { // the link has every variation of the build: only the one with exactly these skills counts
      const stages = v.s.map(s => s.slots.filter(l => Array.isArray(l) && l[0]).map(l => ({ id: gemId(l[0].id ?? l[0]), name: brief(l[0].name, 60), supports: l.slice(1).filter(Boolean).slice(0, 8).map(x => ({ id: gemId(x.id ?? x) })) })));
      for (const l of [stages.flat(), ...stages]) if (setup(l) === want) return skills.map((s, i) => SUMMONS.test(s.id) && l[i].name ? { ...s, monster: l[i].name } : s);
    }
  } catch {} // the guide works without it
  return skills;
}
function skillsOf(b) { return objects(b.skills).slice(0, 120).map(s => ({ id: gemId(s.id), ...range(s), supports: objects(s.support_skills).slice(0, 8).map(x => ({ id: gemId(x.id), ...range(x) })) })); }
function passivesOf(b) { return objects(b.passives).slice(0, 400).map((p, i) => ({ id: String(p.id).slice(0, 80), ...range(p), order: +(String(p.additional_text ?? '').match(/\bStep #(\d+)/i)?.[1] ?? 1000 + i) })); }
function fromBuild(t) {
  let b; try { b = JSON.parse(t); } catch { throw new Failure('INVALID_GUIDE'); }
  if (!Array.isArray(b?.passives) && !Array.isArray(b?.inventory_slots) && !Array.isArray(b?.skills)) throw new Failure('INVALID_GUIDE');
  const items = [];
  for (const s of Array.isArray(b.inventory_slots) ? b.inventory_slots : []) {
    const id = String(s?.inventory_id), slot = SLOTS[id.replace(/\d+$/, '')]; if (!slot) continue;
    const l = String(s.additional_text ?? '').replace(/<[^<>{}]+>\{/g, '').replace(/[{}]/g, '').split('\n').map(x => brief(x).replace(/^\d+\.\s+/, '')).filter(x => x && !/^-{3,}$/.test(x)); if (l[0]) l[0] = l[0].replace(/\s*\([^()]*\bBase\)$/i, ''); // Mobalytics: "Vaal Gloves (Int Base)"
    const where = /^(Weapon|Offhand|Ring)\d?$/.test(id) ? place(id) : slot;
    if (s.unique_name) items.push({ slot, place: where, name: brief(s.unique_name), unique: true, lines: [] });
    else if (l.length) items.push({ slot, place: where, name: l[0], base: l[0].split(', ')[1] ?? null, unique: false, lines: l.slice(1, 30) });
  }
  // poe-vault lists what it couldn't place in the description: "Weapon Set 1 Weapon 2: Prism Guardian"
  for (const [, set, hand, text] of String(b.description ?? '').matchAll(/^\s*Weapon Set ([123]) Weapon ([12]):\s*(.+)$/gm)) {
    const where = `Weapon ${hand}${SETS[set]}`, name = brief(text.replace(/<[^<>{}]+>\{|[{}]/g, '')); if (!name || items.some(i => i.place === where)) continue;
    items.push({ slot: 'Weapon', place: where, name, base: name.split(', ')[1] ?? null, unique: !name.includes(', '), listed: true, lines: [] });
  }
  return { name: brief(b.name, 80) || 'Build', items, skills: withMonsters(skillsOf(b), b.link), passives: passivesOf(b), link: typeof b.link === 'string' && b.link.length <= 2e4 ? b.link.trim() : null };
}
function fromXml(xml) {
  const at = (tag, k) => entities(tag.match(new RegExp(`\\b${k}="([^"]*)"`))?.[1] ?? ''), rawItems = new Map(), items = [];
  for (const [, tag, body] of xml.matchAll(/<Item\b([^>]*)>([\s\S]*?)<\/Item>/g)) rawItems.set(at(tag, 'id'), entities(body.replace(/<[^>]*>/g, '')).split('\n').map(x => x.trim()).filter(Boolean));
  const active = xml.match(/<Items\b[^>]*activeItemSet="(\d+)"/)?.[1], sets = [...xml.matchAll(/<ItemSet\b([^>]*)>([\s\S]*?)<\/ItemSet>/g)], set = sets.find(j => at(j[1], 'id') === active) ?? sets[0];
  for (const [tag] of (set?.[2] ?? '').matchAll(/<Slot\b[^>]*>/g)) {
    const name = at(tag, 'name'), l = rawItems.get(at(tag, 'itemId')), slot = baseSlot(name); if (!l || !Object.values(SLOTS).includes(slot)) continue;
    const r = l.findIndex(x => /^Rarity:/.test(x)), i = l.findIndex(x => /^Implicits:/.test(x));
    items.push({ slot, place: name, name: brief(l[r + 1]), base: /RARE|UNIQUE|RELIC/i.test(l[r] ?? '') && brief(l[r + 2]) || null, unique: /UNIQUE|RELIC/i.test(l[r] ?? ''), raw: r < 0 ? undefined : l.slice(r).join('\n').slice(0, 5000), lines: i < 0 ? [] : l.slice(i + 1).map(x => brief(x.replace(/\{[^}]*\}/g, ''))).filter(Boolean).slice(0, 30) });
  }
  const specs = [...xml.matchAll(/<Spec\b[^>]*>/g)], spec = specs[+(xml.match(/<Tree\b[^>]*activeSpec="(\d+)"/)?.[1] ?? 1) - 1] ?? specs[0], everyLevel = { from: 1, to: LAST };
  const passives = (spec ? at(spec[0], 'nodes') : '').split(',').filter(x => /^\d+$/.test(x)).slice(0, 400).map((id, i) => ({ id, ...everyLevel, order: 1000 + i })); // the file doesn't say in which order
  const skillSets = [...xml.matchAll(/<SkillSet\b([^>]*)>([\s\S]*?)<\/SkillSet>/g)], skillSet = skillSets.find(j => at(j[1], 'id') === xml.match(/<Skills\b[^>]*activeSkillSet="(\d+)"/)?.[1]) ?? skillSets[0], skills = [];
  for (const [, tag, body] of (skillSet?.[2] ?? xml.match(/<Skills\b[^>]*>([\s\S]*?)<\/Skills>/)?.[1] ?? '').matchAll(/<Skill\b([^>]*[^/>])>([\s\S]*?)<\/Skill>/g)) {
    const gems = [...body.matchAll(/<Gem\b[^>]*>/g)].map(([g]) => ({ id: gemId(at(g, 'gemId')), monster: brief(at(g, 'nameSpec')?.match(/^(?:Spectre|Companion): (?!\{)(.+)/)?.[1], 60), off: at(g, 'enabled') === 'false' })).filter(g => g.id && !g.off), isSupport = g => /^SupportGem/.test(g.id), main = gems.filter(g => !isSupport(g));
    if (at(tag, 'enabled') !== 'false' && !(at(tag, 'source') && !gems.some(isSupport))) for (const g of main) skills.push({ id: g.id, ...(g.monster && { monster: g.monster }), ...everyLevel, supports: gems.filter(isSupport).slice(0, 8).map(x => ({ id: x.id, ...everyLevel })) });
  }
  const b = xml.match(/<Build\b[^>]*>/)?.[0] ?? '', asc = at(b, 'ascendClassName');
  return { name: asc && asc !== 'None' ? asc : at(b, 'className') || 'Build', items, skills: skills.slice(0, 120), passives };
}
export async function readGuide(text, search) { const t = text.trim(); return t.startsWith('{') ? fromBuild(t) : fromXml(await importBuild(t, search)); }

export function guideTip(guide, item, T) {
  if (!guide?.items?.length) return null;
  if (/UNIQUE|RELIC/.test(item.rarity)) return guide.items.some(i => i.unique && item.name.split(',')[0] === i.name.split(',')[0]) ? T.guideHasItem : null;
  if (item.jewel) return null;
  const target = guide.items.filter(i => i.slot === baseSlot(item.slot)), want = new Set(target.flatMap(i => i.lines.map(template)));
  const common = [...new Set(item.text.split('\n').filter(l => /\d/.test(l) && !/\(implicit\)/.test(l) && want.has(template(l))).map(l => label(l.trim())))];
  if (common.length) return T.guideStats(common.slice(0, 3).join(', ') + (common.length > 3 ? ` +${common.length - 3}` : ''));
  const exact = target.filter(i => !/^Weapon/.test(item.slot) || i.place === item.slot), u = exact.length === 1 && exact[0].unique ? exact[0].name : null;
  return u ? T.guideOther(u) : null;
}
