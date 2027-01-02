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

const val = (x, f) => (x < 0 ? '−' : '') + dec(x) + (f === 'p' ? '%' : '');
// The item fits in two or three places: one column for each, with every number
function pair(r, sides, T, has) {
  const today = sides.length < 3, row = (c, name, now, cells) => el('div', { className: 'both-row ' + c }, el('div', { className: 'both-name' }, el('span', {}, name), today && now != null && el('span', { className: 'm', textContent: now })), cells.map((x, i) => el('div', { className: sides[i].best ? 'both-best' : '' }, x)));
  const main = (k, name) => has(k) && sides.some(s => s[k] != null) && row('both-main', k === 'damage' && r.skill ? [name, el('small', { textContent: r.skill })] : name, has('amounts') && sides[0].amounts[k] ? dec(sides[0].amounts[k][0], 0) : null, sides.map(s => [el('b', { className: tone(s[k]), textContent: s[k] == null ? '–' : pct(s[k], T) }), has('amounts') && s.amounts[k] && el('small', { textContent: dec(s.amounts[k][1], 0) })]));
  const groups = Object.keys(T.group).filter(g => has(g) && sides.some(s => s.details?.[g]));
  const list = g => { const seen = new Map(); for (const s of sides) for (const l of s.details[g] ?? []) seen.set(l.name, l); return Object.values(T.stat).filter((n, i, a) => seen.has(n) && a.indexOf(n) === i).map(n => seen.get(n)); };
  return el('div', { className: 'both' + (today ? '' : ' three'), style: `--n:${sides.length}` },
    row('both-head', '', has('amounts') || groups.length ? T.today : null, sides.map(s => [el('strong', { textContent: s.label }), el('small', { textContent: s.current ? s.current.split(', ')[0] : T.emptySlot })])),
    main('damage', T.damage), main('survival', T.survival),
    has('damage') && has('amounts') && sides[0].parts && [el('h3', { textContent: T.ui.eachSkill }), sides[0].parts.map((p, i) => row('', p.name, dec(p.from, 0), sides.map(s => el('b', { className: tone(s.parts[i].change), textContent: pct(s.parts[i].change, T) }))))],
    groups.map(g => [el('h3', { textContent: T.group[g] }), list(g).map(l => row('', l.name, val(l.from, l.f), sides.map(s => { const x = s.details[g]?.find(y => y.name === l.name), d = x ? x.to - x.from : 0; return el('b', { className: tone(d), textContent: g === 'offence' && s.otherSkill ? '–' : d ? signed(d) : T.same }); })))]));
}

// What to search in the game's Market. Used in the app and over the game; copy(which) puts one name on the clipboard
function searchCard(c, u, copy) {
  const copier = (n, label) => { const b = el('button', { className: 'cp', ariaLabel: `${u.copy}: ${label}`, onclick: () => { copy(n); for (const x of b.closest('.srch').querySelectorAll('.cp.done')) { x.classList.remove('done'); x.textContent = u.copy; } b.classList.add('done'); b.textContent = u.copied; } }, u.copy); b.dataset.copy = n; return b; };
  const row = (x, n) => el('div', { className: 'sl' }, el('span', {}, x.name, x.english && el('small', { textContent: u.onlyEnglish }), x.average && el('small', { textContent: u.averageOf })), el('b', {}, el('small', { textContent: x.limit === 'max' ? u.max : u.min }), x.value == null ? '–' : x.value.toLocaleString(locale())), copier(n, x.name));
  const list = c.lines.map((x, n) => ({ ...x, n })), first = list.filter(x => x.first), rest = list.filter(x => !x.first && !x.none), none = list.filter(x => !x.first && x.none), group = (t, l) => l.length > 0 && el('div', {}, el('h3', { textContent: t }), l.map(x => row(x, x.n)));
  return el('div', { className: 'srch' },
    c.unique ? el('div', { className: 'sl' }, el('span', { className: 'UNIQUE', textContent: c.name }), copier('name', c.name)) : c.base && el('div', { className: 'sl' }, el('span', {}, c.base, el('small', { textContent: c.equal ? u.baseSame : u.baseAny })), copier('base', c.base)),
    c.unique ? el('p', { className: 'm', textContent: u.uniqueName }) : !c.lines.length ? el('p', { className: 'm', textContent: u.noStats }) : [group(c.equal ? u.allStats : u.searchFirst, first), group(u.searchExtra, rest), group(u.searchNone, none)],
    el('p', { className: 'm', style: 'margin-top:10px;line-height:1.3', textContent: u.marketCheck }));
}

