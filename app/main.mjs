import { app, BrowserWindow, globalShortcut, Tray, Menu, ipcMain, clipboard, safeStorage, shell, dialog, screen, nativeImage } from 'electron';
import { createRequire } from 'node:module';
import fs from 'node:fs'; import os from 'node:os'; import { createHash } from 'node:crypto';
import path from 'node:path';
import { Engine } from './core/engine.mjs';
import { importBuild, validate, pobBuilds, ninjaPage, copiedBuild, sameness, Failure } from './core/import.mjs';
import { evaluate, isItem } from './core/evaluate.mjs'; import { explain, hasReason } from './core/why.mjs';
import { OPTIONS, LEVELS, levelOf } from './core/details.mjs';
import { readGuide } from './core/guide.mjs'; import { originOf, pageOf, jumpPage, LONG, checksAlone, canCheck, changedPlaces, isDue } from './core/follow.mjs'; import { stored, put, remove, shortNames, MAX_GUIDES } from './core/guides.mjs';
import { nameInGame } from './core/game.mjs';
import { compare } from './core/compare.mjs'; import { advise } from './core/advice.mjs'; import { wantedDrops, dropKey, makeFilter, applyPick, changePick, validDrop, NO_PICK, newest, saveFilter, filterName, STYLES, COLORS } from './core/filter.mjs'; import { cleanSettings, cleanRecent } from './core/settings.mjs'; import { gemOrder } from './core/gems.mjs'; import { runeTexts, planRunes } from './core/runes.mjs'; import { stagesOf, planSkills, planTree } from './core/plan.mjs';
import { validShortcut, createShortcut, createNotifyKey, createCopyWatch, createGameInfo, createGameScreen, CLOSE_KEYS } from './core/shortcut.mjs';
import { readStats, portugueseStats, portugueseNames, measureLines, searchList } from './core/market.mjs'; import { isPortuguese } from './translation/pt.mjs';
import { WIDTH, CARD_POS, overlayCorner, positionOf } from './core/position.mjs';
import { createChat } from './core/chat.mjs'; import { createChatGPT, createSafeStore, fail, USAGE } from './core/chatgpt.mjs'; import { chatTools, characterText } from './core/chat-tools.mjs';
import { createUpdater } from './core/update.mjs';
import { createLog, buildReport } from './core/log.mjs';
import { migrate, OLD_HIDDEN } from './core/migrate.mjs';
import { TEXTS, forScreen } from './core/texts.mjs';

const require = createRequire(import.meta.url), HERE = import.meta.dirname;
if (process.env.POE2_OVERLAY_DATA) app.setPath('userData', process.env.POE2_OVERLAY_DATA); // tests
if (!app.requestSingleInstanceLock()) app.exit(0);
app.setAppUserModelId('app.poe2overlay');
let log = { add() {}, tail: () => [], clear() {} };
for (const k of ['uncaughtException', 'unhandledRejection']) process.on(k, e => log.add('CRASH', e instanceof Error ? e : String(e)));

// ------------------------------------------------------------ settings
const data = (...p) => path.join(app.getPath('userData'), ...p);
const DEFAULTS = { language: 'en', chatModel: null, shown: LEVELS.simple, setupDone: false, hints: 0, enabled: true, seconds: 10, scenario: 'boss', mainSkill: null, spectres: [], planned: [], source: null, when: null, noticed: false, name: '', nameFrom: null, page: null, lastCode: null, shortcut: null, equipShortcut: 'Alt+E', closeShortcut: null, pos: null, searchPos: null, marketEqual: false, marketLanguage: null, filterLevel: null, filterStyle: 'default', filterUnique: 'Purple', filterBase: 'Purple', filterPicks: {}, filterMade: null };
let cfg = { ...DEFAULTS }, build = null, guide = null, guides = [], recent = [], sample = null, guideError = null, savedPage = null, moving = false, waiting = false, comp = null, compN = 0, tree = null, advice = null, adviceKey = null, explaining = 0, undo = null, measuring = 0, status = 'empty', error = null, requestId = 0, updater = null, quitting = false, listed = new Set();
const readCfg = () => { cfg = cleanSettings(readJson('settings.json', {}), DEFAULTS); if (cfg.when == null) try { cfg.when = fs.statSync(data('character.xml')).mtimeMs; } catch {} if (!(cfg.language in TEXTS)) cfg.language = 'en'; cfg.shown = Array.isArray(cfg.shown) ? OPTIONS.filter(o => cfg.shown.includes(o)) : LEVELS.simple; cfg.closeShortcut ??= CLOSE_KEYS.find(k => k !== cfg.shortcut && k !== cfg.equipShortcut); ({ guides, guide } = stored(readJson('guides.json', []), readJson('guide.json', null))); recent = cleanRecent(readJson('recent.json', [])); };
const readJson = (n, d) => { try { return JSON.parse(fs.readFileSync(data(n), 'utf8')) ?? d; } catch { return d; } };
const write = (name, t) => { fs.mkdirSync(app.getPath('userData'), { recursive: true }); fs.writeFileSync(data(name + '.tmp'), t);
  for (let i = 0; ; i++) try { fs.renameSync(data(name + '.tmp'), data(name)); break; } catch (e) { if (i >= 15 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 40); } // an antivirus may hold the file for a moment
};
const LOGIN = { args: ['--hidden'] };
const saveCfg = () => write('settings.json', JSON.stringify(cfg, null, 1));
const secrets = () => [cfg.name, cfg.source?.file && path.basename(cfg.source.file, path.extname(cfg.source.file))];
const T = () => TEXTS[cfg.language];
const message = e => T().errors[e.code ?? String(e.message).match(/^[A-Z_0-9]+/)?.[0]] ?? T().errors.ENGINE;

// ------------------------------------------------------------ engine
const resources = app.isPackaged ? process.resourcesPath : path.join(HERE, '..', 'resources');
const engine = new Engine({ pob: path.join(resources, 'pob'), folder: app.isPackaged ? path.join(resources, 'engine') : path.join(HERE, 'engine'), koffi: require.resolve('koffi') });
let queue = Promise.resolve();
const enqueue = f => { const p = queue.then(f); queue = p.catch(() => {}); return p; };
const state = () => ({ status, saved: status === 'empty' && fs.existsSync(data('character.xml')), error, guideError, savedPage, moving, health, build, cfg, guide, guides: shortNames(guides.map(g => g.name)).map((name, i) => ({ id: guides[i].id, name })), guidesFull: guides.length >= MAX_GUIDES, guideCheck, guideAlone: checksAlone(guide?.source), guideSite: pageOf(guide)?.site ?? null, recent, sample, comp, advice, gemsDone, filterLevel: filterLevel(), filterPick: filterPick(), filterLooks: { styles: STYLES, colors: COLORS }, turn: compN, undo: !!undo, support: !!SUPPORT, pinned: pinned?.at ?? null, marketLanguage: marketLanguage(), options: OPTIONS, level: levelOf(cfg.shown), levels: Object.keys(LEVELS), texts: forScreen(T()), update: updater?.state ?? null, version: app.getVersion(), startup: app.isPackaged && app.getLoginItemSettings(LOGIN).openAtLogin, packaged: app.isPackaged });
const notify = () => { mainWindow?.webContents.send('state', state()); menu(); };

