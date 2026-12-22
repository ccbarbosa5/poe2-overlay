// Draws the verdict. Used in game (overlay.html) and in the options preview (home.html).
const el = (t, p = {}, ...f) => { const e = Object.assign(document.createElement(t), p); e.append(...f.flat(9).filter(x => x != null && x !== false && x !== '')); return e; };
const ic = (n, c = '') => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); s.setAttribute('class', c); s.setAttribute('width', 18); s.setAttribute('height', 18); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + n); s.append(u); return s; };
const fill = (t, ...v) => v.reduce((s, x) => s.replace('{}', () => x), t);
const tone = v => v > 0 ? 'v' : v < 0 ? 'x' : 'z', locale = () => document.documentElement.lang;
const dec = (v, n = 1) => Math.abs(v).toLocaleString(locale(), { maximumFractionDigits: n });
const signed = v => (v > 0 ? '+' : v < 0 ? '−' : '') + dec(v), pct = (v, T) => v ? signed(v) + '%' : T.same;
// Original paintings, one per item type. Without the type, the slot's is used.
const ITEM_ART = { Sceptre: 'sceptre', Staff: 'staff', Quarterstaff: 'quarterstaff', Wand: 'wand', Bow: 'bow', Crossbow: 'crossbow', Spear: 'spear', Flail: 'flail', Dagger: 'dagger', 'One Hand Mace': 'mace', 'Two Hand Mace': 'maul', 'One Hand Axe': 'axe', 'Two Hand Axe': 'axe', 'One Hand Sword': 'sword', 'Two Hand Sword': 'sword', Claw: 'claw', Talisman: 'talisman', Shield: 'shield', Focus: 'focus', Quiver: 'quiver', Trap: 'trap' };
const SLOT_ART = { 'Weapon 1': 'sword', 'Weapon 2': 'shield', Helmet: 'helmet', 'Body Armour': 'body-armour', Gloves: 'gloves', Boots: 'boots', Amulet: 'amulet', Belt: 'belt' };
const picture = (slot, piece) => el('img', { className: 'fig', alt: '', draggable: false, src: `art/pieces/${ITEM_ART[piece] ?? SLOT_ART[slot.replace(/ (Swap|Set).*/, '')] ?? (/^Ring/.test(slot) ? 'ring' : 'jewel')}.webp` });
const names = r => { const [a, ...b] = String(r.name ?? '').split(', '); return [a, b.join(', ') || r.base]; };

const DOUBLES = ['life', 'resist', 'hits'];
// If the verdict is taller than the space, the whole thing shrinks
const fit = (v, max) => { v.style.zoom = 1; const h = v.offsetHeight; if (h > max) v.style.zoom = Math.max(.5, max / h); return v; };

function verdict(r, T, shown) {
  const has = k => shown.includes(k), det = r.details ?? {}, worth = r.survival != null && r.score != null && r.score >= 0;
  const [name, base] = names(r), groups = worth ? Object.keys(det).filter(has) : [];
  if (!r.name) return el('div', { className: 'pn ver wait ' + (r.color ?? 'neutral') }, el('div', { className: 'den' }, el('div', { className: 'tit', textContent: r.title }), r.sub && el('div', { className: 'sub', textContent: r.sub })));
  const side = (k, n) => { const v = r[k]; if (!has(k) || v == null) return null; const [a, b] = r.amounts[k].map(x => dec(x, x < 100 ? 1 : 0)); return el('div', {}, el('span', { className: 'm', textContent: n }), el('b', { className: tone(v), textContent: pct(v, T) }), has('amounts') && el('small', { textContent: a === b ? a : fill(T.from, a, b) })); };
  const val = (x, f) => (x < 0 ? '−' : '') + dec(x) + (f === 'p' ? '%' : '');
  const cols = worth ? [side('damage', T.damage), side('survival', T.survival)].filter(Boolean) : [];
  const others = worth && has('others') ? (r.others ?? []).filter(o => o.survival != null) : [];
  return el('div', { className: `pn ver ${r.color ?? 'neutral'}${groups.length > 3 ? ' dense' : ''}` }, el('div', { className: 'den' },
    el('div', { className: 'header' }, r.slot && el('div', { className: 'slot' }, picture(r.slot, r.piece)), el('div', {}, el('div', { className: 'name ' + (r.rarity ?? ''), textContent: name }), base && el('div', { className: 'name base ' + (r.rarity ?? ''), textContent: base }))),
    el('div', { className: 'divider' }, el('i')), el('div', { className: 'tit', textContent: r.title }), r.sub && el('div', { className: 'sub', textContent: r.sub }),
    cols.length > 0 && el('div', { className: 'cols' }, cols),
    groups.map(g => el('div', { className: 'det' + (DOUBLES.includes(g) && det[g].length > 1 ? ' double' : '') }, el('h3', { textContent: T.group[g] }), det[g].map(l => el('div', {}, el('span', { textContent: l.name }), el('span', { className: 'm', textContent: val(l.to, l.f) }), el('b', { className: tone(l.to - l.from), textContent: signed(l.to - l.from) }))))),
    others.length > 0 && el('div', { className: 'det' }, el('h3', { textContent: T.group.others }), others.map(o => el('div', {}, el('span', { textContent: o.where.replace(/^(o|a|os|as|um|uma|your) /, '').replace(/^./, c => c.toUpperCase()) }), el('span', {}, el('span', { className: 'm', textContent: T.damage + ' ' }), el('span', { className: tone(o.damage), textContent: pct(o.damage, T) })), el('b', {}, el('span', { className: tone(o.survival), textContent: pct(o.survival, T) }))))),
    has('guide') && r.guide && el('div', { className: 'note' }, ic('guideL'), el('span', { textContent: r.guide })),
    has('warnings') && (r.warnings ?? []).slice(0, 4).map(a => el('div', { className: 'note' }, ic('warning'), el('span', { textContent: a }))),
    r.hotkey && el('div', { className: 'eq' }, T.ui.equippedAsk.split('{}').flatMap((t, i) => i ? [el('span', { className: 'hotkey', textContent: r.hotkey }), t] : [t])),
    r.hint && el('div', { className: 'hint', textContent: T.hint })));
}
