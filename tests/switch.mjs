// Changing or reading the character again while something is still being measured. Hidden, with temporary data. Usage: electron tests/switch.mjs
import { app, BrowserWindow, clipboard, globalShortcut, shell } from 'electron'; import './hidden.mjs';
import { createRequire } from 'node:module'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import zlib from 'node:zlib'; import assert from 'node:assert/strict'; import { BUILDS, RING } from './builds.mjs'; import { Engine } from '../app/core/engine.mjs';
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'poe2switch')); process.env.POE2_OVERLAY_DATA = folder; process.env.POE2_OVERLAY_LOG = path.join(folder, 'Client.txt');
const koffi = createRequire(import.meta.url)('koffi'), load = koffi.load; let copies = 1, text = ''; const keys = {}, GAME = 'Path of Exile 2', down = {}, copy = t => { text = t; copies++; down[0x11] = down[0x43] = true; };
koffi.load = f => f === 'user32.dll' ? { func: a => a.includes('GetClipboardSequenceNumber') ? () => copies : a.includes('GetWindowTextW') ? (_, b) => { [...GAME].forEach((c, i) => { b[i] = c.charCodeAt(0); }); return GAME.length; } : a.includes('GetAsyncKeyState') ? k => { if (!down[k]) return 0; delete down[k]; return -32767; } : () => 0 } : load(f);
clipboard.readText = async () => text; globalShortcut.register = (k, f) => { keys[k] = f; return true; }; globalShortcut.unregister = k => { delete keys[k]; }; globalShortcut.isRegistered = k => k in keys; shell.openExternal = async () => {};
const [a, b] = [BUILDS[1].xml, BUILDS[0].xml], file = path.join(folder, 'character.xml'), code = x => JSON.stringify(zlib.deflateSync(x).toString('base64')), sleep = ms => new Promise(r => setTimeout(r, ms));
fs.writeFileSync(file, a); fs.writeFileSync(path.join(folder, 'settings.json'), JSON.stringify({ language: 'en', setupDone: true, source: { type: 'code' }, when: Date.now(), name: 'Test' }));
const wait = async (f, o, ms = 15000) => { const end = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > end) throw new Error('timed out: ' + o); await sleep(30); } };
let failed = 0; const check = async (name, f) => { try { await f(); console.log('ok', name); } catch (e) { failed++; console.log('FAILED', name, '|', e.message.split('\n')[0]); } };
(async () => {
  const open = Engine.prototype.request; let broken = 2, tries = 0; Engine.prototype.request = function (op, ...l) { if (op === 'load') { tries++; if (broken-- > 0) return Promise.reject(new Error('ENGINE_STOPPED test')); } return open.call(this, op, ...l); };
  const VERSION = JSON.parse(fs.readFileSync('package.json', 'utf8')).version; app.getVersion = () => VERSION;
  await import('../app/main.mjs'); await app.whenReady(); const w = await wait(() => BrowserWindow.getAllWindows().find(x => x.webContents.getURL().endsWith('home.html')), 'window'), js = s => w.webContents.executeJavaScript(s), request = (...l) => js(`void app.request(${l.join()})`), is = s => js(`E?.status === '${s}'`).catch(() => false);
  await check('an engine that does not open: one more try, then Try again, and the character is kept', async () => {
    await wait(() => js("E?.status === 'empty' && !!E.saved && !!document.getElementById('retry')").catch(() => false), 'Try again'); assert.equal(tries, 2); assert.ok(fs.existsSync(file)); await js("document.getElementById('retry').click()"); await wait(() => is('ready'), 'ready'); assert.ok(!await js('E.saved')); Engine.prototype.request = open;
  });
  await wait(() => is('ready'), 'ready');
  await check('after updating, what changed shows once and goes away for good', async () => {
    const seen = () => JSON.parse(fs.readFileSync(path.join(folder, 'settings.json'), 'utf8')).seenVersion;
    await wait(() => js("!!document.querySelector('.newsList')"), 'the news'); assert.deepEqual(await js('E.updated.map(x => x.version)'), [VERSION]); assert.notEqual(seen(), VERSION);
    await js("document.getElementById('newsBack').click()"); await wait(() => js("!document.querySelector('.newsList') && !E.updated.length"), 'closed'); assert.equal(seen(), VERSION);
  });
  await check('what to improve starts again after the character is read again', async () => {
    await wait(() => js('E.advice?.total > 1 && !E.advice.fix'), 'the measuring'); await request("'setOption'", "'scenario'", "'maps'"); await wait(() => js("E.cfg.scenario === 'maps' && E.status === 'ready'"), 'maps'); await request("'setOption'", "'scenario'", "'boss'"); await wait(() => js("E.cfg.scenario === 'boss' && E.status === 'ready'"), 'boss');
    await wait(() => js('!!E.advice?.fix'), 'the advice', 40000);
  });
  await check('the same character connected after being forgotten is measured', async () => {
    fs.rmSync(path.join(folder, 'advice.json'), { force: true }); await request("'setOption'", "'scenario'", "'maps'"); await wait(() => js('E.advice?.total > 1 && !E.advice.fix'), 'the measuring'); await request("'forget'"); await wait(() => is('empty'), 'empty'); assert.equal(await js('E.advice'), null, 'the old advice stays');
    await request("'connect'", code(a)); await wait(() => is('ready'), 'ready'); await wait(() => js('!!E.advice?.fix'), 'the advice', 40000);
  });
  await check('poe.ninja opens at the character, and at the list of the account to add another', async () => {
    const opened = [], open = shell.openExternal, base = 'https://poe.ninja/poe2/profile/someone-1234/league/character/'; shell.openExternal = async u => { opened.push(u); };
    const page = async () => { opened.length = 0; await js("[...document.querySelectorAll('.panel .bt')].find(b => /Open poe\\.ninja/i.test(b.textContent)).click()"); await wait(() => opened.length, 'the page'); return opened[0]; };
    try {
      await request("'connect'", `'${base}First'`); await wait(() => js(`E.page?.url === '${base}First'`), 'the page kept');
      await request("'setOption'", "'setupDone'", 'true'); await wait(() => js('E.cfg.setupDone'), 'the setup done'); await js('updating = true; render()'); await js("document.getElementById('otherCharacter').click()"); await wait(() => opened.length, 'the list'); assert.equal(opened[0], 'https://poe.ninja/poe2/profile/someone-1234'); await js('updating = false; render()');
      await request("'forget'"); await wait(() => is('empty'), 'empty'); await wait(() => js("/list of your characters/.test(document.querySelector('.panel').innerText)"), 'the list on the screen'); assert.equal(await page(), 'https://poe.ninja/poe2/profile/someone-1234');
      await request("'connect'", `'${base}Second'`); await wait(() => js("E.page?.name === 'Second'"), 'the other page'); assert.equal(await page(), base + 'Second');
    } finally { shell.openExternal = open; }
    await request("'connect'", code(a)); await wait(() => is('ready'), 'ready'); await wait(() => js('!!E.advice?.fix'), 'the advice', 40000);
  });
  await check('a character forgotten while being read does not come back', async () => {
    await request("'connect'", code(b)); await wait(() => is('reading'), 'reading'); await request("'forget'"); await wait(() => is('empty'), 'empty'); await sleep(3000); assert.ok(await is('empty'), 'it came back'); assert.ok(!fs.existsSync(file), 'its file came back');
  });
  await check('a second reading that fails keeps the character', async () => {
    await request("'connect'", code(a)); await wait(() => is('ready'), 'ready'); await js(`void (app.request('connect', ${code(a.replace(/level="\d+"/, 'level="50"'))}), app.request('connect', ${code('<PathOfBuilding2><Build level="1" className="Nobody" ascendClassName="None" targetVersion="9_9"></Build><Tree activeSpec="1"><Spec treeVersion="9_9"></Spec></Tree></PathOfBuilding2>')}))`);
    await wait(async () => !await is('reading'), 'the end of the reading'); await sleep(2500); assert.ok(await is('ready'), 'no character left'); assert.ok(await js('!!E.build?.dps'), 'no numbers');
  });
  // The engine refuses one kind of request while "refused" says so
  let refused = null, loads = 0; const real = Engine.prototype.request; Engine.prototype.request = function (op, ...l) { if (op === 'load') loads++; return op === refused ? Promise.reject(new Error('REFUSED')) : real.call(this, op, ...l); };
  const skill = (id, x, y) => ({ id: `Metadata/Items/Gems/SkillGem${id}`, level_interval: [x, y], support_skills: [] }), guide = (name, skills) => JSON.stringify(JSON.stringify({ name, skills, passives: [], inventory_slots: [{ inventory_id: 'Ring1', additional_text: 'Good Hoop, Ruby Ring\n+50 to maximum Life' }] }));
  await check('another guide starts at its own stage', async () => {
    await request("'setOption'", "'setupDone'", 'true'); // forgetting the character goes back to the setup
    await js(`app.request('guide', ${guide('One', [skill('Fireball', 1, 100)])}, false)`); await js(`app.request('guide', ${guide('Two', [skill('Fireball', 1, 20), skill('Spark', 21, 100)])}, false)`); await wait(() => js('E.guides.length === 2'), 'two guides');
    const use = n => js(`void app.request('useGuide', E.guides[${n}].id)`), shown = n => wait(() => js(`E.guide.id === E.guides[${n}].id && plan?.stages?.length === ${n + 1} && planGuide === E.guide.id`), 'the plan of guide ' + n);
    await use(1); await js("go('Guide'); guideView = 'skills'; render()"); await shown(1); await js('stage = 1; render()'); await use(0); await shown(0); assert.ok(await js("document.querySelectorAll('.sk').length === 1"), 'no skill shown');
  });
  await check('the runes follow the guide in use', async () => {
    await js(`app.request('guide', ${JSON.stringify(JSON.stringify({ name: 'Three', skills: [], passives: [], inventory_slots: [{ inventory_id: 'Weapon1', additional_text: 'Good Stick, Gelid Staff\nRunes: Perfect Vision Rune and Storm Rune' }] }))}, false)`); await wait(() => js('E.guides.length === 3'), 'three guides'); await js("void app.request('useGuide', E.guides[2].id)"); await js("go('Guide'); guideView = 'runes'; render()"); await wait(() => js("document.querySelectorAll('[data-runes=\"Weapon 1\"] li').length === 2"), 'two runes'); await js("void app.request('useGuide', E.guides[0].id)"); await wait(() => js("!!document.getElementById('noRunes')"), 'no runes'); await js("guideView = 'skills'; render()");
  });
  await check('going to another stage and back still gives the order of the gems', async () => {
    await js('void app.request("useGuide", E.guides[1].id)'); await wait(() => js('E.guide.id === E.guides[1].id && plan?.stages?.length === 2 && planGuide === E.guide.id'), 'the plan'); await js('orders.clear(); asks.clear(); stage = 0; render(); stage = 1; render(); stage = 0; render()'); await wait(() => js("!document.getElementById('gemStep') && !!orders.get(orderKey())"), 'the order');
    await js('void app.request("useGuide", E.guides[0].id)'); await wait(() => js('E.guide.id === E.guides[0].id && plan?.stages?.length === 1 && planGuide === E.guide.id'), 'the first guide');
  });
  await check('several changes in a row read the character once or twice, and the last one counts', async () => {
    loads = 0; await js("void ['maps', 'boss', 'maps', 'boss', 'maps', 'boss', 'maps'].map(x => app.request('setOption', 'scenario', x))"); await sleep(300); await wait(() => js("E.status === 'ready' && E.cfg.scenario === 'maps'"), 'ready'); assert.ok(loads <= 2, `${loads} readings`);
  });
  await check('Try again works after a failure: gem order, loot filter and comparison', async () => {
    refused = 'tryGem'; await js("orders.clear(); render()"); await wait(() => js("!!document.getElementById('orderAgain')"), 'the failure of the order'); refused = null; await js("document.getElementById('orderAgain').click()"); await wait(() => js("!document.getElementById('orderAgain') && !document.getElementById('gemStep')"), 'the order');
    refused = 'bases'; await js("guideView = 'filter'; render()"); await wait(() => js("!!document.getElementById('dropAgain')"), 'the failure of the filter'); refused = null; await js("document.getElementById('dropAgain').click()"); await wait(() => js("!!document.getElementById('makeFilter')"), 'the filter');
    refused = 'wornItems'; await js("compView = 'guide'; go('Compare')"); await wait(() => js('E.comp?.failed === true'), 'the failure of the comparison'); refused = null; await js("[...document.querySelectorAll('.panel button')].at(-1).click()"); await wait(() => js('!!E.comp?.places?.length && !E.comp.failed'), 'the comparison');
  });
  await check('the reason of a verdict does not cover a notice that came after it', async () => {
    const now = Engine.prototype.request, over = BrowserWindow.getAllWindows().find(x => x.webContents.getURL().endsWith('overlay.html')), shows = async () => /still has the old version/i.test(await over.webContents.executeJavaScript('document.body.innerText')); let whys = 0; Engine.prototype.request = async function (op, ...l) { if (op === 'why') { whys++; await sleep(1500); } return now.call(this, op, ...l); };
    await request("'wait'", true); copy(RING.replace('Good Ring', 'Noticed Ring')); await wait(() => js("E.recent[0]?.name.startsWith('Noticed Ring')"), 'the item'); await wait(() => whys > 0, 'the reason being measured'); copy(zlib.deflateSync(fs.readFileSync(file)).toString('base64')); await wait(shows, 'the notice', 6000);
    await wait(() => js('!!E.recent[0]?.why'), 'the reason', 30000); await sleep(300); const kept = await shows(); Engine.prototype.request = now; await request("'wait'", false); assert.ok(kept, 'the notice was covered');
  });
  await check('Alt+E pressed while a slow item is measured waits for it, and never takes another item', async () => {
    let slow = 6500; const now = Engine.prototype.request; Engine.prototype.request = async function (op, ...l) { if (op === 'item') await sleep(slow); return now.call(this, op, ...l); };
    copy(RING); await sleep(600); await wait(() => keys['Alt+E'], 'the key'); keys['Alt+E'](); await sleep(100); copy(RING); await wait(() => js('E.recent[0]?.justEquipped === true'), 'equipped', 30000);
    slow = 1500; await sleep(700); copy(RING.replace('Good Ring', 'First Ring')); await sleep(700); keys['Alt+E'](); await sleep(300); copy(RING.replace('Good Ring', 'Second Ring')); await wait(() => js("E.recent[0]?.name.startsWith('Second Ring')"), 'the second item', 12000); await sleep(1500); assert.ok(!await js('E.recent[0].justEquipped'), 'the wrong item was equipped'); Engine.prototype.request = now;
  });
  await check('another character connected while an item is being equipped wins', async () => {
    const now = Engine.prototype.request; Engine.prototype.request = async function (op, ...l) { if (op === 'equip') await sleep(1500); return now.call(this, op, ...l); };
    await sleep(700); copy(RING.replace('Good Ring', 'Third Ring')); await wait(() => js("E.recent[0]?.name.startsWith('Third Ring') && E.recent[0].slot"), 'the item'); await sleep(500); await request("'equip'", 0); await sleep(300); const other = BUILDS[2].xml; await request("'connect'", code(other));
    await wait(() => js(`E.status === 'ready' && E.build.className === '${BUILDS[2].className}'`), 'the other character'); await sleep(2500); Engine.prototype.request = now; assert.equal(await js('E.build.className'), BUILDS[2].className); assert.ok(!fs.readFileSync(file, 'utf8').includes('Third Ring'), 'the old character came back');
  });
  await check('a guide that is removed takes its filter choices along', async () => {
    const id = await js('E.guide.id'); const cfgFile = path.join(folder, 'settings.json'), kept = () => id in (JSON.parse(fs.readFileSync(cfgFile, 'utf8')).filterPicks ?? {}); await js("app.request('pickDrop', { base: 'Ruby Ring' })"); await wait(kept, 'its choices saved');
    await js("app.request('noGuide')"); await sleep(400); assert.ok(!kept(), 'its choices stayed');
  });
  await check('a name being typed is kept when the screen is drawn again', async () => {
    await js("go('Character')"); await wait(() => js("!!document.getElementById('name')"), 'the name'); await js("(() => { const i = document.getElementById('name'); i.focus(); i.value = 'Half ty'; i.setSelectionRange(4, 4); i.dispatchEvent(new Event('input')); render(); })()");
    assert.equal(await js("document.getElementById('name').value + document.getElementById('name').selectionStart"), 'Half ty4'); await js("go('Home'); go('Character')"); assert.notEqual(await js("document.getElementById('name').value"), 'Half ty');
  });
  const errors = fs.existsSync(path.join(folder, 'log.txt')) ? fs.readFileSync(path.join(folder, 'log.txt'), 'utf8').split('\n').filter(l => /ERROR/.test(l)).map(l => l.slice(20, 160)) : []; console.log(errors);
  console.log(failed ? `SWITCH FAILED ${failed}` : 'SWITCH OK'); app.exit(failed ? 1 : 0);
})().catch(e => { console.log('SWITCH FAILED', e.stack); app.exit(1); });