const invalidate = () => { sample = comp = tree = null; compN++; }; // what was measured is no longer valid
// Loads a build; only replaces the one in use if the new one works
const saveRecent = l => { recent = l; write('recent.json', JSON.stringify(l)); };
let loadN = 0; // a newer load, or changing the character, makes the one being read not count
async function load(xml, source, keep = false) {
  const n = ++loadN, before = build ? 'ready' : 'empty', className = build?.className, t0 = Date.now(); status = 'reading'; error = savedPage = null; notify();
  try {
    const choice = keep ? { mainSkill: cfg.mainSkill, spectres: cfg.spectres, planned: cfg.planned } : { mainSkill: null, spectres: [], planned: [] };
    const b = await enqueue(() => n === loadN ? engine.request('load', { xml, scenario: cfg.scenario, ...choice }) : null); if (n !== loadN) return; // the old ones in the queue are skipped
    build = b;
    Object.assign(cfg, { mainSkill: choice.mainSkill ? build.mainSkill : null, spectres: choice.spectres, planned: build.spectre ? choice.planned.filter(x => build.spectre.gems.some(g => g.planned && g.id === x.id)) : choice.planned });
    if (className && className !== build.className) Object.assign(cfg, { name: '', nameFrom: null, page: null }); // pasted another character
    if (source?.type === 'file' && (!cfg.name || cfg.source?.file !== source.file)) cfg.name = path.basename(source.file, path.extname(source.file)).slice(0, 40);
    if (source) { undo = null; write('character.xml', xml); cfg.source = source; cfg.when = Date.now(); if (source.type === 'code') cfg.lastCode = sameness(xml); }
    if (source || mustRecalc) saveRecent([]); mustRecalc = false; invalidate(); // the old verdicts were against other gear
    saveCfg(); watchBuild(); status = 'ready'; log.add('character', { class: build.className, ascendancy: build.ascendancy, level: build.level, skill: build.mainSkill, skills: build.skills.length, items: build.equippedCount, damage: build.dps, ms: Date.now() - t0 });
  } catch (e) {
    if (n !== loadN) return; log.add('ERROR character', e);
    status = before === 'ready' ? 'ready' : 'empty'; error = message(e);
    if (before === 'ready') await enqueue(() => engine.request('load', { xml: fs.readFileSync(data('character.xml'), 'utf8'), scenario: cfg.scenario, mainSkill: cfg.mainSkill, spectres: cfg.spectres, planned: cfg.planned })).then(b => { if (n === loadN) build = b; }, () => {});
    if (n !== loadN) return;
  }
  notify(); if (status === 'ready') { findName(); adviseSoon(); } checkUp();
}
// Character name: comes from the game's log, unless the user typed another one
async function findName() {
  if (!build || cfg.nameFrom === 'user') return; const b = build, n = await nameInGame(b, process.env.POE2_OVERLAY_LOG ? [process.env.POE2_OVERLAY_LOG] : undefined).catch(() => null);
  if (!n || b !== build || cfg.nameFrom === 'user') return;
  Object.assign(cfg, { name: n, nameFrom: 'game' }); saveCfg(); notify();
}
const reload = () => { let x; try { x = fs.readFileSync(data('character.xml'), 'utf8'); } catch { return; } return load(x, null, true); };
const connect = async text => { const p = ninjaPage(text); if (p) { Object.assign(cfg, { name: p.name, nameFrom: null, page: p.url }); error = null; savedPage = p.name; saveCfg(); return notify(); }
  try { error = savedPage = null; const xml = await importBuild(text); await load(xml, { type: 'code' }, true); } catch (e) { log.add('ERROR connect', e); error = message(e); notify(); } };