// The first n warnings, but never without the ones about the measurement itself
const cut = (l, keep, n) => { const own = l.filter(x => keep.includes(x)); return [...l.filter(x => !keep.includes(x)).slice(0, Math.max(0, n - own.length)), ...own]; };
function verdict(r, T, shown) {
  const has = k => shown.includes(k), det = r.details ?? {}, worth = r.survival != null && r.score != null && r.score >= 0;
  const [name, base] = names(r), groups = worth ? Object.keys(r.sides ? Object.assign({}, ...r.sides.map(s => s.details)) : det).filter(has) : [];
  if (!r.name) return el('div', { className: 'pn ver wait ' + (r.color ?? 'neutral') }, el('div', { className: 'den' }, el('div', { className: 'tit', textContent: r.title }), r.sub && el('div', { className: 'sub', textContent: r.sub })));
  const side = (k, n) => { const v = r[k]; if (!has(k) || v == null) return null; const [a, b] = (r.amounts[k] ?? []).map(x => dec(x, x < 100 ? 1 : 0)); return el('div', {}, el('span', { className: 'm', textContent: n }), el('b', { className: tone(v), textContent: pct(v, T) }), k === 'damage' && r.skill && el('small', { textContent: r.skill }), has('amounts') && a != null && el('small', { textContent: a === b ? a : fill(T.from, a, b) })); };
  const cols = worth ? [side('damage', T.damage), side('survival', T.survival)].filter(Boolean) : [];
  const parts = worth && has('damage') && has('amounts') && r.parts;
  const sides = worth && r.sides?.length > 1 ? r.sides : null;
  return el('div', { className: `pn ver ${r.color ?? 'neutral'}${groups.length + !!parts > 3 ? ' dense' : ''}` }, el('div', { className: 'den' },
    el('div', { className: 'header' }, r.slot && el('div', { className: 'slot' }, picture(r.slot, r.piece)), el('div', {}, el('div', { className: 'name ' + (r.rarity ?? ''), textContent: name }), base && el('div', { className: 'name base ' + (r.rarity ?? ''), textContent: base })), r.closeKey && el('div', { className: 'closes' }, el('span', { className: 'hotkey', textContent: r.closeKey }), T.ui.closes)),
    el('div', { className: 'divider' }, el('i')), el('div', { className: 'tit', textContent: r.title }), r.sub && el('div', { className: 'sub', textContent: r.sub }), (r.reasons ?? []).map(a => el('div', { className: 'sub reason', textContent: a })),
    sides ? pair(r, sides, T, has) : [cols.length > 0 && el('div', { className: 'cols' }, cols),
    parts && el('div', { className: 'det' }, el('h3', { textContent: T.ui.eachSkill }), parts.map(p => el('div', {}, el('span', { textContent: p.name }), el('span', { className: 'm', textContent: dec(p.to, 0) }), el('b', { className: tone(p.change), textContent: pct(p.change, T) })))),
    groups.map(g => el('div', { className: 'det' + (DOUBLES.includes(g) && det[g].length > 1 ? ' double' : '') }, el('h3', { textContent: T.group[g] }), det[g].map(l => el('div', {}, el('span', { textContent: l.name }), el('span', { className: 'm', textContent: val(l.to, l.f) }), el('b', { className: tone(l.to - l.from), textContent: signed(l.to - l.from) })))))],
    worth && (r.why?.length ? r.why : r.whyWait ? [T.whyWait] : []).map(a => el('div', { className: 'note' }, ic('eye'), el('span', { className: r.why?.length ? '' : 'm', textContent: a }))),
    has('warnings') && (r.gains ?? []).slice(0, 3).map(a => el('div', { className: 'note' }, ic('ok'), el('span', { textContent: a }))),
    has('guide') && r.guide && el('div', { className: 'note' }, ic('guideL'), el('span', { textContent: r.guide })),
    has('warnings') && cut((r.warnings ?? []).filter(a => !r.reasons?.includes(a)), r.about ?? [], sides ? 6 : 4).map(a => el('div', { className: 'note' }, ic('warning'), el('span', { textContent: a }))),
    r.hotkey && el('div', { className: 'eq' }, (sides ? T.ui.equippedAsk.replace('?', () => ` (${sides.find(s => s.slot === r.slot)?.label})?`) : T.ui.equippedAsk).split('{}').flatMap((t, i) => i ? [el('span', { className: 'hotkey', textContent: r.hotkey }), t] : [t])),
    r.hint && el('div', { className: 'hint', textContent: T.hint })));
}
