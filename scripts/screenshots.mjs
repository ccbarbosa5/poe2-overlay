// Takes the README pictures from the real app, with a made-up character. Usage: electron scripts/screenshots.mjs
import { app, BrowserWindow, clipboard, globalShortcut } from 'electron'; import '../tests/hidden.mjs';
import { createRequire } from 'node:module'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, 'docs/images'), folder = fs.mkdtempSync(path.join(os.tmpdir(), 'poe2shots'));
process.env.POE2_OVERLAY_DATA = folder; let seq = 1; const koffi = createRequire(import.meta.url)('koffi'), load = koffi.load;
koffi.load = f => f === 'user32.dll' ? { func: a => a.includes('GetClipboardSequenceNumber') ? () => seq : () => 0 } : load(f); clipboard.readText = async () => ''; globalShortcut.register = () => true; // your clipboard and keys aren't touched

const WORN = {
  'Weapon 1': ['Gale Thunder', 'Heavy Bow', 'Adds 42 to 78 Physical Damage', 'Adds 6 to 148 Lightning Damage', '14% increased Attack Speed', '+28 to Dexterity'],
  'Weapon 2': ['Rift Quill', 'Volant Quiver', '22% increased Damage with Bow Skills', '+48 to maximum Life', '+21% to Cold Resistance'],
  Helmet: ['Raven Veil', 'Woven Cap', '+62 to maximum Life', '+29% to Fire Resistance', '+24% to Cold Resistance'],
  'Body Armour': ['Dusk Shelter', 'Belted Coat', '+88 to maximum Life', '64% increased Evasion Rating', '+33% to Lightning Resistance', '+22% to Fire Resistance'],
  Gloves: ['Storm Clasp', 'Stalking Bracers', 'Adds 3 to 41 Lightning damage to Attacks', '+45 to maximum Life', '+26% to Cold Resistance'],
  Boots: ['Fox Trail', 'Cinched Boots', '25% increased Movement Speed', '+51 to maximum Life', '+31% to Lightning Resistance'],
  Amulet: ['Oath Beads', 'Jade Amulet', '+35 to Dexterity', '+44 to maximum Life', '18% increased Lightning Damage'],
  'Ring 1': ['Grim Turn', 'Ruby Ring', '+24% to Fire Resistance', '+68 to maximum Life', '+27% to Fire Resistance'],
  'Ring 2': ['Pale Loop', 'Topaz Ring', '+25% to Lightning Resistance', '+22 to maximum Life', 'Adds 1 to 18 Lightning damage to Attacks'],
  Belt: ['Hound Cord', 'Rawhide Belt', '+57 to maximum Life', '+23% to Fire Resistance', '+19% to Cold Resistance'],
};
const GUIDE = {
  Weapon1: ['Tempest Song', 'Heavy Bow', 'Adds 58 to 104 Physical Damage', 'Adds 9 to 214 Lightning Damage', '19% increased Attack Speed', '+30 to Dexterity'],
  Offhand1: ['Sky Barb', 'Volant Quiver', '41% increased Damage with Bow Skills', '+52 to maximum Life', '+24% to Cold Resistance'],
  Helm1: ['Owl Gaze', 'Woven Cap', '+58 to maximum Life', '+30% to Fire Resistance', '+22% to Cold Resistance'],
  BodyArmour1: ['Storm Mantle', 'Belted Coat', '+121 to maximum Life', '92% increased Evasion Rating', '+36% to Lightning Resistance', '+28% to Fire Resistance'],
  Gloves1: ['Spark Grip', 'Stalking Bracers', 'Adds 4 to 72 Lightning damage to Attacks', '12% increased Attack Speed', '+20% to Cold Resistance'],
  Boots1: ['Wind Stride', 'Cinched Boots', '35% increased Movement Speed', '+48 to maximum Life', '+30% to Lightning Resistance'],
  Amulet1: ['Star Charm', 'Jade Amulet', '+38 to Dexterity', '+71 to maximum Life', '30% increased Lightning Damage'],
  Ring1: ['Volt Band', 'Topaz Ring', '+28% to Lightning Resistance', '+56 to maximum Life', 'Adds 2 to 45 Lightning damage to Attacks'],
  Ring2: ['Cinder Knot', 'Ruby Ring', '+27% to Fire Resistance', '+41 to maximum Life'],
  Belt1: ['Wolf Buckle', 'Rawhide Belt', '+40 to maximum Life', '+17% to Fire Resistance'],
};
const COPIES = {
  good: ['Arc Coil', 'Topaz Ring', '+27% to Lightning Resistance', '+74 to maximum Life', 'Adds 2 to 52 Lightning damage to Attacks', '+18% to Cold Resistance'],
  mixed: ['Ember Reach', 'Stalking Bracers', 'Adds 4 to 88 Lightning damage to Attacks', '14% increased Attack Speed'],
  bad: ['Dull Hood', 'Woven Cap', '+21 to maximum Life', '+12% to Fire Resistance'],
};
const CLASSES = { good: 'Rings', mixed: 'Gloves', bad: 'Helmets' };
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
<Build level="82" className="Ranger" ascendClassName="Deadeye" mainSocketGroup="1" targetVersion="0_1" viewMode="IMPORT" characterLevelAutoMode="false"/>
<Skills activeSkillSet="1"><SkillSet id="1"><Skill enabled="true" mainActiveSkill="1" set1="true" set2="true"><Gem enabled="true" enableGlobal1="true" enableGlobal2="true" count="1" level="18" quality="10" nameSpec="Lightning Arrow" gemId="Metadata/Items/Gems/SkillGemLightningArrow" skillId="LightningArrowPlayer"/></Skill></SkillSet></Skills>
<Tree activeSpec="1"><Spec classId="2" ascendClassId="1" treeVersion="1_0" nodes=""/></Tree>
<Items activeItemSet="1">${Object.values(WORN).map(([n, b, ...l], i) => `<Item id="${i + 1}">Rarity: RARE\n${n}\n${b}\nItem Level: 80\nImplicits: 0\n${l.join('\n')}\n</Item>`).join('')}<ItemSet id="1">${Object.keys(WORN).map((s, i) => `<Slot name="${s}" itemId="${i + 1}"/>`).join('')}</ItemSet></Items>
</PathOfBuilding2>`;
const guide = JSON.stringify({ name: 'Lightning Arrow Deadeye', skills: [], inventory_slots: Object.entries(GUIDE).map(([id, [n, b, ...l]]) => ({ inventory_id: id, additional_text: `${n}, ${b}\n${l.join('\n')}` })) });
fs.writeFileSync(path.join(folder, 'character.xml'), xml);
fs.writeFileSync(path.join(folder, 'recent.json'), '[]');
fs.writeFileSync(path.join(folder, 'settings.json'), JSON.stringify({ setupDone: true, hints: 9, name: 'Example Ranger', nameFrom: 'user', when: Date.now(), source: { type: 'code' }, seconds: 20 }));

const sleep = ms => new Promise(r => setTimeout(r, ms)), js = (w, s) => w.webContents.executeJavaScript(s);
const wait = async (f, what) => { for (let i = 0; i < 300; i++) { if (await f()) return; await sleep(100); } throw new Error('timed out: ' + what); };
const win = n => BrowserWindow.getAllWindows().find(w => w.webContents.getURL().endsWith(n));
async function shot(w, name, { width, height, scale = 1.5, transparent = false }) { // drawn at a higher resolution than the window
  const d = w.webContents.debugger; if (!d.isAttached()) d.attach();
  if (transparent) await d.sendCommand('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  const { data } = await d.sendCommand('Page.captureScreenshot', { format: 'webp', quality: 92, captureBeyondViewport: true, clip: { x: 0, y: 0, width, height, scale } });
  fs.writeFileSync(path.join(OUT, name + '.webp'), Buffer.from(data, 'base64'));
}
async function run() {
  await import('../app/main.mjs'); await app.whenReady(); await wait(() => win('home.html') && win('overlay.html'), 'windows');
  const home = win('home.html'), overlay = win('overlay.html'); await wait(() => js(home, "typeof E === 'object' && E?.status === 'ready'"), 'character');
  home.webContents.debugger.attach(); await home.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); // no picture caught halfway through an animation
  const page = async name => { await sleep(900); const [width, height] = await js(home, '[document.body.offsetWidth, document.body.offsetHeight]'), z = home.webContents.getZoomFactor(); await shot(home, name, { width: width * z, height: height * z, scale: 1.5 / z }); };
  await js(home, `app.request('guide', ${JSON.stringify(guide)})`); await wait(() => js(home, 'E.guide?.items.length === 10'), 'guide');
  // real copies: the clipboard is replaced, everything after it is the app's own path
  const copy = async k => { const [n, b, ...l] = COPIES[k]; clipboard.readText = async () => `Item Class: ${CLASSES[k]}\nRarity: Rare\n${n}\n${b}\n--------\nItem Level: 80\n--------\n${l.join('\n')}`; seq++; await wait(() => js(overlay, `document.body.innerText.includes(${JSON.stringify(n)}) && !!document.querySelector('.cols,.both')`), n); await sleep(700); const [w, h] = await js(overlay, "(r => [r.right + 4, r.bottom + 4])(document.querySelector('.pn').getBoundingClientRect())"); await shot(overlay, 'verdict-' + k, { width: w, height: h, scale: 2, transparent: true }); };
  await js(home, "app.request('level', 'detailed')"); await sleep(300);
  for (const k of ['bad', 'mixed', 'good']) await copy(k);
  await page('home');
  await js(home, "go('Compare')"); await wait(() => js(home, "document.querySelectorAll('.pri').length > 0"), 'compare'); await page('compare');
  await js(home, "go('Guide')"); await page('guide');
  await js(home, "go('Info')"); await wait(() => js(home, "!!document.querySelector('#preview .cols,#preview .both')"), 'preview'); await page('item-info');
  const banner = new BrowserWindow({ width: 1280, height: 560, useContentSize: true, show: false, frame: false, webPreferences: { offscreen: true } });
  await banner.loadURL(pathToFileURL(path.join(ROOT, 'docs/images/banner.html')).href); await js(banner, 'document.fonts.ready.then(() => 1)'); await sleep(500); await shot(banner, 'banner', { width: 1280, height: 560, scale: 1.5 });
  console.log(JSON.stringify(await js(home, '({ dps: E.build.dps, ehp: E.build.stats.TotalEHP, asc: E.build.ascendancy, improve: E.comp?.improve })'))); console.log('SHOTS OK');
}
run().catch(e => { console.error('FAILED', e); process.exitCode = 1; }).finally(() => { app.once('quit', () => { try { fs.rmSync(folder, { recursive: true, force: true }); } catch {} }); app.quit(); setTimeout(() => app.exit(process.exitCode), 2000); });