const connectFile = async (file, keep = true) => { let xml; try { xml = validate(fs.readFileSync(file, 'utf8')); } catch (e) { error = e instanceof Failure ? message(e) : T().errors.FILE; return notify(); } await load(xml, { type: 'file', file }, keep); };
let watched = null, mustRecalc = false;
// "I equipped this": puts the recent item in the stored build, without going through poe.ninja. The same shortcut undoes it.
async function swapXml(xml, n) { const b = await enqueue(() => { if (n !== loadN) throw new Error('STOPPED'); return engine.request('load', { xml, scenario: cfg.scenario, mainSkill: cfg.mainSkill, spectres: cfg.spectres, planned: cfg.planned }); }); if (n !== loadN) throw new Error('STOPPED'); build = b; write('character.xml', xml); invalidate(); adviseSoon(); }
async function equip(i = 0) {
  const r = recent[i]; if (status !== 'ready' || measuring || !r?.text || r.same || r.justEquipped) return;
  const n = loadN, xml = fs.readFileSync(data('character.xml'), 'utf8'), previous = { xml, recent, when: cfg.when }; measuring++; requestId++; // the reason still being measured stops here
  try {
    const next = (await enqueue(() => engine.request('equip', { text: r.text, slot: r.slot }))).xml; await swapXml(validate(next), n); // n: another character loaded since the key was pressed wins
    log.add('equipped', r.slot); undo = previous; cfg.when = Date.now(); saveCfg(); saveRecent([{ ...r, justEquipped: true }]); notify();
    display({ type: 'notice', color: 'good', title: T().equippedMsg(r.name.split(', ')[0]), sub: T().equippedMsgSub(cfg.equipShortcut) }, 5);
  } catch (e) { if (e.message === 'STOPPED' || n !== loadN) return; log.add('ERROR equip', e); await enqueue(() => engine.request('load', { xml, scenario: cfg.scenario, mainSkill: cfg.mainSkill, spectres: cfg.spectres, planned: cfg.planned })).then(b => { if (n === loadN) build = b; }, () => {}); if (n !== loadN) return; notify(); display({ type: 'notice', color: 'bad', title: T().equipFailed }, 5); } finally { measuring--; }
}
async function unequip() {
  while (measuring) await new Promise(r => setTimeout(r, 50)); // an item still being measured finishes first
  if (!undo || measuring) return; const d = undo, n = loadN; measuring++;
  try { await swapXml(d.xml, n); undo = null; cfg.when = d.when; saveCfg(); saveRecent(d.recent); notify(); display({ type: 'notice', title: T().undone }, 4); } catch (e) { if (e.message === 'STOPPED' || n !== loadN) return; log.add('ERROR undo', e); error = message(e); notify(); } finally { measuring--; }
}
let pressed = false, inHand = null; // inHand: the item copied last
async function equipPressed() {
  if (pressed) return;
  if (!measuring) return undo && recent[0]?.justEquipped ? unequip() : equip(0);
  pressed = true; const old = recent[0], text = inHand; // pressed while the item is still being measured: waits for it, and never takes the one before it or another one copied since
  try { while (measuring && text === inHand) await new Promise(r => setTimeout(r, 50)); if (text && text === inHand && recent[0] !== old) await equip(0); } finally { pressed = false; }
}
async function compareGuide() {
  if (status !== 'ready' || (comp && !comp.failed) || !guide?.items?.length) return; const n = compN; asked++; // someone is waiting for this one
  comp = { done: 0, total: guide.items.length }; notify();
  try {
    const r = await compare(async (op, d) => { while (measuring || explaining || seeking) await new Promise(r => setTimeout(r, 100)); return enqueue(() => { if (n !== compN) throw new Error('STOPPED'); return engine.request(op, d); }); }, guide, cfg.language, (done, total) => { if (n !== compN) return false; comp = { done, total }; notify(); });
    if (r && n === compN) { comp = r; notify(); }
  } catch (e) { if (n === compN) { log.add('ERROR compare', e); comp = { failed: true, places: [], improve: [] }; if (/^ENGINE/.test(e.message)) await enqueue(() => engine.request('load', { xml: fs.readFileSync(data('character.xml'), 'utf8'), scenario: cfg.scenario, mainSkill: cfg.mainSkill, spectres: cfg.spectres, planned: cfg.planned })).catch(() => {}); notify(); } } finally { asked--; }
}
// What to improve first: measured in the background, one line at a time and at low priority, so the game and the copied items go first. Kept until the character changes.
let adviceTimer = null, adviceN = 0, asked = 0, lastItem = 0; const slow = v => { try { os.setPriority(engine.p.pid, v ? os.constants.priority.PRIORITY_BELOW_NORMAL : os.constants.priority.PRIORITY_NORMAL); } catch {} };
function adviseSoon() {
  let xml; try { xml = fs.readFileSync(data('character.xml'), 'utf8'); } catch { return; }
  const key = createHash('sha1').update([xml, cfg.scenario, cfg.mainSkill, JSON.stringify([cfg.spectres, cfg.planned]), app.getVersion()].join('|')).digest('hex'); if (key === adviceKey && advice?.fix) return; // one cut short by a reload starts again
  adviceKey = key; const kept = readJson('advice.json', null); advice = kept?.key === key ? kept.advice : null; notify();
  adviceN++; clearTimeout(adviceTimer); if (!advice) adviceTimer = setTimeout(() => findAdvice(key), 1500);
}
async function findAdvice(key) {
  const n = adviceN, current = () => n === adviceN && key === adviceKey && status === 'ready', b = build; if (!current()) return; const t0 = Date.now(); advice = { done: 0, total: 1 }; notify();
  try {
    const r = await advise(async (op, d) => { while (measuring || explaining || asked || Date.now() - lastItem < 5000) await new Promise(r => setTimeout(r, 200)); return enqueue(async () => { if (!current()) throw new Error('STOPPED'); slow(true); try { return await engine.request(op, d); } finally { slow(false); } }); }, b, (done, total) => { if (!current()) return false; if (done !== advice?.done) { advice = { done, total }; notify(); } });
    if (r && current()) { advice = r; write('advice.json', JSON.stringify({ key, advice })); log.add('advice', { ms: Date.now() - t0, damage: r.damage.length, survival: r.survival.length }); notify(); }
  } catch (e) { if (e.message !== 'STOPPED') { log.add('ERROR advice', e); if (n === adviceN) advice = { failed: true }; if (/^ENGINE/.test(e.message)) await enqueue(() => engine.request('load', { xml: fs.readFileSync(data('character.xml'), 'utf8'), scenario: cfg.scenario, mainSkill: cfg.mainSkill, spectres: cfg.spectres, planned: cfg.planned })).catch(() => {}); notify(); } }
}
// Market search: what to look for in the game's Market to find an item like the guide's
const SUPPORT = null; // address of the page for donations; the link shows up once there is one
const marketLanguage = () => cfg.marketLanguage ?? cfg.language; // the game's, known from the last item copied
let stats = null, ptNames = null, measuredLines = new Map(), cards = new Map(), seeking = null, pinned = null, cardShown = false;
// One search at a time: measuring is a sequence of steps, and two of them would cancel each other. Opening another item stops the one before
function linesOf(k, n, i) {
  if (seeking?.k === k) return seeking.lines; const before = seeking?.lines.catch(() => {}), me = seeking = { k };
  const ask = async (op, d) => { while (measuring || explaining) await new Promise(r => setTimeout(r, 100)); return enqueue(() => { if (n !== compN || seeking !== me) throw new Error('STOPPED'); return engine.request(op, d); }); };
  return me.lines = (async () => { asked++; try { await before; return await measureLines(ask, i); } finally { asked--; if (seeking === me) seeking = null; } })();
}
async function search(at) {
  const g = guide, i = g?.items[at]; if (!i || status !== 'ready') return null; const n = compN, k = `${n}|${g.id}|${at}`;
  try {
    stats ??= readStats(path.join(resources, 'pob', 'Data', 'TradeSiteStats.lua')); const pt = marketLanguage() === 'pt'; if (pt) ptNames ??= (d => ({ stats: portugueseStats(d.stats), items: portugueseNames(d.items) }))(JSON.parse(fs.readFileSync(path.join(HERE, 'translation', 'pt.json'), 'utf8')));
    let lines = measuredLines.get(k);
    if (!lines) {
      lines = await linesOf(k, n, i); for (const x of measuredLines.keys()) if (!x.startsWith(n + '|')) measuredLines.delete(x);
      if (!lines.length || lines.some(x => x.score != null)) measuredLines.set(k, lines); // one that couldn't be measured is tried again next time
    }
    const name = i.name.split(',')[0].trim(), base = i.base ?? (i.unique ? null : i.name.split(', ')[1] ?? null), say = (x, u = '') => pt && x ? ptNames.items.get(u + x) ?? x : x;
    const c = { type: 'search', key: k, at, slot: i.place, piece: i.piece ?? null, unique: i.unique, name: i.unique ? say(name, 'u:') : name, base: say(base), equal: cfg.marketEqual, ...searchList(i, lines, stats, { equal: cfg.marketEqual, pt: pt ? ptNames.stats : null }) };
    cards.delete(k); cards.set(k, c); if (cards.size > 30) cards.delete(cards.keys().next().value); if (pinned?.key === k) { pinned = c; if (cardShown) display(c, 0); } return c;
  } catch (e) { if (e.message === 'STOPPED') return null; log.add('ERROR market', e); if (/^ENGINE/.test(e.message)) await reload(); return { failed: true }; }
}
function copyFrom(c, n) { // one name at a time, only from the list the app made. Nothing is sent to the game
  const t = n === 'name' ? c?.unique && c.name : n === 'base' ? c?.base : c?.lines[n]?.copy; if (!t) return false; clipboard.writeText(t); copies.skip(); return true;
}
function pin(yes, k) { const c = cards.get(k); if (yes && c) { pinned = c; display(c, 0); } else { pinned = null; if (cardShown) hide(); } notify(); }
// Loot filter: what would be highlighted, and making it when the user asks
const drops = async () => { const g = guide; if (!g || status !== 'ready') return null; const name = i => String(i.name).split(',')[0].trim(); const { bases } = await enqueue(() => engine.request('bases', { items: g.items.map(i => ({ name: name(i), base: i.base ?? undefined, unique: !!i.unique })) })), { items: worn } = await enqueue(() => engine.request('wornItems')); return wantedDrops(g.items, worn, bases); };
const filterLevel = () => cfg.filterLevel ?? (build?.level >= 65 ? 2 : 1), filterFolder = () => process.env.POE2_OVERLAY_FILTERS ?? path.join(app.getPath('documents'), 'My Games', 'Path of Exile 2');
const filterPick = () => cfg.filterPicks[guide?.id] ?? NO_PICK; // each guide has its own
function pickDrop(x) {
  if (!guide || !validDrop(x)) return; const p = changePick(filterPick(), { name: x.name, base: x.base, guide: x.guide === true }); if (p.add.length > 100 || p.off.length > 200) return;
  cfg.filterPicks = { ...Object.fromEntries(Object.entries(cfg.filterPicks).filter(([id]) => guides.some(g => g.id === id))), [guide.id]: p }; saveCfg(); notify();
}
async function createFilter() {
  try { const pick = filterPick(), all = await drops(); if (!all) return { error: T().errors.NO_BUILD }; const d = applyPick(all, pick); const level = filterLevel(), title = filterName(build, level), { filterStyle: style, filterUnique: unique, filterBase: base } = cfg, { text, version } = makeFilter(await newest(filterFolder(), level, style), d, { unique, base }), name = saveFilter(filterFolder(), text, title); cfg.filterMade = { name, version, level, style, unique, base, pick, has: [...d.uniques, ...d.rares].map(dropKey).sort(), when: Date.now() }; saveCfg(); log.add('filter', { version, level, style, uniques: d.uniques.length, bases: d.rares.length }); notify(); return { name }; }
  catch (e) { log.add('ERROR filter', e); return { error: message(e) }; }
}
// Which missing gem comes first: asked by the Skills screen, one gem at a time, so a copied item never waits for it
let orderN = 0, gemsDone = null;
async function order(skills) {
  if (status !== 'ready' || !Array.isArray(skills)) return null; gemsDone = null; asked++; const n = ++orderN, b = build, current = () => n === orderN && b === build && status === 'ready';
  try {
    return await gemOrder(async (op, d) => { while (measuring || explaining || seeking) await new Promise(r => setTimeout(r, 100)); return enqueue(() => { if (!current()) throw new Error('STOPPED'); return engine.request(op, d); }); }, b, skills, (done, total) => { if (!current()) return false; gemsDone = { done, total }; notify(); });
  } catch (e) { if (e.message === 'STOPPED') return null; log.add('ERROR gems', e); if (/^ENGINE/.test(e.message)) await enqueue(() => engine.request('load', { xml: fs.readFileSync(data('character.xml'), 'utf8'), scenario: cfg.scenario, mainSkill: cfg.mainSkill, spectres: cfg.spectres, planned: cfg.planned })).catch(() => {}); return { failed: true }; } finally { asked--; }
}
// The guide's skills and passive tree beside the character's
async function follow() {
  const g = guide; if (!g || status !== 'ready') return null; if (!g.skills && !g.passives) return { old: true };
  tree ??= enqueue(() => engine.request('tree')).catch(e => { tree = null; throw e; }); const { nodes } = await tree, skills = g.skills ?? [], ids = [...new Set(skills.flatMap(s => [s.id, ...s.supports.map(x => x.id)]))];
  const { names, unlocks, mine } = await enqueue(() => engine.request('gems', { ids })), byId = new Map(ids.map((k, i) => [k, names[i]])), unlockAt = new Map(ids.map((k, i) => [k, unlocks[i]])), nameOf = k => byId.get(k) || k.replace(/^(Skill|Support)Gem/, '').replace(/([a-z])([A-Z])/g, '$1 $2');
  const { stages, now } = stagesOf(skills, build.level);
  return { nodes, level: build.level, plan: planTree(g.passives ?? [], nodes, build.level), stages: stages.map(s => ({ ...s, skills: planSkills(s.skills, mine, nameOf, k => unlockAt.get(k)) })), now };
}
// The runes of the guide's items, and which ones are already in the character's
async function runes() {
  const g = guide; if (!g || status !== 'ready') return null; const texts = g.items.map(runeTexts), list = v => Array.isArray(v) ? v : [];
  const { items } = await enqueue(() => engine.request('runes', { items: g.items.map((i, n) => ({ slot: i.place ?? i.slot, name: String(i.name).split(',')[0].trim(), base: i.base ?? undefined, unique: !!i.unique, texts: [...texts[n].said, ...texts[n].maybe] })) }));
  return { items: g.items.map((i, n) => { const { known, worn } = items[n], mine = worn && { ...worn, runes: list(worn.runes) }; return { place: i.place ?? i.slot, name: i.name, unique: !!i.unique, mine: mine ? { name: mine.name, sockets: mine.sockets } : null, runes: planRunes(texts[n], Object.fromEntries(list(known).map(k => [k.text, k])), mine) }; }) };
}
// Chat: the player signs in with ChatGPT in the browser, and what comes back is only used from here. The screens, the settings, the diary and the report never receive it
const chatPage = ok => `<!doctype html><meta charset="utf-8"><title>PoE2 Overlay</title><body style="background:#0b0c0d;color:#e6dac1;font:20px sans-serif;display:grid;place-items:center;height:90vh"><p>${ok ? T().ui.askBack : T().ui.askBackNo}</p>`;
const account = createChatGPT({ open: u => shell.openExternal(u), page: chatPage, store: createSafeStore({ safe: safeStorage, read: () => fs.readFileSync(data('chat-account'), 'utf8'), write: t => write('chat-account', t) }) });
fs.rmSync(data('chat-key'), { force: true }); // 0.24.0 kept an API key here
let loginError = null, chatTimer = null, chatModels = []; const lastModel = () => chatModels.some(([id]) => id === cfg.chatModel) ? cfg.chatModel : chatModels[0]?.[0];
const loadModels = async () => { if (!chatModels.length) { chatModels = await account.models(); if (!chatModels.length) throw fail('AI_DENIED', 'no models'); sendChat(); } };
// What the chat measures waits for the copied items, and stops if the character changes
async function chatRequest(op, d) {
  if (op === 'tree') return tree ??= enqueue(() => engine.request('tree')).catch(e => { tree = null; throw e; });
  const n = loadN, b = build; while (measuring || explaining || seeking) await new Promise(r => setTimeout(r, 100));
  return enqueue(() => { if (n !== loadN || b !== build || status !== 'ready') throw new Error('STOPPED'); return engine.request(op, d); }).catch(async e => { if (/^ENGINE/.test(e.message)) await reload(); throw e; });
}
const noteChat = e => log.add('ERROR chat', e.forModel ?? ([e.code, e.status, e.detail, e.request].filter(Boolean).join(' ') || e)); // never what was asked or answered
const chat = createChat({ ai: account, model: async () => { await loadModels(); return lastModel(); }, onChange: () => { chatTimer ??= setTimeout(sendChat, 60); }, onError: noteChat,
  snapshot: () => characterText({ request: chatRequest, build, scenario: cfg.scenario }),
  tools: chatTools({ request: chatRequest, build: () => build, guide: () => guide, recent: () => recent, advice: () => advice, follow, runes }) });
