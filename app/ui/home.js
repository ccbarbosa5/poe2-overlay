const $ = id => document.getElementById(id), P = window.app.request, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let E, u, T, tab = 'Home', step = 1, source = 'ninja', pasted = '', pastedGuide = '', builds = [], spectres = null, spectreAt = 0, updating = false, guideMode = null, weaponSet = 1, asking = false, before = '', tried = null, waited = null, reported = false, showSettings = false, query = null, recording = null, keyError = false, pickedPiece = null, guideView = 'items', compView = 'stats', plan = null, planFor = null, planGuide = null, stage = null, searching = null, searchFor = null, found = null, searchN = 0, typedName = null;
const num = v => Math.round(v).toLocaleString(locale());
const bt = (t, f, c = '', o = {}) => el('button', { className: 'bt ' + c, onclick: f, ...o }, t);
const dropdown = (n, o, value, change) => { const s = el('select', { ariaLabel: n, onchange: () => change(s.value) }, o.map(([v, t]) => el('option', { value: v, textContent: t }))); s.value = value; return s; };
const toggle = (n, v, f) => { const b = el('button', { className: 'tg', ariaLabel: n, onclick: () => f(!v) }); b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', v); return b; };
const row = (n, c, sub) => el('div', { className: 'li' }, el('div', {}, el('b', { textContent: n }), sub && el('small', { textContent: sub, role: 'status' })), c);
const an = (e, i = 0) => { e.classList.add('an'); e.style.setProperty('--i', i); return e; };
const A = (k, v) => P('setOption', k, v), languagePicker = () => dropdown(u.language, [['en', 'English'], ['pt', 'Português']], E.cfg.language, v => A('language', v));
const hotkey = () => E.cfg.shortcut ?? 'Ctrl+C', classOf = b => b.ascendancy && b.ascendancy !== 'None' ? b.ascendancy : b.className;
const portrait = b => { const f = n => `art/classes/${n.toLowerCase().replaceAll(' ', '-')}.webp`, i = el('img', { alt: '', draggable: false, src: f(classOf(b)) }); i.onerror = () => { i.onerror = () => i.parentNode?.remove(); i.src = f(b.className); }; return el('div', { className: 'ret' }, i); };
const go = a => { tab = a; typedName = null; forgetUnmeasured(); query = pickedPiece = recording = searching = null; keyError = false; updating = asking = false; guideMode = null; if (E.error || E.guideError) P('clearErrors'); if (C?.error) P('chatClear'); if (a === 'Info') P('preview'); if (a === 'Compare' && compView === 'guide') P('compare'); render(); };
const forgetUnmeasured = () => { if (found && !found.failed && !found.unique && !found.measured && found.lines?.length) searchFor = null; }; // a list without its order is measured again next time
const link = (t, f, id) => el('button', { id, onclick: f, style: 'background:none;border:0;padding:0;color:#c3a469;text-decoration:underline', textContent: t });
const error = t => t && el('div', { className: 'er', role: 'alert', textContent: t });
const option = (i, t, s, sel, f) => { const b = el('button', { className: 'es' + (sel ? ' sel' : ''), onclick: f }, el('div', { className: 'slot' }, ic(i)), el('div', {}, el('h2', { textContent: t }), el('p', { textContent: s }))); b.setAttribute('aria-pressed', !!sel); return b; };
const ps = (n, ...f) => el('div', { className: 'ps' }, el('b', { textContent: n }), el('div', {}, f));
const panel = (title, ...f) => an(el('div', { className: 'pn panel' }, el('div', { className: 'den' }, title && [el('h2', { className: 'g', title, textContent: title }), el('div', { className: 'divider' }, el('i'))], f)), 1);
const column = (t, s, ...f) => el('div', { className: 'abs', style: 'left:52px;top:82px;width:410px' }, el('h1', { className: 'k', textContent: t }), el('p', { style: 'margin:12px 0 20px;font-size:18px;color:#d2c7b1', textContent: s }), f);
// paste field with the button beside it
function pasteField(id, value, store, label, f) {
  const b = bt(label, () => f(value()), 'pr', { style: 'height:50px', disabled: !value().trim() });
  const t = el('textarea', { id, ariaLabel: u.pasteHere, placeholder: u.hint, spellcheck: false, value: value(), oninput: () => { store(t.value); b.disabled = !t.value.trim(); }, onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); b.click(); } } });
  return el('div', { style: 'display:flex;gap:10px;margin-top:10px' }, t, b);
}