const chatState = () => { const c = chat.state(), e = loginError ?? c.error; return { ...c, error: e && (T().errors[e] ?? T().errors.AI_BUSY), on: account.on(), signing: account.busy(), email: account.email(), welcome: account.on() && !account.welcomed(), models: chatModels, model: lastModel() ?? null }; };
const sendChat = () => { clearTimeout(chatTimer); chatTimer = null; mainWindow?.webContents.send('chat', chatState()); };
async function chatLogin(other) {
  loginError = null; chat.clearError(); const p = account.login(other === true); sendChat();
  try { await p; chatModels = []; chat.clear(); log.add('chat on'); await loadModels(); mainWindow?.show(); return true; } catch (e) { if (e.code !== 'AI_STOPPED') { loginError = e.code ?? 'AI_BUSY'; noteChat(e); } return false; } finally { sendChat(); }
}
async function chatLogout() { chat.clear(); chatModels = []; loginError = null; const p = account.logout(); sendChat(); log.add('chat off'); if (!await p) loginError = 'AI_LOGOUT'; sendChat(); }
const askChat = async t => { if (status !== 'ready') return false; asked++; try { return await chat.ask(t); } finally { asked--; } }; // the background list of improvements waits
async function forget() { // "Change character": deletes only what the app stored about it
  cfg = { ...cfg, lastCode: null, mainSkill: null, spectres: [], planned: [], source: null, when: null, setupDone: false, name: '', nameFrom: null, page: null }; watchBuild(); saveCfg(); saveRecent([]);
  loadN++; adviceN++; engine.forget(); adviceKey = advice = null; clearTimeout(adviceTimer); fs.rmSync(data('character.xml'), { force: true }); log.clear(); chat.clear(); if (pinned) pin(false); cards.clear(); build = error = undo = null; invalidate(); status = 'empty'; requestId++; notify();
}
const saveGuides = () => { write('guides.json', JSON.stringify(guides)); if (guide) write('guide.json', JSON.stringify(guide)); else fs.rmSync(data('guide.json'), { force: true }); };
// A build saved by PoB2 has no name of its own: the file's name tells the variations apart
const readFrom = async (text, source) => { const g = await readGuide(text); if (source.type === 'file' && /\.xml$/i.test(source.file)) g.name = path.basename(source.file).slice(0, -4).slice(0, 80); return { ...g, source, checked: Date.now() }; };
const readGuideFile = file => { if (fs.statSync(file).size >= 5e6) throw new Error('TOO_BIG'); return fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '') || '{'; };
// Adds guides, or replaces the one in use. The first one added becomes the one in use.
async function setGuides(l, replacing = false) {
  guideError = guideCheck = null; const id = replacing ? guide?.id : null; let first = null;
  for (const [text, source] of l) try {
    const g = await readFrom(text(), source); await tagTypes(g);
    const r = put(guides, g, first ? null : id); if (!r) throw new Failure('GUIDES_FULL'); guides = r.guides; first ??= r.guide;
  } catch (e) { log.add('ERROR guide', e); guideError = message(e); }
  if (first) { guide = guides.find(g => g.id === first.id); saveGuides(); watchGuides(); invalidate(); } notify(); return !!first && !guideError;
}
function useGuide(id) { const g = guides.find(x => x.id === id); if (!g || g === guide) return; guide = g; guideCheck = null; saveGuides(); invalidate(); notify(); }
async function openGuidePage() {
  const p = pageOf(guide); if (!p) return; if (p.url.length <= LONG) return shell.openExternal(p.url);
  write('open-build.html', jumpPage(p.url)); const e = await shell.openPath(data('open-build.html')); if (e) log.add('ERROR guide page', e);
}
function removeGuide() { if (!guide) return; const { [guide.id]: _, ...picks } = cfg.filterPicks; cfg.filterPicks = picks; saveCfg(); ({ guides, guide } = remove(guides, guide.id)); guideError = guideCheck = null; saveGuides(); watchGuides(); invalidate(); notify(); }
// A guide may change where it came from: reads it again and says which pieces are different. If anything goes wrong, the stored copy stays.
let guideCheck = null, guideQueue = Promise.resolve(); const followed = new Map();
const checkGuide = (id, byHand = false) => guideQueue = guideQueue.then(() => readAgain(id, byHand));
async function readAgain(id, byHand) {
  const old = guides.find(g => g.id === id), s = old?.source; if (!canCheck(s) || (!byHand && !checksAlone(s))) return;
  const says = x => { if (byHand && guide?.id === id) { guideCheck = x; notify(); } }; says('checking');
  try {
    const g = { ...await readFrom(s.type === 'file' ? readGuideFile(s.file) : s.url, s), id, changed: old.changed }; await tagTypes(g);
    if (!guides.includes(old)) return says(null); // replaced or removed meanwhile
    if (!g.items.length && old.items.length) throw new Error('EMPTY_GUIDE');
    const places = changedPlaces(old.items, g.items); if (places.length) g.changed = { when: Date.now(), places };
    const used = guide === old, what = x => JSON.stringify([x.name, x.items, x.skills, x.passives]), other = what(g) !== what(old); guides = guides.map(x => x === old ? g : x); if (used) { guide = g; if (other) invalidate(); } saveGuides(); says('done'); notify();
    if (places.length) { log.add('guide updated', places.length); const l = T().list(places.map(p => (T().slotNames[p] ?? p).replace(/^(o|a|os|as|um|uma|your) /, ''))).replace(/^./, c => c.toUpperCase()); if (!showing && !measuring) display({ type: 'notice', color: 'good', title: T().guideUpdated, sub: guides.length > 1 ? `${shortNames(guides.map(x => x.name))[guides.indexOf(g)]}: ${l}` : l }, 6); }
  } catch (e) { log.add('ERROR guide check', e); says('failed'); }
}
function watchGuides() { // files are followed all the time; links once a day
  const files = new Set(guides.filter(g => g.source?.type === 'file').map(g => g.source.file));
  for (const [f, moved] of followed) if (!files.has(f)) { fs.unwatchFile(f, moved); followed.delete(f); }
  for (const f of files) if (!followed.has(f)) { const moved = (a, b) => { if (a.mtimeMs && a.mtimeMs !== b.mtimeMs) setTimeout(() => { for (const g of guides) if (g.source?.file === f) checkGuide(g.id); }, 500); }; followed.set(f, moved); fs.watchFile(f, { interval: 2000 }, moved); }
}
async function tagTypes(g) { // type of each guide item, to pick its picture
  const l = g?.items?.filter(i => i.piece === undefined) ?? []; if (!l.length) return;
  try { const { types, isBase } = await enqueue(() => engine.request('types', { bases: l.map(i => i.base ?? i.name.split(', ')[1] ?? i.name.replace(/\s*\(.*\)$/, '')) })); l.forEach((i, n) => { i.piece = types[n] || null; if (i.listed && isBase[n]) i.unique = false; }); if (guides.includes(g)) saveGuides(); } catch {} // without the type, the slot's picture is used
}
async function prepareSample() { // options preview: a real item, measured on the user's character
  if (status !== 'ready') return null;
  if (!sample) { const n = compN, r = await enqueue(() => evaluate(engine, EXAMPLE, cfg.language, guide, cfg.shown.includes('others'))).catch(() => null); if (n === compN) sample = r; } notify();
}
function watchBuild() { // build saved in PoB2: follows the file
  const next = cfg.source?.type === 'file' ? cfg.source.file : null;
  if (next === watched) return;
  if (watched) fs.unwatchFile(watched, buildMoved);
  watched = next;
  if (next) fs.watchFile(next, { interval: 2000 }, buildMoved);
}
const buildMoved = (a, b) => { if (a.mtimeMs && a.mtimeMs !== b.mtimeMs) setTimeout(() => watched && connectFile(watched), 500); };

// ------------------------------------------------------------ copied item
async function item(text, example = false) {
  if (!example) { const l = isPortuguese(text) ? 'pt' : 'en'; if (l !== marketLanguage()) { cfg.marketLanguage = l; saveCfg(); } }
  const n = ++requestId, t0 = Date.now(); inHand = text; // copying the same one twice keeps the Alt+E already pressed
  if (status === 'empty') return display({ type: 'notice', title: T().errors.NO_BUILD }, 5);
  display({ type: 'calculating', title: T().calculating }, 60); measuring++;
  try {
    const r = await enqueue(() => n === requestId ? evaluate(engine, text, cfg.language, guide, cfg.shown.includes('others'), advice) : null); // only the last item matters
    if (!r || n !== requestId) return;
    if (r.same && undo && recent.some(x => x.justEquipped && x.name === r.name)) r.justEquipped = true; // looking at it again must not take Undo away
    const days = Math.floor((Date.now() - (cfg.when ?? Date.now())) / 864e5); if (days >= 2 && !example && r.slot && cfg.source?.type !== 'file') { r.warnings.push(T().oldCharacter(days)); (r.about ??= []).push(T().oldCharacter(days)); } // a file from PoB2 is followed by itself
    log.add('item', { slot: r.slot, verdict: r.title, damage: r.damage, survival: r.survival, leftOut: r.leftOut?.length || undefined, ms: Date.now() - t0 });
    const hint = !example && cfg.setupDone && cfg.hints < 5 && levelOf(cfg.shown) === 'simple'; if (hint) { cfg.hints++; saveCfg(); }
    const whyWait = !example && hasReason(r), show = { ...r, hint, hotkey: example ? null : hotkeyFor(r) };
    display({ ...show, whyWait }, cfg.seconds);
    if (r.slot && !example) { saveRecent([r, ...recent.filter(x => x.name !== r.name)].slice(0, 4)); notify(); if (whyWait) why(r, show, n); }
  } catch (e) {
    log.add('ERROR item', e);
    if (/^ENGINE/.test(e.message)) { display({ type: 'notice', title: message(e) }, 5); if (status !== 'reading') await reload(); } // restarts the engine for the next item
    else if (n === requestId) display({ type: 'notice', title: message(e) }, 5);
  } finally { measuring--; if (!example) lastItem = Date.now(); }
}
// The reason arrives a little after the verdict; another item, or closing, drops it
async function why(r, show, n) {
  let l = []; explaining++; try { l = await explain((op, d) => enqueue(() => { if (n !== requestId || recent[0] !== r) throw new Error('STOPPED'); return engine.request(op, d); }), r, cfg.language); } catch (e) { if (e.message !== 'STOPPED') log.add('ERROR why', e); } finally { explaining--; }
  if (n !== requestId || recent[0] !== r) return;
  if (l.length) { r.why = l; saveRecent(recent); notify(); }
  if (noticeUp) return; // a notice came after the verdict: the reason stays in the list and doesn't cover it
  const left = hideAt - Date.now(); if (showing && l.length && left > 0 && left < 5000) hideIn(5000); // time to read it
  if (showing && !cardShown) overlay.webContents.send('result', { ...show, why: l, update: true, closeKey: closeKey.held() ? cfg.closeShortcut : null }, forScreen(T()), cfg.shown);
}
const hotkeyFor = r => r.slot && !r.same && !r.justEquipped && r.color !== 'bad' ? cfg.equipShortcut : null;
let seq = null, copies = null, shortcut = null, equipKey = null, closeKey = null, showing = false;
const noItem = () => gameIsAdmin() ? tellAdmin() : display({ type: 'notice', title: T().noItem }, 3);
let gameInfo = null, toldAdmin = false; const gameIsAdmin = () => { try { return !!gameInfo?.isAdmin(); } catch { return false; } }, gameWrote = () => { try { return !!gameInfo?.wroteClipboard(); } catch { return false; } };
const tellAdmin = () => { log.add('game runs as administrator'); display({ type: 'notice', color: 'mixed', title: T().gameAdmin, sub: T().gameAdminSub }, 12); };
const copyMissed = () => { if (toldAdmin || !cfg.enabled || cfg.shortcut || !gameIsAdmin()) return; toldAdmin = true; tellAdmin(); }; // said once
async function watchCopy() { // reads once, only right after the user copies by hand
  const how = copies.tick(waiting), here = cfg.enabled && (!cfg.shortcut || how === 'click'); if (!how || (!waiting && !here)) return; // with a custom shortcut, the app reads only when the user presses it, or clicks the Market's copy button: no shortcut works there
  let t; try { t = await clipboard.readText(); copyOk = true; } catch (e) { copyOk = false; log.add('ERROR clipboard', e); return; }
  if (typeof t !== 'string' || !t || t.length > (waiting ? 500000 : 20000)) return;
  if (waiting && await takeCopied(t)) return;
  if (here && isItem(t)) item(t);
}
// Only while the connect or update screen is open, which says so: a build code copied on poe.ninja goes straight in
const lastCode = () => { try { return cfg.lastCode ?? (cfg.source?.type === 'code' ? sameness(fs.readFileSync(data('character.xml'), 'utf8')) : null); } catch { return null; } };
async function takeCopied(t) {
  if (!cfg.page && t.length < 500 && ninjaPage(t)) { await connect(t); return true; }
  const c = copiedBuild(t); if (!c || status === 'reading') return !!c;
  if (build && c.className !== build.className) { error = T().errors.OTHER_CLASS; notify(); return true; } // probably someone else's build
  if (build && sameness(c.xml) === lastCode()) { // the site still has the old copy: keeps the character, with whatever was equipped since
    log.add('code copied: same as the last one'); error = T().errors.SAME_CODE; notify(); display({ type: 'notice', color: 'mixed', title: T().sameCode, sub: T().sameCodeSub }, 12); return true;
  }
  log.add('code copied'); await load(c.xml, { type: 'code' }, true);
  if (error) display({ type: 'notice', color: 'bad', title: T().notLoaded, sub: error }, 6); else display({ type: 'notice', color: 'good', title: T().loaded, sub: T().loadedSub(build) }, 6);
  return true;
}