// ---------------------------------------------------------------- connect the character
// Update: goes straight to where the character came from, with its page already open
async function startUpdate() {
  updating = true; source = E.cfg.source?.type === 'file' ? 'pob' : 'ninja';
  if (source === 'pob') builds = await P('builds') ?? []; else if (E.cfg.page) P('page');
  render();
}
function connect() {
  const pick = f => async () => { source = f; if (f === 'pob') builds = await P('builds') ?? []; render(); };
  const field = () => pasteField('code', () => pasted, v => { pasted = v; }, u.connect, v => P('connect', v));
  const waitingRow = () => el('div', { className: 'av waits', role: 'status' }, el('span', { className: 'dot' }), el('span', { textContent: u.waitingCode })), byHand = () => el('div', {}, el('p', { className: 'm', style: 'font-size:16px;line-height:1.3', textContent: E.cfg.page ? u.byHand : u.byHand + ' ' + u.ninjaHint }), field());
  const body = {
    ninja: () => { const openPiece = (t, r, f) => el('div', { style: 'display:flex;align-items:center;gap:18px' }, el('span', { style: 'flex:1', textContent: t }), bt([r, ic('quit')], f, 'pq')), step = (target, t) => el('div', {}, el('div', { className: 'cx' }, target), t), copied = step(el('span', { className: 'v3' }, el('code', { textContent: 'eNrtPdtz...' }), el('span', { className: 'target' }, ic('copy'))), u.ninjaC), arrow = () => el('i', { textContent: '›' });
      if (updating && E.cfg.page) return panel(u.ninjaT, ps(1, openPiece(u.page1, u.openPage, () => P('page'))), ps(2, u.ninja2b, el('div', { className: 'trio', style: 'grid-template-columns:240px' }, copied)), waitingRow(), byHand());
      return panel(u.ninjaT, ps(1, openPiece(u.ninja1, u.open, () => P('ninja')), el('p', { className: 'm', style: 'margin-top:8px;font-size:16px;line-height:1.3', textContent: u.ninjaNote })),
        ps(2, updating ? u.ninja2u : u.ninja2, el('div', { className: 'trio', ariaHidden: 'true' }, step(el('span', { className: 'target v1', textContent: 'POE 2 Characters' }), u.ninjaP), arrow(), step(el('span', { className: 'target v2', textContent: u.ninjaS }), u.ninjaN), arrow(), copied)), waitingRow(), byHand()); },
    pob: () => panel(u.pobT, ps(1, u.pob1), ps(2, u.pob2), ps(3, u.pob3, el('div', { style: 'margin-top:10px' }, builds.length ? el('div', { className: 'list' }, builds.map(b => el('button', { textContent: b.name, onclick: () => P('file', b.file) }))) : el('p', { className: 'm', textContent: u.pobNone }), el('div', { style: 'margin-top:12px' }, bt([ic('folder'), u.file], () => P('choose'), 'pq'))))),
    code: () => panel(u.codeT, el('p', { textContent: u.code1 }), el('p', { textContent: u.code2 }), field()),
  };
  return [column(updating ? u.updateTitle : u.connectTitle, updating ? u.updateSub : u.connectSub, error(E.error), E.saved && el('div', { style: 'margin-bottom:12px' }, bt(u.tryAgain, () => P('retry'), 'pr pq', { id: 'retry' })), E.savedPage && el('div', { className: 'av', role: 'status', textContent: fill(u.pageOk, E.savedPage) }), an(option('ninja', 'poe.ninja', u.ninjaSub, source === 'ninja', pick('ninja')), 0), an(option('pob', 'Path of Building 2', u.pobSub, source === 'pob', pick('pob')), 1), an(option('code', u.code, u.codeSub, source === 'code', pick('code')), 2), el('p', { className: 'm', style: 'font-size:15px;line-height:1.35;margin-top:14px', textContent: u.nameNote })), body[source]()];
}
// ---------------------------------------------------------------- guide build
const PLACES = { 'Weapon 1': [0, 0, 144, 270], 'Weapon 2': [458, 0, 144, 270], Helmet: [231, 0, 140, 116], 'Body Armour': [231, 126, 140, 196], Belt: [231, 332, 140, 72], Amulet: [381, 54, 67, 62], 'Ring 1': [154, 126, 67, 67], 'Ring 2': [381, 126, 67, 67], 'Ring 3': [154, 49, 67, 67], Gloves: [81, 280, 140, 124], Boots: [381, 280, 140, 124] };
// Weapon sets: buttons only when there is more than one
const setOf = s => / Swap$/.test(s) ? 2 : +(String(s).match(/ Set (\d)$/)?.[1] ?? 1), handOf = s => String(s).replace(/ (Swap|Set \d)$/, '');
const setSlot = (k, s) => /^Weapon/.test(k) && s > 1 ? `${k}${s === 2 ? ' Swap' : ' Set 3'}` : k;
function setButtons(slots) {
  const sets = [...new Set([1, ...slots.map(setOf)])].sort(); if (!sets.includes(weaponSet)) weaponSet = 1;
  return sets.length > 1 && el('div', { className: 'sets', role: 'group', ariaLabel: u.weaponSets }, sets.map(s => { const b = bt(fill(u.weaponSet, s), () => { weaponSet = s; render(); }, 'pq' + (s === weaponSet ? ' on' : ''), { id: 'set' + s }); b.setAttribute('aria-pressed', s === weaponSet); return b; }));
}
function inventory(all) {
  const buttons = setButtons(all.map(i => i.place ?? i.slot)), items = all.filter(i => !/^Weapon/.test(i.slot) || setOf(i.place) === weaponSet).map(i => ({ ...i, place: i.place && handOf(i.place) }));
  const placed = {}, leftover = []; // each item in its place; a ring or weapon without an exact place goes to the next free one
  for (const i of items) { const k = [i.place, i.slot, ...[1, 2, 3].map(n => `${i.slot} ${n}`)].find(k => PLACES[k] && !placed[k] && (k !== 'Ring 3' || i.place === k || placed['Ring 2'])); k ? placed[k] = i : leftover.push(i); }
  const place = ([x, y, w, h]) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px`, hideTip = () => $('hint')?.remove();
  const shown = (i, b) => { hideTip(); const [n, base] = names(i), q = b.getBoundingClientRect(), d = el('div', { className: 'pn', id: 'hint' }, el('div', { className: 'den' }, el('div', { className: 'name ' + (i.unique ? 'UNIQUE' : 'RARE'), textContent: n }), base && el('div', { className: 'name base ' + (i.unique ? 'UNIQUE' : 'RARE'), style: 'font-size:16px', textContent: base }), i.lines.length > 0 && el('div', { className: 'divider', style: 'margin:7px 0' }, el('i')), i.lines.map(l => el('p', { textContent: l })))); $('m').append(d); fit(d, 640); const z = d.getBoundingClientRect(), k = +d.style.zoom || 1; d.style.left = Math.max(12, q.left - z.width - 10) / k + 'px'; d.style.top = Math.min(Math.max(66, q.top), 744 - z.height) / k + 'px'; };
  const cell = ([k, p]) => { const i = placed[k]; if (!i) return k === 'Ring 3' ? null : el('div', { className: 'of', style: place(p) }, p[2] > 100 && el('span', { textContent: u.notInGuide })); const [n] = names(i), r = i.unique ? 'UNIQUE' : 'RARE', b = el('button', { className: 'r' + r, style: place(p), ariaLabel: `${n}, ${i.lines.join(', ')}`, onfocus: () => shown(i, b), onblur: hideTip, onclick: () => { hideTip(); searching = i.n; render(); } }, picture(k, i.piece), p[2] > 100 && el('b', { className: r, textContent: n })); b.onmouseenter = () => shown(i, b); b.onmouseleave = hideTip; b.dataset.place = k; return b; };
  return [buttons || el('p', { className: 'm', style: 'text-align:center;margin:-6px 0 -4px', textContent: u.guideHover }), el('div', { className: 'inv' }, Object.entries(PLACES).map(cell)), leftover.length > 0 && el('p', { className: 'm', textContent: leftover.map(i => names(i)[0]).join(', ') })];
}
const closeForm = ok => { if (ok) { guideMode = null; pastedGuide = ''; render(); } }, replaces = () => guideMode === 'replace';
function guideForm() { return panel(replaces() ? u.guideReplace : u.guideT, error(E.guideError), ps(1, replaces() ? u.guide1 : u.guide1Many, el('div', { style: 'margin-top:12px' }, bt([ic('folder'), u.file], () => P('guideFile', replaces()).then(closeForm), 'pr'))), ps(2, u.guide2, pasteField('codeG', () => pastedGuide, v => { pastedGuide = v; }, u.addLabel, v => P('guide', v, replaces()).then(closeForm)))); }
function guideItems() {
  if (guideView === 'skills') return panel(null, guideViews(), ...skillsView());
  if (guideView === 'runes') return panel(null, guideViews(), ...runesView());
  if (guideView === 'tree') return panel(null, guideViews(), ...treeView());
  if (guideView === 'filter') return panel(null, guideViews(), ...filterView());
  if (searching != null && E.guide.items[searching]) return panel(null, ...searchView());
  const g = E.guide; return panel(null, guideViews(), g.items.length ? inventory(g.items.map((i, n) => ({ ...i, n }))) : el('p', { textContent: u.guideEmpty }));
}
// What to search in the game's Market for an item like the guide's
function loadSearch() {
  const k = [searching, E.guide?.id, E.turn, E.cfg.marketEqual, E.marketLanguage].join(); if (searchFor === k) return; const same = found?.at === searching && searchFor?.split(',').slice(0, 3).join() === k.split(',').slice(0, 3).join(); searchFor = k; if (!same) found = null; // easier or equal: the list on screen stays until the new one arrives
  const n = ++searchN; P('search', searching).catch(() => ({ failed: true })).then(r => { if (searchFor !== k || n !== searchN) return; found = r ?? { failed: true }; if (searching != null) render(); });
}
function searchView() {
  loadSearch(); const c = found, pinned = E.pinned === searching, back = bt(u.back, () => { searching = null; forgetUnmeasured(); render(); }, 'pq', { id: 'backS' }), head = t => el('div', { style: 'display:flex;align-items:center;gap:14px' }, back, el('h2', { className: 't2', style: 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap', textContent: t }));
  if (!c) return [head(u.marketT), el('p', { className: 'm', role: 'status', style: 'text-align:center;margin-top:120px', textContent: u.marketWait })];
  if (c.failed) return [head(u.marketT), el('div', { style: 'text-align:center;margin-top:120px' }, el('p', { style: 'margin-bottom:14px', textContent: u.compFailed }), bt(u.tryAgain, () => { searchFor = null; render(); }, 'pr'))];
  return [head(`${u.marketT}: ${c.name}`), el('p', { className: 'm', style: 'line-height:1.35', textContent: u.marketHow }),
    el('div', { style: 'display:flex;gap:14px;align-items:center;justify-content:space-between' }, bt(pinned ? u.unpin : u.pin, () => P('pinSearch', !pinned, c.key), 'pr pq', { id: 'pin' }), el('label', { style: 'display:flex;gap:10px;align-items:center;font-size:16px' }, u.gameIn, dropdown(u.gameIn, [['en', 'English'], ['pt', 'Português']], E.marketLanguage, v => A('marketLanguage', v)))),
    !c.unique && c.lines.length > 0 && segments(u.marketT, [['easy', u.marketEasy], ['equal', u.marketEqual]], c.equal ? 'equal' : 'easy', k => A('marketEqual', k === 'equal')),
    searchCard(c, u, n => P('copySearch', c.key, n)),
    c.unknown?.length > 0 && el('p', { className: 'm', style: 'font-size:15px', textContent: fill(u.marketUnknown, c.unknown.join(', ')) })];
}
// The skills and the passive tree of the guide, with what the character already has marked
const segments = (name, list, on, pick) => el('div', { className: 'sets', style: 'margin:0', role: 'group', ariaLabel: name }, list.map(([k, t]) => { const b = bt(t, () => pick(k), 'pq' + (k === on ? ' on' : ''), { id: 'view' + k }); b.setAttribute('aria-pressed', k === on); return b; }));
const guideViews = () => segments(u.tabGuide, [['items', u.viewItems], ['skills', u.viewSkills], ['runes', u.viewRunes], ['tree', u.viewTree], ['filter', u.viewFilter]], guideView, k => { guideView = k; stage = searching = null; render(); });
const planKey = () => [E.guide?.id, E.guide?.checked, E.turn].join();
function loadPlan() { // asks once for each guide and character
  const k = planKey(); if (planFor === k || E.status !== 'ready') return; planFor = k; plan = null; if (planGuide !== E.guide?.id) stage = null; planGuide = E.guide?.id; // another guide has its own stages
  P('follow').then(r => { if (planFor === k) { plan = r ?? { failed: true }; if (tab === 'Guide' || step === 2) render(); } }, () => { if (planFor === k) { plan = { failed: true }; render(); } });
}
const waitPlan = () => { loadPlan(); return !plan ? el('p', { className: 'm', role: 'status', style: 'text-align:center;margin-top:120px', textContent: T.calculating }) : plan.failed ? el('div', { style: 'text-align:center;margin-top:120px' }, el('p', { style: 'margin-bottom:14px', textContent: u.compFailed }), bt(u.tryAgain, () => { planFor = null; render(); }, 'pr')) : plan.old ? el('p', { style: 'text-align:center;margin:120px 40px 0', textContent: u.planOld }) : null; };
const stageNow = () => plan.stages[stage ?? plan.now], stageName = s => s.from === 1 && s.to === 100 ? u.stageAll : fill(u.stage, s.from, s.to);
// The order to get the missing gems in, measured once for each stage
let orders = new Map(), askN = 0; const asks = new Map(); // asks: the newest request of each stage; an older one that was stopped doesn't count
const orderKey = () => planFor + '|' + (stage ?? plan.now);
function loadOrder(s) {
  const k = orderKey(); if (orders.has(k)) return orders.get(k);
  if (!s.skills.some(x => x.state !== 'have')) return {};
  for (const x of orders.keys()) if (!x.startsWith(planFor + '|')) orders.delete(x); orders.set(k, null); const n = ++askN; asks.set(k, n); P('order', s.skills).catch(() => ({ failed: true })).then(r => { if (asks.get(k) !== n || !orders.has(k)) return; if (r) orders.set(k, r); else orders.delete(k); if (tab === 'Guide' && guideView === 'skills' && (r || E.status === 'ready' && plan && orderKey() === k)) render(); });
  return null;
}
const gains = x => [Math.abs(x.damage) >= .1 && `${u.damage} ${pct(x.damage, T)}`, Math.abs(x.survival) >= .1 && `${u.survivalLabel} ${pct(x.survival, T)}`].filter(Boolean).join(', ');
const needsOf = x => x.needs.map(e => e.attr === 'Level' ? fill(u.unlocks, e.n) : fill(u.gemNeeds, e.n, T.attr?.[e.attr] ?? e.attr)).join(', ');
function gemFirst(s, order) { // left column: what to get first
  const l = Object.entries(order).filter(([, x]) => x.order).sort((a, b) => a[1].order - b[1].order).slice(0, 8), nameAt = k => { const [i, n] = k.split('.'); return n == null ? [s.skills[i].name, u.gemWhole] : [s.skills[i].supports[n].name, fill(u.gemIn, s.skills[i].name)]; };
  const insteadOf = x => x.instead && s.skills.flatMap(k => k.extra).find(y => y.id === x.instead)?.name;
  return l.length ? [el('h2', { style: 'margin:16px 0 8px;font-size:20px', textContent: u.gemsFirst }), el('div', { className: 'next' }, l.map(([k, x]) => { const [n, where] = nameAt(k), b = el('div', { className: 'gem' }, el('b', { textContent: x.order }), el('div', {}, el('b', { textContent: n }), el('p', { textContent: where + (insteadOf(x) ? `, ${fill(u.gemInstead, insteadOf(x))}` : '') }), el('p', { className: 'v', textContent: gains(x) }), x.needs.length > 0 && el('p', { className: 'd', textContent: needsOf(x) }))); b.dataset.gem = k; return b; })), el('p', { className: 'm', style: 'font-size:15px;margin-top:8px', textContent: u.gemsNote })]
    : [el('p', { className: 'm', style: 'margin-top:14px', textContent: u.gemsNone })];
}
function skillsView() {
  const w = waitPlan(); if (w) return [w]; const s = stageNow(); if (!s) return [el('p', { style: 'text-align:center;margin-top:120px', textContent: u.noSkills })];
  const order = loadOrder(s) ?? {}, tipOf = (k, t) => { const x = order[k]; return !x || x.failed ? t : [t, x.order || x.damage + x.survival <= -.5 ? gains(x) : u.gemSmall, needsOf(x)].filter(Boolean).join('. '); };
  const chip = (t, k, tip) => el('span', { className: 'chip ' + k, title: tip }, t);
  const slotRow = (k, i, p, at) => { // one support: its slot, and when to put it in
    const n = k.supports.findIndex(x => x.id === p.id), x = k.supports[n], next = x.state === 'missing' && k.slots.findIndex(q => k.supports.find(y => y.id === q.id).state === 'missing') === at;
    const when = x.state === 'have' ? u.chipHave : x.state === 'lower' ? u.chipLower : p.instead ? fill(u.slotInstead, p.instead) : p.slot === 1 ? u.slotFirst : p.slot === 2 ? u.slotSecond : fill(u.slotLater, p.slot);
    return el('li', { className: x.state + (next ? ' next1' : ''), title: tipOf(`${i}.${n}`, when) }, el('b', { className: 'n', textContent: p.slot }), x.state === 'have' ? ic('ok') : x.state === 'missing' ? ic('close') : ic('warning'), el('span', {}, x.name, x.unlocks && el('i', { className: 'fx' + (x.unlocks > plan.level ? ' d' : ''), textContent: fill(u.unlocks, x.unlocks) })), el('small', { textContent: when }));
  };
  return [el('div', { style: 'display:flex;align-items:center;gap:12px;justify-content:center' }, el('b', { id: 'yourLevel', textContent: fill(u.yourLevel, plan.level) }), plan.stages.length > 1 && el('span', { className: 'm', style: 'margin-left:12px', textContent: u.stageLabel }), plan.stages.length > 1 && dropdown(u.stageLabel, plan.stages.map((x, i) => [i, stageName(x) + (i === plan.now ? ` (${u.stageNow})` : '')]), stage ?? plan.now, v => { stage = +v; render(); })),
    s.skills.some(k => k.supports.length > 1) && el('p', { className: 'm', style: 'font-size:16px;line-height:1.35', textContent: u.supportNote }),
    ...s.skills.map((k, i) => { const e = el('div', { className: 'sk' }, el('h3', {}, k.name, (k.gem || k.unlocks) && el('span', { className: 'lv ' + ((k.gem?.asks ?? k.unlocks) > plan.level ? 'd' : 'm'), textContent: k.gem ? fill(u.gemAsks, k.gem.asks, k.gem.level) : fill(u.unlocks, k.unlocks) }), el('small', { className: { have: 'v', partial: 'd', missing: 'x' }[k.state], textContent: { have: u.skillHave, partial: u.skillPartial, missing: u.skillMissing }[k.state] })), k.other ? el('p', { className: 'd', style: 'font-size:16px;margin-top:4px', textContent: fill(u.monsterOther, k.other) }) : k.unnamed && el('p', { className: 'm', style: 'font-size:16px;margin-top:4px', textContent: u.monsterUnknown }), k.supports.length > 0 && el('ol', { className: 'slots' }, k.slots.map((p, at) => slotRow(k, i, p, at))), k.extra.length > 0 && el('div', { className: 'chips' }, k.extra.map(x => chip(fill(u.chipExtra, x.name), 'extra', u.chipExtraTip)))); e.dataset.skill = k.state; return e; })];
}
// The runes of each guide item, and which ones the character already has in the same place
let runePlan = null, runesFor = null;
function loadRunes() {
  const k = planKey(), done = r => { if (runesFor !== k) return; runePlan = r ?? { failed: true }; if (guideView === 'runes' && (tab === 'Guide' || step === 2)) render(); };
  if (runesFor !== k && E.status === 'ready') { runesFor = k; runePlan = null; P('runes').then(done, () => done(null)); }
  return runePlan;
}
function runesView() {
  const r = loadRunes(), middle = (...c) => [el('div', { style: 'text-align:center;margin-top:120px' }, ...c)]; if (!r) return middle(el('p', { className: 'm', role: 'status', textContent: T.calculating }));
  if (r.failed) return middle(el('p', { style: 'margin-bottom:14px', textContent: u.compFailed }), bt(u.tryAgain, () => { runesFor = null; render(); }, 'pr'));
  const l = r.items.filter(i => i.runes.length), rest = r.items.filter(i => !i.runes.length && !/^(Amulet|Ring|Belt)/.test(i.place)); // jewellery hardly ever has slots
  if (!l.length) return middle(el('p', { id: 'noRunes', textContent: u.runesNone }));
  const row = (x, n) => el('li', { className: x.state }, el('b', { className: 'n', textContent: n + 1 }), ic({ have: 'ok', lower: 'warning', missing: 'close' }[x.state]), el('span', {}, x.name, x.effect && el('i', { className: 'fx', textContent: x.effect })), el('small', { textContent: { have: u.chipHave, lower: fill(u.runeLower, x.has), missing: u.skillMissing }[x.state] }));
  return [el('p', { className: 'm', style: 'font-size:16px;line-height:1.35', textContent: u.runesNote }),
    ...l.map(i => { const few = i.mine && i.mine.sockets < i.runes.length, e = el('div', { className: 'sk' }, el('h3', {}, place(i.place), el('span', { className: 'lv m', textContent: names(i).filter(Boolean).join(', ') }), (few || !i.mine) && el('small', { className: 'd', textContent: i.mine ? fill(u.runeSlots, i.mine.sockets, i.runes.length) : u.runeEmpty })), el('ol', { className: 'slots' }, i.runes.map(row))); e.dataset.runes = i.place; return e; }),
    rest.length > 0 && el('p', { className: 'm', style: 'font-size:15px;line-height:1.35', textContent: fill(u.runesRest, rest.map(i => place(i.place)).join(', ')) })];
}
// Loot filter: NeverSink's, with what the guide has and the character doesn't on top
let legendOpen = false, dropQuery = null, dropAll = null, drop = null, dropFor = null, making = false, filterError = null;
const dropLabel = (text, [ink, border, back]) => { const rgb = x => x ? `rgb(${x.split(' ').join(',')})` : 'transparent'; return el('span', { className: 'lab', style: `color:${rgb(ink)};border-color:${rgb(border)};background:${back ? rgb(back) : 'rgba(0,0,0,.75)'}`, textContent: text }); };
const styleName = s => u.filterStyles[s] ?? s[0].toUpperCase() + s.slice(1);
function filterColors() { // how the labels look on the ground
  const { styles, colors } = E.filterLooks, pick = (title, key, kind, sample) => el('div', { className: 'pick' }, el('span', { textContent: title }), el('div', { className: 'sws', role: 'group', ariaLabel: title }, Object.entries(colors).map(([k, c]) => { const b = el('button', { id: key + k, title: u.filterColors[k], ariaLabel: u.filterColors[k], ariaPressed: String(E.cfg[key] === k), className: 'sw' + (E.cfg[key] === k ? ' on' : ''), style: `background:rgb(${c.unique[2].split(' ').join(',')})`, onclick: () => A(key, k) }); return b; })), dropLabel(sample, colors[E.cfg[key]][kind]));
  return el('div', { className: 'sk' }, el('div', { className: 'pick' }, el('span', { textContent: u.filterStyleLabel }), dropdown(u.filterStyleLabel, Object.keys(styles).map(s => [s, styleName(s)]), E.cfg.filterStyle, v => A('filterStyle', v))), el('p', { className: 'm', style: 'font-size:15px;line-height:1.35', textContent: u.filterStyleNote }), el('div', { className: 'labs' }, Object.entries(u.filterSamples).map(([k, t]) => dropLabel(t, styles[E.cfg.filterStyle][k]))),
    pick(u.filterUniqueColor, 'filterUnique', 'unique', u.filterUniqueSample), pick(u.filterBaseColor, 'filterBase', 'base', u.filterBaseSample), bt(legendOpen ? u.legendClose : u.legendOpen, () => { legendOpen = !legendOpen; render(); }, 'pq', { id: 'legendButton', ariaExpanded: String(legendOpen) }), legendOpen && legendView());
}
function legendView() { // what each color means, in the style chosen above
  const { styles, colors } = E.filterLooks, row = (look, [t, d]) => el('li', {}, el('span', {}, dropLabel(t, look)), el('span', { textContent: d })), part = (t, rows) => [el('b', { textContent: t }), el('ul', {}, rows)];
  return el('div', { className: 'legend', id: 'legend' }, part(u.legendGuide, [row(colors[E.cfg.filterUnique].unique, [u.filterUniqueSample, u.legendUnique]), row(colors[E.cfg.filterBase].base, [u.filterBaseSample, u.legendBase])]), Object.values(u.legend).map(g => part(g.title, Object.entries(g.items).map(([k, x]) => row(styles[E.cfg.filterStyle][k], [x[0], x[1]])))), el('p', { className: 'm', textContent: u.legendNote }));
}
function filterView() {
  const k = planKey(); if (dropFor !== k && E.status === 'ready') { dropFor = k; drop = null; P('drops').catch(() => null).then(r => { if (dropFor === k) { drop = r ?? { failed: true }; if (guideView === 'filter') render(); } }); }
  if (!drop) return [el('p', { className: 'm', role: 'status', style: 'text-align:center;margin-top:120px', textContent: T.calculating })];
  if (drop.failed) return [el('div', { style: 'text-align:center;margin-top:120px' }, el('p', { style: 'margin-bottom:14px', textContent: u.compFailed }), bt(u.tryAgain, () => { dropFor = null; render(); }, 'pr', { id: 'dropAgain' }))];
  const now = [...drop.uniques, ...drop.rares].map(x => x.name ? `${x.name}|${x.base}` : x.base).filter(k => !E.filterPick.off.includes(k)), wantedNow = [...new Set([...now, ...E.filterPick.add.map(x => x.name ? `${x.name}|${x.base}` : x.base)])].sort(); // what a filter made now would highlight
  const made = E.cfg.filterMade, picks = E.filterPick, key = x => x.name ? `${x.name}|${x.base}` : x.base, label = x => x.name ? `${x.name} (${x.base})` : x.base, same = (a, b) => JSON.stringify(a ?? { off: [], add: [] }) === JSON.stringify(b);
  const toggle = (x, i, id) => { const on = !picks.off.includes(key(x)); return el('button', { id: id + i, className: 'chip drop' + (on ? '' : ' off'), ariaPressed: String(on), title: on ? u.dropTurnOff : u.dropTurnOn, onclick: () => P('pickDrop', { ...x, guide: true }) }, label(x)); }, sect = (t, l, id) => l.length > 0 && el('div', { className: 'sk' }, el('h3', {}, t), el('div', { className: 'chips' }, l.map((x, i) => toggle(x, i, id))));
  const added = picks.add.filter(x => ![...drop.uniques, ...drop.rares].some(y => key(y) === key(x)));
  const mine = () => el('div', { className: 'sk' }, el('h3', {}, u.dropMine), added.length > 0 && el('div', { className: 'chips' }, added.map((x, i) => el('button', { id: 'mine' + i, className: 'chip drop', title: u.dropRemove, ariaLabel: `${u.dropRemove}: ${label(x)}`, onclick: () => P('pickDrop', x) }, label(x), el('span', { ariaHidden: 'true', textContent: '×' })))), dropQuery === null ? bt(u.dropAdd, () => { dropQuery = ''; if (!dropAll) P('dropList').then(r => { dropAll = [...r.uniques, ...r.bases]; render(); }, () => { dropQuery = null; render(); }); render(); setTimeout(() => $('searchDrop')?.focus()); }, 'pq', { id: 'addDrop' }) : dropFinder());
  const dropFinder = () => {
    const l = el('div', { className: 'list' }), has = new Set([...drop.uniques, ...drop.rares, ...added].map(key)), found = () => { const p = dropQuery.toLowerCase().split(/\s+/).filter(Boolean); return (dropAll ?? []).filter(x => !has.has(key(x)) && p.every(q => label(x).toLowerCase().includes(q))); }, add = x => { dropQuery = ''; P('pickDrop', x); };
    const fill = () => { const r = found(); l.replaceChildren(...(r.length ? r.slice(0, 80).map(x => el('button', { textContent: label(x), onclick: () => add(x) })) : [el('p', { className: 'm', role: 'status', textContent: dropAll ? u.dropNone : T.calculating })])); };
    const i = el('input', { type: 'text', id: 'searchDrop', placeholder: u.dropSearch, ariaLabel: u.dropSearch, value: dropQuery, spellcheck: false, oninput: () => { dropQuery = i.value; fill(); }, onkeydown: e => { if (e.key === 'Escape') { dropQuery = null; render(); } else if (e.key === 'Enter') { const r = found(); if (dropQuery.trim() && r[0]) add(r[0]); } } }); fill();
    return el('div', { className: 'finder', style: 'border:0;padding:8px 0 0' }, i, l, bt(u.dropClose, () => { dropQuery = null; render(); }, 'pq', { id: 'closeDrop' }));
  };
  const make = bt(making ? u.filterMaking : made ? u.filterAgain : u.filterMake, () => { making = true; filterError = null; render(); P('createFilter').catch(() => ({ error: u.compFailed })).then(r => { making = false; filterError = r?.error ?? null; render(); }); }, 'pr', { id: 'makeFilter' }); make.disabled = making;
  return [el('p', { textContent: u.filterSub }), error(filterError), el('div', { style: 'display:flex;align-items:center;gap:12px' }, el('span', { textContent: u.filterLevelLabel }), dropdown(u.filterLevelLabel, Object.values(u.filterLevels).map((t, i) => [i, t]), E.filterLevel, v => A('filterLevel', +v)), el('span', { style: 'margin-left:auto' }, make)), filterColors(),
    made && (made.level !== E.filterLevel || (made.style ?? 'default') !== E.cfg.filterStyle || (made.unique ?? 'Purple') !== E.cfg.filterUnique || (made.base ?? 'Purple') !== E.cfg.filterBase || (made.has ? !same(made.has, wantedNow) : !same(made.pick, picks))) ? el('p', { className: 'd', id: 'filterChanged', role: 'status', textContent: u.filterChanged }) : made && el('div', { className: 'sk done' }, el('h3', {}, ic('ok'), fill(u.filterDone, made.name)), el('p', { style: 'margin-top:5px', textContent: fill(u.filterHow, made.name) })),
    sect(u.filterUniques, drop.uniques, 'unique'), sect(u.filterBases, drop.rares, 'base'), mine(), !drop.uniques.length && !drop.rares.length && !added.length && el('p', { textContent: u.filterNothing }), el('p', { className: 'm', style: 'font-size:15px;line-height:1.35', textContent: u.filterNote })];
}
function treeView() {
  const w = waitPlan(); if (w) return [w]; if (!plan.plan.goal.length) return [el('p', { style: 'text-align:center;margin-top:120px', textContent: u.noTree })];
  const leg = (c, t) => el('span', {}, el('i', { style: `background:${c};border-color:${c};border-radius:50%` }), t);
  return [passiveTree(plan, u), el('div', { className: 'leg' }, leg(TREE_COLORS.have, u.treeHave), leg(TREE_COLORS.next, u.treeNext), leg(TREE_COLORS.missing, u.treeMissing), plan.plan.extra.length > 0 && leg(TREE_COLORS.extra, u.treeExtra))];
}
function guideProgress() { // left column: how far along, and what comes next
  if (guideView === 'filter') return null;
  if (guideView === 'runes') { const l = runePlan?.items?.flatMap(i => i.runes) ?? []; return l.length > 0 && el('p', { role: 'status', style: 'font-size:18px;line-height:1.4', textContent: fill(u.runesDone, l.filter(x => x.state === 'have').length, l.length) }); }
  if (!plan || plan.failed || plan.old) return null;
  if (guideView === 'skills') { const s = stageNow(); if (!s) return null; const order = loadOrder(s); return el('div', {}, el('p', { role: 'status', style: 'font-size:18px;line-height:1.4', textContent: fill(u.skillsDone, s.skills.filter(k => k.state === 'have').length, s.skills.length) }), s.skills.some(k => k.state !== 'have') && (!order ? el('p', { className: 'm', id: 'gemStep', style: 'margin-top:14px', role: 'status', textContent: gemStep() }) : order.failed ? el('div', { style: 'margin-top:14px' }, el('p', { className: 'm', style: 'margin-bottom:10px', textContent: u.compFailed }), bt(u.tryAgain, () => { orders.delete(orderKey()); render(); }, 'pq', { id: 'orderAgain' })) : gemFirst(s, order))); }
  const p = plan.plan, byId = new Map(plan.nodes.map(n => [n.id, n])); if (!p.goal.length) return null;
  return el('div', {}, el('p', { role: 'status', style: 'font-size:18px;margin-bottom:10px', textContent: fill(u.treeDone, p.have.length, p.goal.length) }), el('div', { className: 'bar', style: 'margin:0 0 14px' }, el('i', { style: `width:${100 * p.have.length / p.goal.length}%` })),
    p.next.length > 0 && el('h2', { style: 'margin-bottom:8px;font-size:20px', textContent: u.nextPoints }), el('div', { className: 'next' }, p.next.slice(0, 10).map((id, i) => { const n = byId.get(id), b = el('button', { onclick: () => treeFocus(id) }, el('b', { textContent: i + 1 }), el('div', {}, el('b', { textContent: n.name }), el('p', { textContent: n.lines.join(', ') }))); b.dataset.next = id; return b; })), p.extra.length > 0 && el('p', { className: 'm', style: 'font-size:15px;margin-top:8px', textContent: fill(u.extraPoints, p.extra.length) }));
}
const guideName = () => E.guides.find(g => g.id === E.guide?.id)?.name; // short when there are several
const openForm = m => () => { guideMode = m; pastedGuide = ''; render(); };
function guideList() { // the variations: one click changes the guide in use
  return E.guides.length > 1 && el('div', { className: 'gl', role: 'radiogroup', ariaLabel: u.tabGuide }, E.guides.map(g => { const on = g.id === E.guide.id, b = bt(g.name, () => P('useGuide', g.id), 'pq' + (on ? ' on' : ''), { id: 'guide' + g.id }); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', on); return b; }));
}
const guideButtons = () => E.guide && !guideMode && [guideList(), el('div', { style: 'display:flex;flex-wrap:wrap;gap:10px' }, !E.guidesFull && bt(u.guideAdd, openForm('add'), 'pq'), bt(u.guideReplace, openForm('replace'), 'pq'), bt(u.guideRemove, () => P('noGuide'), 'pq'))];
const guideBack = () => bt(u.back, () => { guideMode = null; P('clearErrors'); render(); }, 'pq');
const place = s => (T.slotNames[s] ?? s).replace(/^(o|a|os|as|um|uma|your) /, '').replace(/^./, c => c.toUpperCase());
const pageButton = () => E.guideSite && bt([ic('quit'), u.guidePage], () => P('guidePage'), 'pq', { id: 'guidePage', title: E.guideSite });
const guidePage = () => E.guideSite && el('div', { style: 'display:flex;align-items:center;gap:12px;margin:12px 0' }, pageButton(), el('span', { className: 'm', style: 'font-size:16px', textContent: E.guideSite }));
function guideSource() { // where the guide came from, how it is followed, and what changed last
  const g = E.guide; if (!g || guideMode) return null; const s = g.source, c = E.guideCheck, line = (t, k = 'm') => el('p', { className: k, style: 'font-size:16px;line-height:1.35', textContent: t });
  return el('div', { id: 'follow', role: 'status', style: 'display:flex;flex-direction:column;gap:12px;align-items:flex-start;margin-top:24px' },
    g.changed && line(fill(u.guideChanged, new Date(g.changed.when).toLocaleDateString(locale()), g.changed.places.map(place).join(', ')), 'v'),
    line(!s ? u.guideOld : s.type === 'file' ? fill(u.guideFile, s.file.split(/[\\/]/).pop()) : s.type === 'code' ? u.guideCode : E.guideAlone ? u.guideLink : u.guideByHand),
    el('div', { style: 'display:flex;flex-wrap:wrap;gap:10px' }, pageButton(), (s?.type === 'file' || s?.type === 'link') && bt(c === 'checking' ? u.guideChecking : u.guideCheck, () => P('checkGuide'), 'pq', { disabled: c === 'checking' })),
    c === 'done' && line(u.guideSame), c === 'failed' && line(u.guideFailed, 'x'));
}
const guideScreen = () => [E.guide && !guideMode && guideView !== 'items' ? column(u.tabGuide, guideName(), guideList(), guidePage(), guideProgress()) : column(E.guide && !guideMode && E.guides.length < 2 ? guideName() : u.tabGuide, u.guideSub, guideMode ? guideBack() : guideButtons(), guideSource()), E.guide && !guideMode ? guideItems() : guideForm()];
// ---------------------------------------------------------------- compare with the guide
const COLOR = { up: 'up', depends: 'trade' }, CELLS = { ...PLACES, Amulet: [376, 49, 77, 67], 'Ring 1': [149, 126, 77, 67], 'Ring 2': [376, 126, 77, 67], 'Ring 3': [149, 49, 77, 67] };
const gain = l => (l.damage ?? 0) >= (l.survival ?? 0) ? [l.damage, u.damageShort] : [l.survival, u.survivalShort];
function label(l, narrow) {
  if (!(l.state in COLOR)) return narrow ? { same: '=', leftOut: '–', none: '?' }[l.state] ?? u.staysShort : { same: u.sameAsGuide, leftOut: u.notInGuide, none: u.notMeasured }[l.state] ?? u.stays;
  const [v, n] = gain(l); return narrow ? pct(v, T) : `${pct(v, T)} ${n}`;
}
const openPiece = s => { pickedPiece = s; searching = null; render(); };
const compViews = () => el('div', { style: 'margin-bottom:12px' }, segments(u.tabCompare, [['stats', u.viewStats], ['guide', u.viewGuide]], compView, k => { compView = k; pickedPiece = null; if (k === 'guide') P('compare'); render(); }));
// What to improve first: problems on the left, the lines that help most on the right
function adviceScreen() {
  const a = E.advice, ready = a?.fix; const max = l => Math.max(1, ...l.map(x => x.v));
  const bars = (title, l) => l.length > 0 && el('div', {}, el('h3', { className: 'sec', textContent: title }), l.map(x => { const e = el('div', { className: 'adv' }, el('span', {}, x.line, x.note && el('small', { className: 'm', style: 'display:block', textContent: x.note })), el('div', { className: 'bar' }, el('i', { style: `width:${100 * x.v / max(l)}%` })), el('b', { className: 'v', textContent: pct(x.v, T) })); e.dataset.adv = x.line; return e; }));
  const fixes = ready ? [...a.fix.lacking.map(x => [fill(u.fixAttr, x.n, T.attr[x.attr]), x.name ? fill(u.fixAttrFor, x.name) : u.fixAttrSupports]), ...a.fix.resists.map(r => [fill(u.fixRes, T.res[r.name + 'Resist'], r.have), fill(u.fixResBy, r.line) + (r.survival >= .5 ? ` (${pct(r.survival, T)} ${u.survivalShort})` : '')])] : [];
  const left = el('div', { className: 'abs', style: 'left:36px;top:80px;width:456px' }, el('h1', { className: 'k', style: 'font-size:36px', textContent: u.compT }), el('p', { style: 'margin:8px 0 14px;color:#d2c7b1', textContent: u.adviceSub }), compViews(), ready && [el('h2', { style: 'margin:14px 0 8px;font-size:21px', textContent: fixes.length ? u.fixFirst : u.fixNone }), el('div', { style: 'max-height:330px;overflow:auto;scrollbar-width:thin;scrollbar-color:#5a4828 transparent' }, fixes.map(([t, s]) => { const e = el('div', { className: 'fix' }, el('b', { textContent: t }), el('p', { textContent: s })); e.dataset.fix = ''; return e; }))]);
  if (!ready) return [left, panel(u.adviceT, el('div', { style: 'margin:auto;text-align:center;width:360px' }, a?.failed ? [el('p', { style: 'margin-bottom:16px', textContent: u.compFailed }), bt(u.tryAgain, () => P('advise'), 'pr')] : [el('p', { role: 'status', textContent: u.adviceWait }), el('div', { className: 'bar' }, el('i', { style: `width:${100 * (a?.done ?? 0) / (a?.total ?? 1)}%` }))]))];
  const damage = [...a.goals.map(g => ({ line: g.line, v: g.damage, note: fill(u.goalMinion, g.name) })), ...a.damage.map(x => ({ line: x.line, v: x.damage }))].sort((x, y) => y.v - x.v), survival = a.survival.filter(x => !a.fix.resists.some(r => r.line === x.line)).map(x => ({ line: x.line, v: x.survival }));
  return [left, panel(u.adviceT, bars(u.damage, damage), bars(u.survivalLabel, survival), !damage.length && !survival.length && el('p', { textContent: u.adviceNone }), el('p', { className: 'm', style: 'font-size:15px;line-height:1.35', textContent: u.adviceNote }))];
}
function compareScreen() {
  if (compView === 'stats') return adviceScreen();
  const c = E.comp, hasGuide = E.guide?.items?.length, ready = c?.places && !c.failed;
  const side = (l, k) => l[k] == null ? '' : el('div', {}, el('span', { textContent: (k === 'damage' ? u.damage : u.survivalLabel) + ' ' }), el('b', { className: tone(l[k]), textContent: pct(l[k], T) }));
  const rows = ready ? c.improve.map((s, i) => { const l = c.places.find(x => x.slot === s), b = el('button', { className: 'pri' + (pickedPiece === s ? ' on' : ''), onclick: () => openPiece(s) }, el('b', { textContent: i + 1 }), el('div', { className: 'slot' }, picture(l.slot, l.piece)), el('div', { style: 'min-width:0' }, el('div', { className: 'name ' + (l.unique ? 'UNIQUE' : 'RARE'), textContent: l.name + (setOf(l.slot) > 1 ? ` (${fill(u.weaponSet, setOf(l.slot))})` : '') }), el('p', { textContent: l.state === 'depends' ? l.warnings[0] ?? (l.damage < 0 ? u.tradesDamage : l.survival < 0 ? u.tradesSurvival : l.title) : l.mine ? fill(u.insteadOf, l.mine.name) : u.emptySlot })), el('div', { className: 'n' }, side(l, 'damage'), side(l, 'survival'))); b.dataset.pri = s; return b; }) : [];
  const leftCol = el('div', { className: 'abs', style: 'left:36px;top:80px;width:456px' }, el('h1', { className: 'k', style: 'font-size:36px', textContent: u.compT }), el('p', { style: 'margin:8px 0 14px;color:#d2c7b1', textContent: hasGuide ? u.compSub : u.compNoGuide }), compViews(), !hasGuide ? bt(u.guideT, () => go('Guide'), 'pr') : ready && !rows.length ? el('p', { className: 'v', textContent: u.compNothing }) : el('div', { className: 'rows' }, rows.map(an)));
  const l = ready && c.places.find(x => x.slot === pickedPiece); if (l) return [leftCol, searching != null && searching === l.at ? panel(null, ...searchView()) : sideBySide(l)];
  if (!hasGuide) return [leftCol];
  if (!ready) return [leftCol, panel(u.compSide, el('div', { style: 'margin:auto;text-align:center;width:360px' }, c?.failed ? [el('p', { style: 'margin-bottom:16px', textContent: u.compFailed }), bt(u.tryAgain, () => P('compare'), 'pr')] : [el('p', { role: 'status', textContent: fill(u.compMeasuring, c?.done ?? 0, c?.total ?? hasGuide) }), el('div', { className: 'bar' }, el('i', { style: `width:${100 * (c?.done ?? 0) / (c?.total ?? 1)}%` }))]))];
  const buttons = setButtons(c.places.map(x => x.slot));
  const cell = ([hand, [x, y, w, h]]) => { const k = setSlot(hand, weaponSet), l = c.places.find(x => x.slot === k), pos = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`, narrow = w < 100; if (!l) return k === 'Ring 3' ? null : el('div', { className: 'of', style: pos }); const t = label(l, narrow), b = el('button', { className: `cell ${COLOR[l.state] ?? 'stays'}${narrow ? ' narrow' : ''}`, style: pos, ariaLabel: `${l.name ?? l.mine?.name}: ${label(l)}`, title: l.name ?? l.mine?.name ?? '', onclick: () => openPiece(k) }, picture(k, l.piece ?? l.mine?.type), el('em', { textContent: t })); b.dataset.cell = k; return b; };
  const leg = (c, t) => el('span', {}, el('i', { className: c }), t);
  return [leftCol, panel(u.compSide, el('div', { className: 'leg' }, leg('up', u.up), leg('trade', u.depends), leg('stays', u.stays)), buttons, el('div', { className: 'inv' }, Object.entries(CELLS).map(cell)), !buttons && el('p', { className: 'm', style: 'text-align:center', textContent: u.compClick }))];
}
function sideBySide(l) { // the picked piece: what the user wears and what the guide asks for
  const item = (t, i, unique) => el('div', { className: 'ld' }, el('h3', { textContent: t }), i ? [el('div', { className: 'slot' }, picture(l.slot, i.piece)), el('div', { className: 'name ' + (unique ? 'UNIQUE' : i.rarity ?? 'RARE'), textContent: i.name }), i.base && el('div', { className: 'name base ' + (unique ? 'UNIQUE' : i.rarity ?? 'RARE'), textContent: i.base }), el('div', { className: 'divider' }, el('i')), i.lines.map(x => el('p', { textContent: x }))] : el('p', { className: 'm', textContent: u.emptyText }));
  const color = { up: 'v', depends: 'd' }[l.state] ?? 'z', num = (n, v) => v == null ? null : el('div', {}, n, el('b', { className: tone(v), textContent: pct(v, T) }));
  return panel(null, el('div', { style: 'display:flex;align-items:center;gap:14px' }, bt(u.back, () => openPiece(null), 'pq', { id: 'backC' }), el('h2', { className: 't2 ' + color, textContent: l.title && l.state !== 'same' ? l.title : label(l) })), l.damage != null || l.survival != null ? el('div', { className: 'pair' }, num(u.damage, l.damage), num(u.survivalLabel, l.survival)) : null, l.at >= 0 && el('div', { style: 'text-align:center' }, bt(u.marketFind, () => { searching = l.at; render(); }, 'pr pq', { id: 'findIt' })), el('div', { className: 'sides' }, item(u.yours, l.mine && { ...l.mine, piece: l.mine.type }, l.mine?.unique), item(u.guideItem, l.name && l, l.unique)), l.warnings.map(a => el('p', { className: 'm', textContent: a })), l.averaged && el('p', { className: 'm', textContent: u.averageNote }));
}
// ---------------------------------------------------------------- how much to show
const levels = () => [['simple', u.simple, u.simpleSub], ['detailed', u.detailed, u.detailedSub], ['everything', u.everything, u.everythingSub]].map(([k, t, s], i) => an(option(k, t, s, E.level === k, () => P('level', k)), i));
const preview = (x, w) => el('div', { className: 'abs', style: `left:${x}px;top:84px;width:${w}px` }, el('p', { className: 'm', style: 'text-align:center;margin-bottom:10px', textContent: u.preview }), E.recent[0] ?? E.sample ? el('div', { id: 'preview' }, verdict(E.recent[0] ?? E.sample, T, E.cfg.shown)) : el('p', { className: 'm', style: 'text-align:center;margin-top:60px', textContent: T.calculating }));
function infoScreen() {
  const mark = k => { const v = E.cfg.shown.includes(k), b = el('button', { className: 'op', onclick: () => A('shown', v ? E.cfg.shown.filter(x => x !== k) : [...E.cfg.shown, k]) }, el('i', {}, ic('ok')), el('span', { textContent: T.group[k] })); b.dataset.op = k; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', v); return b; };
  return [el('div', { className: 'abs', style: 'left:40px;top:82px;width:330px' }, el('h1', { className: 'k', style: 'font-size:34px', textContent: u.infoT }), el('p', { style: 'margin:12px 0 18px', textContent: u.infoSub }), levels()),
    an(el('div', { className: 'abs', style: 'left:398px;top:84px;width:318px' }, el('h2', { style: 'margin-bottom:8px', textContent: u.infoList }), E.options.map(mark), el('p', { className: 'm', style: 'font-size:15px;margin-top:12px', textContent: u.infoNote })), 1), preview(744, 420)];
}
const tryScreen = () => [el('div', { className: 'abs', style: 'left:52px;top:82px;width:480px' }, el('h1', { className: 'k', textContent: u.tryT }), el('p', { style: 'margin:12px 0 14px;font-size:18px', textContent: fill(u.trySub, hotkey()) }), el('p', { role: 'status', className: tried ? 'v' : 'm', style: 'margin-bottom:18px', textContent: tried ? fill(u.tryOk, tried) : u.tryWaiting }), levels()), preview(640, 432)];
// ---------------------------------------------------------------- home
function homeScreen() {
  const b = E.build, days = Math.floor((Date.now() - E.cfg.when) / 864e5), name = E.cfg.name || classOf(b), age = days < 1 ? u.updatedToday : days < 2 ? u.updatedYesterday : fill(u.updatedDaysAgo, days);
  const d = (n, v) => el('div', {}, el('div', { className: 'm', textContent: n }), el('div', { className: 'num', textContent: num(v) }));
  const card = (r, i) => { const [n, base] = names(r), l = (t, v) => el('div', { className: 'dl' }, el('span', { className: 'm', textContent: t }), el('b', { className: tone(v), textContent: v == null ? '' : pct(v, T) })); const eq = r.justEquipped ? el('div', { className: 'eqc' }, el('b', { className: 'v' }, ic('ok'), u.justEquipped), E.undo && bt(u.undoLabel, () => P('unequip'), 'mn')) : r.text && !r.same && el('div', { className: 'eqc' }, bt(u.equippedThis, () => P('equip', i), 'mn'));
    return an(el('div', { className: 'pn ' + r.color }, el('div', { className: 'den cv' }, el('button', { className: 'vr', ariaLabel: n, onclick: () => P('showAgain', i) }), el('div', { style: 'display:flex;gap:13px;align-items:center' }, el('div', { className: 'slot' }, picture(r.slot, r.piece)), el('div', { style: 'min-width:0' }, el('div', { className: 'name ' + r.rarity, textContent: n }), el('div', { className: 'm', style: 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis', textContent: base ?? '' }))), el('div', { className: 't', textContent: r.title }), el('div', { className: 'dls' }, l(u.damage, r.damage), l(u.survivalLabel, r.survival)), eq)), i + 1); };
  const newVersion = E.update?.phase === 'ready', noSpectre = b.spectre && !b.spectre.defined;
  return [el('div', { className: 'abs', style: 'left:52px;top:88px;width:660px' }, el('div', { className: 'me' }, portrait(b), el('div', { style: 'min-width:0' }, el('h1', { style: `overflow-wrap:anywhere;font-size:${name.length > 22 ? 30 : name.length > 14 ? 38 : 50}px`, textContent: name }), el('p', { style: 'font-size:19px;margin-top:8px;color:#c9bda6', textContent: `${E.cfg.name ? fill(u.level, b.level, classOf(b)) : fill(u.onlyLevel, b.level)}, ${age}` }))), el('div', { style: 'display:flex;gap:46px;margin-top:20px' }, d(u.damage, b.dps), d(u.survivalLabel, b.stats.TotalEHP)),
      ),
    el('div', { className: 'av abs reminder' }, el('div', {}, el('b', { textContent: fill(u.swapped, E.cfg.equipShortcut) }), el('span', { textContent: u.leveledUp })), el('div', { style: 'display:flex;gap:10px' }, bt(u.updateGear, startUpdate, 'pr pq'), bt(u.changeCharacter, () => { asking = true; render(); }, 'pq'))),
    el('div', { className: 'abs', style: 'left:640px;right:36px;top:76px;z-index:2' }, error(E.error), newVersion && el('div', { className: 'av' }, el('span', { textContent: fill(u.newVersion, E.update.version) }), bt(u.updateNow, () => P('updateNow'), 'pr pq')), noSpectre && el('div', { className: 'av' }, el('span', { textContent: u.spectreSub }), bt(u.choose, () => { go('Character'); query = ''; spectreAt = Math.max(0, b.spectre.gems.findIndex(g => !g.name)); render(); }, 'pq'))),
    el('div', { className: 'abs', style: 'left:36px;right:36px;top:422px;display:flex;align-items:center;gap:18px' }, el('h2', { textContent: u.recent }), el('span', { style: 'flex:1;height:1px;background:linear-gradient(90deg,#6f5a35,transparent)' }), bt([ic('eye'), u.chooseInfo], () => go('Info'), 'pq', { id: 'choose' })),
    el('div', { className: 'cards' }, E.recent.length ? E.recent.map(card) : el('div', { className: 'empty' }, el('span', { textContent: u.recentEmpty }), bt(u.example, () => P('example'), 'pq'))),
    el('div', { className: 'pe' }, toggle(u.display, E.cfg.enabled, v => A('enabled', v)), el('b', { textContent: E.cfg.enabled ? u.enabled : u.off }), E.cfg.enabled && el('span', { textContent: fill(u.howTo, hotkey()) }), el('span', { style: 'margin-left:auto' }, u.tabGuide + ': ', el('b', { textContent: guideName() ?? u.noGuide })))];
}
// ---------------------------------------------------------------- character and settings
const spectreLabel = i => E.build.spectre.gems.length > 1 ? `${u.spectreOne} ${i + 1}` : u.spectre;
const spectreDetail = d => [d.spirit && `${d.spirit} Spirit`, d.skills, d.place].filter(Boolean).join(' · ');
function characterScreen() {
  const b = E.build, c = E.cfg; if (b.spectre && !spectres) { spectres = []; P('spectres').then(l => { spectres = l ?? []; render(); }, () => { spectres = null; }); }
  const gems = b.spectre?.gems ?? [];
  // Spectre search: the list filters as the user types
  const finder = () => {
    const l = el('div', { className: 'list' }), adding = spectreAt === gems.length, pick = x => { query = null; A('spectre', adding ? { add: x.id } : { at: spectreAt, id: x.id }); }, found = () => { const p = query.toLowerCase().split(/\s+/).filter(Boolean); return (spectres ?? []).filter(x => !(adding && gems.some(g => g.kind === x.id)) && p.every(q => x.name.toLowerCase().includes(q))); };
    const fillList = () => { const r = found(); l.replaceChildren(...(r.length ? r.map(x => el('button', { onclick: () => pick(x) }, x.name, x.detail && el('small', { textContent: spectreDetail(x.detail) }))) : [el('p', { className: 'm', role: 'status', textContent: spectres?.length ? u.noneFound : T.calculating })])); };
    const i = el('input', { type: 'text', id: 'searchE', placeholder: u.search, ariaLabel: u.search, value: query, spellcheck: false, oninput: () => { query = i.value; fillList(); }, onkeydown: e => { if (e.key === 'Escape') { query = null; render(); } else if (e.key === 'Enter') { const r = found(); if (r[0]) pick(r[0]); } } }); fillList(); if (before !== 'Characterfalse' || !document.getElementById('searchE')) setTimeout(() => $('searchE')?.focus());
    return el('div', { className: 'finder' }, el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px' }, el('b', { textContent: adding ? u.spectreAdd : spectreLabel(spectreAt), style: 'font-weight:500;color:#e6dac1' }), bt(u.cancel, () => { query = null; render(); }, 'pq')), i, l);
  };
  const own = gems.filter(g => !g.planned).length, spectreRows = () => gems.map((g, i) => query !== null && spectreAt === i ? finder() : row(spectreLabel(i), el('div', { style: 'display:flex;gap:8px;align-items:center' }, bt([g.name ?? u.choice + '...', ic('magnifier')], () => { query = ''; spectreAt = i; render(); }, 'pq', { id: 'spectre' + i }), g.name && dropdown(fill(u.spectreCount, spectreLabel(i)), [[0, g.fixed ? u.spectreAuto : `${g.count} (${u.spectreAuto})`], ...Array.from({ length: 10 }, (_, n) => [n + 1, String(n + 1)])], g.fixed ? g.count : 0, v => A('spectre', { at: i, count: +v || null })), g.planned && bt([ic('close')], () => { query = null; A('spectre', { at: i, remove: true }); }, 'pq', { id: 'drop' + i, ariaLabel: fill(u.spectreRemove, g.name), title: fill(u.spectreRemove, g.name) })), !g.name ? u.spectreSub : i === own - 1 && gems.some(x => x.fixed || x.planned) && b.stats.SpiritUnreserved < 0 ? fill(u.spectreOver, Math.ceil(-b.stats.SpiritUnreserved)) : g.detail ? spectreDetail(g.detail) : i === own - 1 && u.spectreHint));
  return [column(u.tabCharacter, `${classOf(b)}, ${fill(u.level, b.level, b.className)}`, error(E.error), el('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' }, bt(u.updateGear, startUpdate, 'pr'), bt(u.changeCharacter, () => { asking = true; render(); }))),
    panel(u.calcT, el('div', {}, row(u.name, el('input', { type: 'text', id: 'name', maxLength: 40, ariaLabel: u.name, value: typedName ?? c.name, spellcheck: false, oninput: e => { typedName = e.target.value; }, onchange: e => { typedName = null; A('name', e.target.value.trim()); }, onkeydown: e => { if (e.key === 'Enter') e.target.blur(); } }), E.cfg.nameFrom === 'game' ? u.nameFromLog : u.nameHint), b.skills.length > 0 && row(u.skillLabel, dropdown(u.skillLabel, b.skills.map(h => [h.key, h.key === 'minions' ? u.minions : h.name]), b.mainSkill, v => A('mainSkill', v))),
      spectreRows(), own > 0 && gems.length - own < 5 && (query !== null && spectreAt === gems.length ? finder() : row(u.spectreMore, bt(u.spectreAdd, () => { query = ''; spectreAt = gems.length; render(); }, 'pq', { id: 'addSpectre' }), u.spectreMoreSub)), row(u.scenario, dropdown(u.scenario, [['boss', u.boss], ['maps', u.maps]], c.scenario, v => A('scenario', v)))))];
}
function healthCard() {
  const h = E.health, list = Object.entries(h).filter(([, v]) => v !== null), bad = list.filter(([, v]) => !v).map(([k]) => k), waiting = !list.length;
  const mark = v => el('span', { className: v === null ? 'z' : v ? 'v' : 'x' }, v === null ? '–' : ic(v ? 'ok' : 'warning'));
  return el('div', { className: 'health' }, el('h2', { textContent: u.healthT }), el('p', { className: bad.length ? 'x' : 'm', role: 'status', textContent: waiting ? T.calculating : bad.length ? u.healthBad : u.healthOk }),
    el('div', { className: 'checks' }, Object.keys(u.health).map(k => el('div', {}, mark(h[k]), el('span', { textContent: u.health[k] })))), bad.map(k => el('p', { className: 'm', textContent: u.healthFix[k] })),
    el('div', { style: 'display:flex;gap:10px;margin:16px 0 10px' }, bt([ic(reported ? 'ok' : 'copy'), reported ? u.reportDone : u.report], async () => { reported = !!await P('report'); render(); setTimeout(() => { reported = false; if (tab === 'Settings') render(); }, 6000); }, 'pr', { id: 'report' }), bt(u.reportOpen, () => P('issue'), 'pq')), el('p', { className: 'm', style: 'font-size:15px;line-height:1.35', textContent: u.reportNote }));
}
function settingsScreen() {
  const c = E.cfg, a = E.update;
  const at = a && bt(a.phase === 'ready' ? u.updateNow : a.phase === 'checking' ? u.checking : a.phase === 'downloading' ? fill(u.downloading, a.pct) : u.check, () => P(a.phase === 'ready' ? 'updateNow' : 'check'), 'pq' + (a.phase === 'ready' ? ' pr' : ''), { disabled: a.phase === 'checking' || a.phase === 'downloading' });
  const recordKey = k => () => { recording = recording === k ? null : k; keyError = false; render(); }, keyButton = (k, v) => bt(recording === k ? u.pressKeys : [v, ' · ', u.changeLabel], recordKey(k), 'pq' + (recording === k ? ' pr' : ''), { id: k }), hotkeys = el('div', { style: 'display:flex;gap:10px;flex:none' }, c.shortcut && !recording && bt(u.backToCtrl, () => A('shortcut', null), 'pq'), keyButton('shortcut', c.shortcut ?? 'Ctrl+C'));
  return [column(u.tabSettings, u.close, error(keyError ? u.shortcutInvalid : E.error), healthCard()), panel(null, el('div', {}, row(u.language, languagePicker()), !showSettings && row(u.chooseInfo, bt([ic('eye'), u.tabInfo], () => go('Info'), 'pq')), row(u.shortcut, hotkeys, c.shortcut ? u.shortcutSub : u.shortcutGame), row(u.equipShortcut, keyButton('equipShortcut', c.equipShortcut)), row(u.place, bt(E.moving ? u.moveDone : u.move, () => P('move', !E.moving), 'pq' + (E.moving ? ' pr' : ''))), row(u.display, toggle(u.display, c.enabled, v => A('enabled', v))), row(u.duration, el('div', { style: 'display:flex;gap:10px;flex:none' }, recording !== 'closeShortcut' && dropdown(u.duration, [5, 10, 15, 20, 30, 60, 0].map(s => [s, s ? `${s} ${u.seconds}` : u.untilClosed]), c.seconds, v => A('seconds', +v)), keyButton('closeShortcut', c.closeShortcut)), fill(u.closeSub, c.closeShortcut)), E.packaged && row(u.startup, toggle(u.startup, E.startup, v => A('startup', v))), row(`${u.version} ${E.version} Beta`, at, { up_to_date: u.upToDate, failed: u.failed }[a?.phase])), el('p', { className: 'm', style: 'font-size:15px;margin-top:auto' }, u.credits, ' ', link(u.madeBy, () => P('author'), 'author'), E.support && [' · ', link(u.support, () => P('support'), 'support')]))];
}
// ---------------------------------------------------------------- questions about the build
let C = null, wish = '', stuck = true;
// Only paragraphs, lists and bold, and always as text: nothing in an answer becomes part of the page
function written(t) {
  const bold = s => s.split(/\*\*(.+?)\*\*/g).map((x, i) => i % 2 ? el('b', { textContent: x }) : x), out = []; let l = null;
  for (const raw of t.split('\n')) { const s = raw.trim(), item = s.match(/^(?:[-*•]|(\d+)[.)])\s+(.*)/); if (item) { if (!l) out.push(l = el('ul')); l.append(el('li', {}, item[1] && item[1] + '. ', bold(item[2]))); } else { l = null; if (s) out.push(el('p', {}, bold(s.replace(/^#+\s+/, '')))); } }
  return out;
}
const talk = () => C.shown.length ? C.shown.map((m, i) => el('div', { className: 'say ' + m.who }, m.who === 'you' ? el('p', { textContent: m.text }) : written(m.text), m.cut && el('p', { className: 'm', textContent: u.askCut }), C.busy && C.doing && i === C.shown.length - 1 && el('div', { className: 'doing', role: 'status' }, el('span', { className: 'dot' }), u.askDoing[C.doing]))) : [el('p', { className: 'm', textContent: u.askStart }), el('div', { className: 'gl' }, Object.values(u.askReady).map(q => bt(q, () => ask(q))))];
async function ask(q) { if (C?.busy || !q.trim()) return; wish = ''; stuck = true; render(); if (!await P('chatAsk', q) && !wish) { wish = q; if (tab === 'Ask') render(); } }
// While the answer arrives only the conversation is drawn again, so the field keeps what is being written
function drawTalk() {
  const t = $('talk'); if (!t) return render(); t.replaceChildren(...talk()); if (stuck) t.scrollTop = t.scrollHeight;
}
function askScreen() {
  if (!C) { P('chat').then(c => { C = c; render(); }); return []; }
  if (!C.on) {
    const enter = other => P('chatLogin', other), first = C.email ? fill(u.askLoginAs, C.email) : u.askLogin;
    return [column(u.askT, u.askSub, error(C.error)), panel(u.askOn, el('p', { textContent: u.askHow }), C.signing ? el('div', { className: 'av waits', role: 'status' }, el('span', { className: 'dot' }), u.askSigning) : el('div', { className: 'gl' }, el('button', { className: 'gpt', id: 'login', textContent: first, onclick: () => enter(false) }), C.email && bt(u.askOther, () => enter(true), 'pq')), C.signing && el('div', {}, bt(u.askCancel, () => P('chatCancel'), 'pq', { id: 'noLogin' })), el('p', { textContent: u.askNeeds }), el('p', { className: 'm', style: 'font-size:16px;line-height:1.35', textContent: u.askPrivacy }))];
  }
  const t = el('div', { id: 'talk', onscroll: () => { stuck = t.scrollTop + t.clientHeight >= t.scrollHeight - 30; } }, talk());
  const send = bt(C.busy ? u.askStop : u.askSend, () => C.busy ? P('chatStop') : ask(wish), C.busy ? '' : 'pr', { id: 'send', style: 'height:62px', disabled: !C.busy && !wish.trim() });
  const f = el('textarea', { id: 'ask', ariaLabel: u.askHint, placeholder: u.askHint, maxLength: 20000, value: wish, oninput: () => { wish = f.value; if (!C.busy) send.disabled = !wish.trim(); }, onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!C.busy) ask(wish); } } });
  requestAnimationFrame(() => { if (stuck) t.scrollTop = t.scrollHeight; });
  const hello = C.welcome && el('div', { id: 'question', role: 'dialog', ariaModal: 'true', ariaLabel: u.askWelcomeT }, el('div', { className: 'pn' }, el('div', { className: 'den' }, el('h2', { textContent: u.askWelcomeT }), el('p', { textContent: u.askWelcome }), el('div', { style: 'display:flex;gap:10px;justify-content:flex-end' }, bt(u.askUsage, () => P('chatUsage')), bt(u.askGotIt, () => P('chatWelcome'), 'pr', { id: 'gotIt' })))));
  return [column(u.askT, u.askSub, error(C.error), C.models.length > 0 && row(u.askModel, dropdown(u.askModel, C.models, C.model, v => { C.model = v; A('chatModel', v); })), el('p', { className: 'm', style: 'margin:12px 0 4px', textContent: u.askUsing }), C.email && el('p', { className: 'm', style: 'margin:0 0 16px;font-size:15px;overflow:hidden;text-overflow:ellipsis', textContent: C.email }), el('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' }, bt(u.askNew, () => { wish = ''; P('chatNew'); }, 'pq', { id: 'newChat' }), bt(u.askUsage, () => P('chatUsage'), 'pq'), bt(u.askOut, () => P('chatLogout'), 'pq', { id: 'signOut' }))),
    panel(null, t, el('div', { style: 'display:flex;gap:10px;flex:none' }, f, send)), hello];
}
window.app.chat(c => { const old = C; C = c; if (tab === 'Ask' && E?.status === 'ready') old && old.on === c.on && old.busy === c.busy && old.error === c.error && old.welcome === c.welcome && old.models.length === c.models.length && c.on && c.shown.length && old.shown.length ? drawTalk() : render(); });
// ---------------------------------------------------------------- frame
function question() {
  const dismiss = () => { asking = false; render(); }, b = E.build;
  return el('div', { id: 'question', role: 'dialog', ariaModal: 'true', ariaLabel: u.changeT, onkeydown: e => { if (e.key === 'Escape') dismiss(); } }, el('div', { className: 'pn' }, el('div', { className: 'den' }, el('h2', { textContent: u.changeT }), el('p', { textContent: fill(u.changeSub, E.cfg.name || classOf(b)) }), el('div', { style: 'display:flex;gap:10px;justify-content:flex-end' }, bt(u.cancel, dismiss, '', { id: 'no' }), bt(u.changeYes, () => { asking = false; step = 1; pasted = ''; tab = 'Home'; P('forget'); }, 'pr')))));
}
function steps() {
  const nextButtons = step === 2 ? [bt(E.guide ? u.continueLabel : u.skip, () => { step = 3; tried = null; P('preview'); render(); }, E.guide ? 'pr' : '')] : step === 3 ? [bt(u.back, () => { step = 2; render(); }), bt(u.finish, () => { tab = 'Home'; A('setupDone', true); }, 'pr')] : [];
  return el('div', { className: 'steps' }, [u.step1, u.step2, u.step3].map((t, i) => el('span', { className: i + 1 === step ? 'on' : '', textContent: t })), el('span', { style: 'margin-left:auto;display:flex;gap:10px' }, nextButtons));
}
function render() {
  T = E.texts; u = T.ui; document.documentElement.lang = E.cfg.language === 'pt' ? 'pt-BR' : 'en';
  const empty = E.status === 'empty', settingUp = empty || !E.cfg.setupDone, reading = E.status === 'reading';
  if (!settingUp) showSettings = false;
  if (empty) step = 1; else if (settingUp && step === 1 && !reading) step = 2;
  const name = reading ? 'reading' : settingUp && showSettings ? 'settings' : settingUp ? 'p' + step + (step === 1 ? source : '') : updating ? 'connect' + source : tab + guideMode + (pickedPiece ?? '') + (tab === 'Guide' ? guideView : tab === 'Compare' ? compView : '');
  const waits = !reading && source !== 'pob' && (settingUp ? step === 1 && !showSettings : updating); if (waits !== waited) P('wait', waited = waits);
  const screens = { Home: homeScreen, Character: characterScreen, Guide: guideScreen, Compare: compareScreen, Ask: askScreen, Info: infoScreen, Settings: settingsScreen };
  const body = reading ? [el('div', { className: 'abs', style: 'left:52px;top:300px;width:600px' }, el('h1', { className: 'k', role: 'status', textContent: u.reading }))] : settingUp && showSettings ? [...settingsScreen(), el('div', { className: 'steps' }, bt(u.back, () => { showSettings = false; recording = null; P('clearErrors'); render(); }, 'pr'))] : settingUp ? [...(step === 1 ? connect() : step === 2 ? [column(u.tabGuide, u.guideSub, guideMode ? guideBack() : guideButtons(), guideSource()), E.guide && !guideMode ? guideItems() : guideForm()] : tryScreen()), steps()] : updating ? [...connect(), el('div', { className: 'steps' }, bt(u.back, () => { updating = false; P('clearErrors'); render(); }, 'pq'))] : screens[tab]();
  const caret = /^(name|ask)$/.test(document.activeElement?.id) ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null, focus = document.activeElement?.id || document.activeElement?.dataset?.op, scroll = document.querySelector('.panel .den')?.scrollTop;
  $('m').className = name === before ? '' : 'enter'; $('m').replaceChildren(...body.flat().filter(Boolean)); if (asking) $('m').append(question());
  document.body.className = reading || (!settingUp && !updating && tab === 'Home') ? 'cover' : 'side';
  $('topbar').inert = asking; $('topbar').replaceChildren(el('div', { className: 'mark' }, ic('mark'), 'PoE2 Overlay'), el('nav', { className: 'tabs' }, !settingUp && ['Home', 'Character', 'Guide', 'Compare', 'Ask', 'Info', 'Settings'].map(a => { const b = el('button', { className: a === tab && !updating ? 'on' : '', textContent: u['tab' + a], disabled: reading, onclick: () => go(a) }); b.dataset.tab = a; if (a === tab) b.setAttribute('aria-current', 'page'); return b; })), el('div', { className: 'win' }, settingUp && !reading && !showSettings && [bt(u.tabSettings, () => { showSettings = true; render(); }, 'pq', { id: 'showSettings' }), languagePicker()], el('button', { ariaLabel: u.minimize, onclick: () => P('minimize') }, ic('minus')), el('button', { ariaLabel: u.closeWindow, onclick: () => P('close') }, ic('close'))));
  if (name === before) { (focus && ($(focus) ?? document.querySelector(`[data-op="${focus}"]`)))?.focus?.(); if (caret) $(focus)?.setSelectionRange(...caret); const d = document.querySelector('.panel .den'); if (d && scroll) d.scrollTop = scroll; }
  const pv = document.querySelector('#preview .pn'); if (pv) fit(pv, 590);
  if (asking) $('no').focus(); before = name;
}
// The animation stops when the window loses focus: the game keeps the graphics card
const playArt = () => { const v = $('art'); !calm && document.hasFocus() && !document.hidden ? v.play().catch(() => {}) : v.pause(); };
for (const [o, e] of [[window, 'focus'], [window, 'blur'], [document, 'visibilitychange']]) o.addEventListener(e, playArt);
// While something is measured in the background only a counter changes: drawing the whole screen again would close an open list
const still = s => JSON.stringify({ ...s, gemsDone: null, advice: s.advice?.total ? 0 : s.advice, comp: s.comp?.total ? 0 : s.comp, update: s.update?.phase === 'downloading' && tab !== 'Settings' && !showSettings ? 0 : s.update });
const gemStep = () => u.gemsWait + (E.gemsDone ? ` ${fill(u.gemsStep, E.gemsDone.done, E.gemsDone.total)}` : '');
window.app.state(e => {
  if (E && tab !== 'Compare' && still(e) === still(E)) { E = e; const c = $('gemStep'); if (c) c.textContent = gemStep(); return; }
  if (E?.status === 'reading' && e.status === 'ready' && !e.error) { updating = false; pasted = ''; }
  if (e.savedPage && !E?.savedPage) pasted = '';
  if (e.recent[0] && e.recent[0].name !== E?.recent[0]?.name) tried = names(e.recent[0])[0];
  const asks = !e.sample && !e.recent[0] && e.status === 'ready' && (E?.sample || E?.status === 'reading') && (tab === 'Info' || step === 3);
  if (!e.comp?.places) pickedPiece = null;
  E = e; render(); if (asks) P('preview'); if (tab === 'Compare' && compView === 'guide' && !e.comp && e.guide && e.status === 'ready') P('compare');
});
// Recording the shortcut: the next key combination pressed is used
const KEY_NAMES = { Insert: 'Insert', Delete: 'Delete', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', Space: 'Space', NumpadAdd: 'numadd', NumpadSubtract: 'numsub', NumpadMultiply: 'nummult', NumpadDivide: 'numdiv', NumpadDecimal: 'numdec' };
document.addEventListener('keydown', e => {
  if (!recording) return; e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape') { recording = null; return render(); }
  if (/^(Control|Alt|AltGraph|Shift|Meta)$/.test(e.key)) return;
  const k = /^F\d+$/.test(e.code) ? e.code : e.code.match(/^(?:Key|Digit)(.)$/)?.[1] ?? (/^Numpad\d$/.test(e.code) ? 'num' + e.code.slice(-1) : KEY_NAMES[e.code]), a = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', k].filter(Boolean).join('+');
  keyError = !k || (/^([A-Z0-9]|Space)$/.test(k) && !e.ctrlKey && !e.altKey); if (keyError) return render();
  const which = recording; recording = null; A(which, a);
}, true);
window.app.goTo(a => { if (E?.status === 'ready' && E.cfg.setupDone && a === 'info') go('Info'); });
P('state').then(e => { E = e; render(); playArt(); });