// ------------------------------------------------------------ windows
let mainWindow, overlay, tray, hideTimer;
const web = { preload: path.join(HERE, 'ui', 'bridge.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false };
const icon = () => nativeImage.createFromPath(path.join(HERE, 'ui', 'icon.png'));
let reloads = 0;
function lockDown(w) {
  w.webContents.on('console-message', e => { if (e.level === 'error') log.add('ERROR screen', `${e.message} ${path.basename(e.sourceId ?? '')}:${e.lineNumber}`); });
  w.webContents.on('render-process-gone', (e, d) => { log.add('CRASH screen', d.reason); if (!quitting && reloads++ < 3) setTimeout(() => { if (w.isDestroyed()) return; const seen = w.isVisible(); w.webContents.once('did-finish-load', () => { if (seen && !w.isDestroyed()) { w.hide(); w.showInactive(); } }); w.webContents.reload(); }, 500); }); // hiding and showing makes Windows draw the reopened screen
 
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', e => e.preventDefault()); }
const size = () => { const a = screen.getPrimaryDisplay().workAreaSize, z = Math.min(1, a.width / 1220, a.height / 780); return { width: Math.round(1200 * z), height: Math.round(760 * z), z }; };
function open() {
  if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.show(); return mainWindow.focus(); }
  mainWindow = new BrowserWindow({ ...size(), resizable: false, maximizable: false, fullscreenable: false, frame: false, show: false, backgroundColor: '#08090b', title: 'PoE2 Overlay', icon: icon(), autoHideMenuBar: true, webPreferences: web });
  mainWindow.removeMenu(); lockDown(mainWindow); mainWindow.loadFile(path.join(HERE, 'ui', 'home.html'));
  mainWindow.webContents.on('did-finish-load', () => mainWindow?.webContents.setZoomFactor(size().z));
  mainWindow.once('ready-to-show', () => mainWindow?.show());
  mainWindow.on('closed', () => {
    mainWindow = null; waiting = false; move(false);
    if (!quitting && !cfg.noticed && status === 'ready') { cfg.noticed = true; saveCfg(); tray.displayBalloon({ title: T().tray.notice, content: T().tray.noticeSub.replace('{}', cfg.shortcut ?? 'Ctrl+C'), iconType: 'info' }); }
  });
}
function createOverlay() {
  overlay = new BrowserWindow({ width: 440, height: 300, show: false, frame: false, transparent: true, resizable: false, focusable: false, skipTaskbar: true, hasShadow: false, webPreferences: { ...web, backgroundThrottling: false } });
  overlay.setAlwaysOnTop(true, 'screen-saver'); overlay.setIgnoreMouseEvents(true); lockDown(overlay);
  return overlay.loadFile(path.join(HERE, 'ui', 'overlay.html'));
}
function display(r, seconds) {
  if (!overlay || overlay.isDestroyed() || moving) return;
  grabbed = null; noticeUp = r.type === 'notice'; cardShown = r.type === 'search'; overlay.setIgnoreMouseEvents(!cardShown); // only the search list has buttons
  showing = true; closeKey?.watch(true); const key = closeKey?.held() ? cfg.closeShortcut : null;
  overlay.webContents.send('result', { ...r, closeKey: key }, forScreen(T()), cfg.shown);
  clearTimeout(hideTimer); hideAt = 0; if (seconds || (!key && !cardShown)) hideIn((seconds || 60) * 1000); // 0: stays until closed, but never without a key that closes it
}
let hideAt = 0, noticeUp = false; function hideIn(ms) { clearTimeout(hideTimer); hideAt = Date.now() + ms; hideTimer = setTimeout(hide, ms); }
function hide() { if (pinned && !cardShown && !moving) return display(pinned, 0); // the list comes back after the verdict of an item copied from the Market
  if (cardShown) { cardShown = false; pinned = null; if (overlay && !overlay.isDestroyed()) overlay.setIgnoreMouseEvents(true); notify(); }
  grabbed = null; clearTimeout(hideTimer); showing = false; closeKey?.release(); if (overlay && !overlay.isDestroyed()) overlay.hide(); }
function closePressed() { if (!showing || moving) return; if (measuring) { requestId++; inHand = null; } hide(); } // closed while measuring: that verdict doesn't come back
// The overlay opens on the screen the game is on, wherever the app's window and the mouse are. Without the game, on the screen with the mouse
let gameScreen = null;
function gameArea() {
  try { const r = gameScreen?.(); if (r) return screen.getDisplayMatching(screen.screenToDipRect(null, r)).bounds; } catch {}
  return screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).bounds;
}
ipcMain.on('height', (e, h) => {
  if (e.sender !== overlay?.webContents || !(h > 0 && h < 2000)) return;
  const a = gameArea();
  if (!grabbed) overlay.setBounds({ ...overlayCorner(a, cardShown ? cfg.searchPos ?? CARD_POS : cfg.pos, Math.ceil(h)), width: WIDTH, height: Math.ceil(h) });
  if (!showing && !moving) return; // closed before it was drawn
  if (!overlay.isVisible()) overlay.showInactive();
  overlay.moveTop();
});
// Move: the frame accepts the mouse only while the user picks the place
function move(yes) {
  if (yes === moving || !overlay || overlay.isDestroyed()) return; if (yes) { pinned = null; cardShown = false; }
  clearTimeout(hideTimer); moving = yes; overlay.setIgnoreMouseEvents(!yes);
  if (yes) overlay.webContents.send('move', recent[0] ?? sample ?? { type: 'notice', title: T().ui.moveExample }, forScreen(T()), cfg.shown); else hide();
  notify();
}
const screenOf = b => screen.getDisplayMatching(b).bounds;
let grabbed = null;
ipcMain.on('card', (e, action, n) => { if (e.sender !== overlay?.webContents || !cardShown) return; if (action === 'copy') copyFrom(pinned, n); else if (action === 'close') pin(false); });
ipcMain.on('drag', (e, action, x, y) => {
  if (e.sender !== overlay?.webContents || !(moving || cardShown)) return;
  if (action === 'grab') grabbed = overlay.getBounds();
  else if (action === 'drag' && grabbed && Number.isFinite(x) && Number.isFinite(y)) overlay.setBounds({ x: Math.round(grabbed.x + x), y: Math.round(grabbed.y + y), width: WIDTH, height: grabbed.height });
  else if (action === 'released') { if (!grabbed) return; grabbed = null; const b = overlay.getBounds(), a = screenOf(b); const p = positionOf(b, a); cfg[cardShown ? 'searchPos' : 'pos'] = p; overlay.setBounds({ ...overlayCorner(a, p, b.height), width: WIDTH, height: b.height }); saveCfg(); notify(); }
  else if (action === 'reset') { cfg.pos = null; const b = overlay.getBounds(); overlay.setBounds({ ...overlayCorner(screenOf(b), null, b.height), width: WIDTH, height: b.height }); saveCfg(); notify(); }
  else if (action === 'ready') move(false);
});
function openTab(tab) { const w = mainWindow.webContents, f = () => w.send('goTo', tab); w.isLoading() ? w.once('did-finish-load', f) : f(); }
let lastMenu;
function menu() {
  if (!tray) return;
  const b = T().tray, key = cfg.language + cfg.enabled; if (key === lastMenu) return; lastMenu = key;
  tray.setContextMenu(Menu.buildFromTemplate([{ label: b.open, click: () => open() }, { label: b.info, click: () => { open(); openTab('info'); } }, { label: cfg.enabled ? b.pause : b.resume, click: () => setOption('enabled', !cfg.enabled) }, { type: 'separator' }, { label: b.quit, click: () => app.quit() }]));
}

// ------------------------------------------------------------ requests from the screens
// Self-check: runs at startup, after each character change and after errors. If the engine gives a wrong answer, it is restarted once.
let health = { engine: null, character: null, copy: null, shortcuts: null, files: null }, copyOk = true, checking = null, repairs = 0;
const checkUp = () => checking ??= (async () => {
  const h = { copy: typeof seq?.() === 'number' && copyOk, shortcuts: [cfg.equipShortcut, cfg.shortcut, cfg.closeShortcut].filter(Boolean).every(a => globalShortcut.isRegistered(a) || shortcut?.free(a)), character: status === 'ready' ? true : null };
  try { write('check', 'ok'); fs.rmSync(data('check')); h.files = true; } catch { h.files = false; }
  try { if (status === 'ready') { const { before, now } = await enqueue(() => engine.request('verify')); h.engine = before.dps === now.dps && before.stats.TotalEHP === now.stats.TotalEHP; h.character = build.dps > 0; } else h.engine = !!(await enqueue(() => engine.request('version'))).version; } catch (e) { log.add('ERROR check', e); h.engine = false; }
  health = h; log.add(Object.values(h).includes(false) ? 'CHECK FAILED' : 'check', h); return h;
})().finally(() => { checking = null; notify(); }).then(async h => { if (h.engine) repairs = 0; else if (repairs++ < 1) { log.add('engine restarted'); engine.restart(); if (status === 'ready') await reload(); else await checkUp(); } });
async function report() {
  await checkUp(); const worn = status === 'ready' ? (await enqueue(() => engine.request('wornItems')).catch(() => ({ items: [] }))).items : [];
  const screens = screen.getAllDisplays().map(d => `${d.size.width}x${d.size.height}@${d.scaleFactor}`).join(' ');
  const text = buildReport({ version: app.getVersion(), system: `Windows ${process.getSystemVersion()}, ${app.getLocale()}, screens ${screens}, up ${Math.round(process.uptime() / 60)} min, update ${updater?.state.phase ?? 'off'}`, checks: health, cfg, build, worn, recent, guide, events: log.tail(60) }, secrets());
  clipboard.writeText(text); copies.skip(); return true;
}
const RULES = { chatModel: v => chatModels.some(([id]) => id === v), name: v => typeof v === 'string' && v.length <= 40, setupDone: v => v === true, shown: v => Array.isArray(v) && v.every(x => OPTIONS.includes(x)), language: v => v in TEXTS, enabled: v => typeof v === 'boolean', seconds: v => [5, 10, 15, 20, 30, 60, 0].includes(v), scenario: v => ['boss', 'maps'].includes(v), mainSkill: v => build?.skills.some(h => h.key === v), spectre: v => !!build?.spectre && (v?.add !== undefined ? typeof v.add === 'string' && v.add.length > 0 && v.add.length < 200 && cfg.planned.length < 5 : !!build.spectre.gems[v?.at]) && (v.id === undefined || typeof v.id === 'string' && v.id.length < 200) && (v.count === undefined || v.count === null || Number.isInteger(v.count) && v.count >= 1 && v.count <= 20), filterLevel: v => Number.isInteger(v) && v >= 0 && v <= 6, filterStyle: v => Object.hasOwn(STYLES, v), filterUnique: v => Object.hasOwn(COLORS, v), filterBase: v => Object.hasOwn(COLORS, v), marketEqual: v => typeof v === 'boolean', marketLanguage: v => ['en', 'pt'].includes(v) };
async function setOption(k, v) {
  if (k === 'startup') { if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: !!v, ...LOGIN }); return notify(); }
  if (k === 'equipShortcut') {
    if (!validShortcut(v) || v === 'Ctrl+C') return;
    if ([cfg.shortcut, cfg.closeShortcut].includes(v) || !shortcut.free(v)) { error = T().errors.SHORTCUT; return notify(); }
    error = null; cfg.equipShortcut = v; equipKey.use(v); saveCfg(); return notify();
  }
  if (k === 'closeShortcut') {
    if (!validShortcut(v) || v === 'Ctrl+C' || v === cfg.closeShortcut) return;
    if ([cfg.shortcut, cfg.equipShortcut].includes(v) || !shortcut.free(v)) { error = T().errors.SHORTCUT; return notify(); }
    error = null; hide(); cfg.closeShortcut = v; closeKey.use(v); saveCfg(); return notify();
  }
  if (k === 'shortcut') { // null goes back to the game's Ctrl+C
    if (v !== null && !validShortcut(v)) return; if (v === 'Ctrl+C') v = null;
    if (v && ([cfg.equipShortcut, cfg.closeShortcut].includes(v) || !shortcut.free(v))) { error = T().errors.SHORTCUT; return notify(); }
    error = null; cfg.shortcut = v; shortcut.use(v); copies.skip(); saveCfg(); return notify();
  }
  if (!RULES[k]?.(v)) return;
  if (k === 'spectre') { // one gem at a time: { at, id } changes the monster, { at, count } how many are active (null: the app estimates)
    const gems = build.spectre.gems.filter(g => !g.planned), p = cfg.planned[v.at - gems.length], again = () => { saveCfg(); mustRecalc = true; return reload(); };
    if (v.add) { cfg.planned = [...cfg.planned, { id: v.add }]; return again(); }
    if (v.at >= gems.length) { cfg.planned = v.remove ? cfg.planned.filter(x => x !== p) : cfg.planned.map(x => x !== p ? x : v.id ? { id: v.id } : v.count ? { id: x.id, count: v.count } : { id: x.id }); return again(); } // one the player is planning
    const l = gems.map((g, i) => { const c = cfg.spectres[i]; return c && (!c.was || c.was === g.own) ? { ...c, was: g.own } : {}; }), c = l[v.at]; c.was = gems[v.at].own;
    if (v.id) { c.id = v.id; delete c.count; } else if (v.count) c.count = v.count; else delete c.count;
    cfg.spectres = l; return again();
  }
  cfg[k] = k === 'shown' ? OPTIONS.filter(o => v.includes(o)) : v; if (k === 'name') { cfg.nameFrom = v ? 'user' : null; if (!v) findName(); } if (k === 'language') { saveRecent([]); undo = null; invalidate(); } saveCfg(); notify();
  if (['scenario', 'mainSkill'].includes(k)) { mustRecalc = true; await reload(); }
}
const EXAMPLE = 'Item Class: Rings\nRarity: Rare\nExample Ring\nRuby Ring\n--------\nItem Level: 60\n--------\n+25% to Fire Resistance (implicit)\n--------\n+80 to maximum Life\n+30% to Cold Resistance\n+30% to Lightning Resistance';
const REQUESTS = {
  state, setOption, connect: t => typeof t === 'string' && t.length < 2e6 ? connect(t) : null,
  chat: () => { if (account.on()) loadModels().catch(e => { loginError = e.code ?? 'AI_BUSY'; noteChat(e); sendChat(); }); return chatState(); }, chatLogin, chatLogout, chatCancel: () => account.cancel(), chatWelcome: () => { account.welcome(); sendChat(); }, chatClear: () => { loginError = null; chat.clearError(); sendChat(); },
  chatAsk: t => typeof t === 'string' && t.trim() && t.length <= 20000 ? (loginError = null, askChat(t.trim())) : false, chatStop: () => chat.stop(), chatNew: () => chat.clear(), chatUsage: () => shell.openExternal(USAGE),
  check: () => updater?.check(), updateNow: () => updater?.install(),
  wait: v => { waiting = v === true; }, report, issue: () => shell.openExternal('https://github.com/ccbarbosa5/poe2-overlay/issues/new?template=problem.yml'),
  search: at => Number.isInteger(at) ? search(at) : null, copySearch: (k, n) => copyFrom(cards.get(k), n), pinSearch: (v, k) => pin(v === true, k), // k: the list on screen
  support: () => SUPPORT && shell.openExternal(SUPPORT), author: () => shell.openExternal('https://github.com/ccbarbosa5/poe2-overlay'),
  retry: () => status === 'empty' ? reload() : null, clearErrors: () => { error = guideError = savedPage = null; notify(); },
  ninja: () => shell.openExternal('https://poe.ninja/account'), page: () => cfg.page && shell.openExternal(cfg.page), guidePage: openGuidePage, move: v => move(v === true),
  example: () => item(EXAMPLE, true), preview: prepareSample, forget, compare: compareGuide, follow, runes, order, drops, createFilter, advise: () => advice?.failed && adviseSoon(), equip: i => Number.isInteger(i) ? equip(i) : null, unequip,
  level: n => Object.hasOwn(LEVELS, n) ? setOption('shown', LEVELS[n]) : null,
  showAgain: i => { const r = recent[i]; if (r) display({ ...r, hotkey: i === 0 ? hotkeyFor(r) : null }, cfg.seconds); },
  guide: (t, replacing) => typeof t === 'string' && t.length < 5e6 ? setGuides([[() => t, originOf(t)]], replacing === true) : null, useGuide,
  guideFile: async replacing => { const r = await dialog.showOpenDialog(mainWindow, { filters: [{ name: 'Build', extensions: ['build', 'xml'] }], properties: replacing === true ? ['openFile'] : ['openFile', 'multiSelections'] }); return r.canceled ? false : setGuides(r.filePaths.map(file => [() => readGuideFile(file), { type: 'file', file }]), replacing === true); },
  checkGuide: () => guide && checkGuide(guide.id, true), noGuide: removeGuide,
  minimize: () => mainWindow.minimize(), close: () => mainWindow.close(),
  pickDrop, dropList: () => enqueue(() => engine.request('dropList')),
  spectres: () => enqueue(() => engine.request('spectres')),
  builds: () => { const l = pobBuilds(app.getPath('documents')).slice(0, 30); listed = new Set(l.map(b => b.file)); return l; },
  file: a => listed.has(a) ? connectFile(a) : null,
  choose: async () => { const r = await dialog.showOpenDialog(mainWindow, { filters: [{ name: 'Path of Building', extensions: ['xml'] }], properties: ['openFile'] }); if (!r.canceled) await connectFile(r.filePaths[0]); },
};
ipcMain.handle('request', (e, name, ...a) => { if (e.sender !== mainWindow?.webContents || !Object.hasOwn(REQUESTS, name)) return null; return REQUESTS[name](...a); });

// ------------------------------------------------------------ app lifecycle
app.on('second-instance', open);
app.on('window-all-closed', () => {}); // stays in the tray
app.on('before-quit', () => { quitting = true; shortcut?.release(); equipKey?.release(); closeKey?.release(); engine.close(); });
app.whenReady().then(async () => {
  migrate(app.getPath('userData')); readCfg(); log = createLog(data('log.txt'), secrets); log.add('START', { version: app.getVersion(), windows: process.getSystemVersion() });
  if (app.isPackaged && app.getLoginItemSettings({ args: [OLD_HIDDEN] }).openAtLogin) app.setLoginItemSettings({ openAtLogin: true, ...LOGIN });
  tray = new Tray(icon().resize({ width: 16, height: 16 })); tray.setToolTip('PoE2 Overlay'); tray.on('click', open); menu();
  await createOverlay();
  const hasBuild = fs.existsSync(data('character.xml'));
  if (hasBuild && !fs.existsSync(data('recent.json'))) cfg.setupDone = true; // people who already used 0.1 don't repeat the setup
  if (!process.argv.some(a => a === '--hidden' || a === OLD_HIDDEN) || !hasBuild) open();
  const u = require('koffi').load('user32.dll'); seq = u.func('uint32_t __stdcall GetClipboardSequenceNumber()');
  try { gameInfo = createGameInfo({ user32: u, kernel32: require('koffi').load('kernel32.dll'), advapi32: require('koffi').load('advapi32.dll') }); } catch (e) { log.add('ERROR game info', e); }
  try { gameScreen = createGameScreen({ user32: u }); } catch (e) { log.add('ERROR game screen', e); }
  shortcut = createShortcut({ user32: u, shortcuts: globalShortcut, read: () => clipboard.readText(), onRead: t => typeof t === 'string' && t.length < 20000 && isItem(t) ? item(t) : noItem(), onFail: noItem }); shortcut.use(cfg.shortcut);
  equipKey = createNotifyKey({ shortcuts: globalShortcut, gameInFront: shortcut.gameInFront, action: equipPressed }); equipKey.use(cfg.equipShortcut);
  closeKey = createNotifyKey({ shortcuts: globalShortcut, gameInFront: () => true, action: closePressed }); closeKey.use(cfg.closeShortcut); // held only while the verdict is on screen, whatever program is in front
  copies = createCopyWatch({ user32: u, gameInFront: shortcut.gameInFront, gameWrote: () => shortcut.gameInFront() && gameWrote(), otherWrote: () => { try { return !!gameInfo?.otherWrote(); } catch { return false; } }, onMissed: copyMissed }); // what was already copied doesn't count
  setInterval(watchCopy, 40); setInterval(() => { shortcut.watch(cfg.enabled && !!cfg.shortcut); equipKey.watch(cfg.enabled && status === 'ready' && !!(undo || recent[0]?.text)); }, 250);
  if (hasBuild) { if (cfg.source?.type === 'file' && fs.existsSync(cfg.source.file) && fs.statSync(cfg.source.file).mtimeMs > (cfg.when ?? 0)) await connectFile(cfg.source.file); else await reload(); if (status === 'empty') await reload(); // one more try: the engine may only have been slow to open
    for (const g of guides) await tagTypes(g); notify(); } else checkUp();
  watchGuides(); for (const g of guides) checkGuide(g.id); setInterval(() => { for (const g of guides) if (isDue(g)) checkGuide(g.id); }, 36e5);
  if (app.isPackaged && fs.existsSync(path.join(process.resourcesPath, 'app-update.yml'))) {
    const { autoUpdater } = require('electron-updater');
    let phase; updater = createUpdater(autoUpdater, () => { if (updater && updater.state.phase !== phase) { phase = updater.state.phase; log.add('update', phase); } notify(); }); autoUpdater.on('error', e => log.add('ERROR update', e)); updater.check(); setInterval(() => updater.check(), 6 * 36e5);
  }
});
