import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
const canvas = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
const noise = canvas(1024, (g, n) => { g.fillStyle = '#808080'; g.fillRect(0, 0, n, n); for (let i = 0; i < 9000; i++) { const r = 1 + R() * R() * 46, v = R() * 255 | 0; g.fillStyle = `rgba(${v},${v},${v},${.03 + R() * .07})`; g.beginPath(); g.ellipse(R() * n, R() * n, r, r * (.3 + R()), R() * 6, 0, 7); g.fill(); } for (let i = 0; i < 900; i++) { g.strokeStyle = `rgba(${R() > .5 ? '255,255,255' : '0,0,0'},.12)`; g.lineWidth = .6; const x = R() * n, y = R() * n, a = R() * 6, l = 20 + R() * 90; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } });
const mat = (color, rough, metal, bump = 1.2) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal, bumpMap: noise, bumpScale: bump, roughnessMap: noise });
const gold = mat('#c9a063', .5, 1, .5), oldGold = mat('#8f7040', .62, 1, .8), iron = mat('#34373a', .7, .95, 1.2);
const ember = new T.MeshStandardMaterial({ color: '#30100a', emissive: '#ff5a1c', emissiveIntensity: 1.5 });
const scene = new T.Scene(), W = innerWidth, H = innerHeight, cam = new T.PerspectiveCamera(30, W / H, .1, 100);
const ren = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); ren.setSize(W, H); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap; ren.toneMapping = T.ACESFilmicToneMapping; document.body.append(ren.domElement);
scene.background = new T.Color('#050608'); scene.environment = new T.PMREMGenerator(ren).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .42;
const g = new T.Group(); scene.add(g); const spin = new T.Group(), spinStar = new T.Group(); g.add(spin, spinStar); const lights = [];
const glow = r => { const m = ember.clone(); lights.push([m, r]); return m; };
const M = (geo, m, p = g) => { const x = new T.Mesh(geo, m); x.castShadow = x.receiveShadow = true; p.add(x); return x; };
// ring with a bevelled profile, lying on the XY plane
const hoop = (r, w, h, m, z = 0) => { const b = Math.min(w, h) * .32, P = [[-w, 0], [-w, h - b], [-w + b, h], [w - b, h], [w, h - b], [w, 0]].map(([x, y]) => new T.Vector2(r + x, y)); const e = M(new T.LatheGeometry(P, 220), m); e.geometry = e.geometry.toNonIndexed(); e.geometry.computeVertexNormals(); e.rotation.x = Math.PI / 2; e.position.z = z; return e; };
const polar = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
// engraved stone slab
const engraving = canvas(2048, (c, n) => { c.fillStyle = '#999'; c.fillRect(0, 0, n, n); c.globalAlpha = .55; c.drawImage(noise.image, 0, 0, n, n); c.globalAlpha = 1; c.translate(n / 2, n / 2); c.strokeStyle = '#111'; for (const [r, l] of [[250, 5], [270, 2], [560, 3], [585, 7], [905, 4], [935, 2]]) { c.lineWidth = l; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); } c.lineWidth = 6; for (let i = 0; i < 64; i++) { c.save(); c.rotate(i * Math.PI / 32); c.translate(0, -745); c.beginPath(); let x = 0, y = -46; c.moveTo(0, 46); c.lineTo(0, -46); for (let j = 0; j < 3; j++) { y = -40 + R() * 72; x = (R() > .5 ? 1 : -1) * (12 + R() * 12); c.moveTo(0, y); c.lineTo(x, y + (R() - .5) * 34); } c.stroke(); c.restore(); } });
const stone = new T.MeshStandardMaterial({ color: '#3d4043', roughness: .92, metalness: .25, bumpMap: engraving, bumpScale: 7, map: engraving });
const disc = M(new T.CircleGeometry(4.7, 200), stone); disc.position.z = -.02;
hoop(1.18, .13, .3, gold); hoop(1.42, .035, .12, oldGold); hoop(2.62, .09, .22, gold); hoop(2.86, .03, .1, oldGold); hoop(4.42, .2, .42, iron); hoop(4.2, .045, .5, gold); hoop(4.68, .05, .5, gold);
for (let i = 0; i < 144; i++) { const a = i * Math.PI / 72, gr = i % 12 === 0, b = M(new T.BoxGeometry(gr ? .3 : .16, gr ? .07 : .022, .1), gr ? gold : oldGold, spin); const [x, y] = polar(4.43, a); b.position.set(x, y, .44); b.rotation.z = a; }
const lit = new Set([0, 1, 4, 5, 9]);
const node = (x, y, r, on) => { const t = M(new T.TorusGeometry(r, r * .3, 18, 48), gold); t.position.set(x, y, .26); const base = M(new T.CylinderGeometry(r * 1.25, r * 1.45, .22, 40), iron); base.rotation.x = Math.PI / 2; base.position.set(x, y, .12); const e = M(new T.SphereGeometry(r * .8, 32, 24), on ? glow(Math.hypot(x, y)) : iron); e.scale.z = .55; e.position.set(x, y, .27); if (on) { const l = new T.PointLight('#ff6a2a', .55, 2, 1.8); l.position.set(x, y, .75); g.add(l); } };
const bar = (x0, y0, x1, y1, w, on) => { const l = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), b = M(new T.BoxGeometry(l, w, .13), oldGold); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, .09); b.rotation.z = a; if (on) { const f = M(new T.BoxGeometry(l, w * .3, .03), glow(Math.hypot(x0 + x1, y0 + y1) / 2)); f.position.set(b.position.x, b.position.y, .165); f.rotation.z = a; f.castShadow = false; } };
for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + .16, on = lit.has(i), A = polar(1.3, a), B = polar(1.98, a), C = polar(2.62, a + .1), D = polar(3.45, a + (i % 2 ? .24 : -.02)), E = polar(4.15, a + (i % 2 ? .2 : .04)); bar(...A, ...B, .085, on); bar(...B, ...C, .085, on); bar(...C, ...D, .07, on); bar(...D, ...E, .07, on && i % 2); node(...B, .1, on); node(...C, .15, on); node(...D, i % 3 ? .11 : .2, on); if (i % 2 === 0) { const F = polar(3.45, a + .28); bar(...D, ...F, .05, false); node(...F, .075, false); } }
// central star and gem
const star = new T.Shape(); for (let i = 0; i < 16; i++) { const [x, y] = polar([1.0, .24, .56, .24][i % 4], i * Math.PI / 8); i ? star.lineTo(x, y) : star.moveTo(x, y); }
const e1 = M(new T.ExtrudeGeometry(star, { depth: .1, bevelEnabled: true, bevelSize: .035, bevelThickness: .13, bevelSegments: 2 }), gold, spinStar); e1.position.z = .1;
hoop(.27, .06, .5, gold); const gem = M(new T.IcosahedronGeometry(.23, 1), new T.MeshStandardMaterial({ color: '#7a1408', emissive: '#ff3a0c', emissiveIntensity: .9, roughness: .12, flatShading: true })); gem.position.z = .5; gem.scale.z = .75;
const lc = new T.PointLight('#ff6426', 5, 5, 1.7); lc.position.set(0, 0, 1.5); g.add(lc);
const key = new T.DirectionalLight('#ffe6c4', 3.6); key.position.set(-6, 7, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 }); key.shadow.bias = -.0006; key.shadow.normalBias = .02; scene.add(key);
const rim = new T.DirectionalLight('#6f9cc4', 1.5); rim.position.set(7, -3, 3); scene.add(rim);
const pt = canvas(64, (c, n) => { const q = c.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.3, 'rgba(255,170,90,.8)'); q.addColorStop(1, 'rgba(255,80,20,0)'); c.fillStyle = q; c.fillRect(0, 0, n, n); });
const sparks = [];
for (const [n, t, o] of [[260, .055, .9], [40, .13, .5]]) { const p = []; for (let i = 0; i < n; i++) { const [x, y] = polar(5.4 * Math.sqrt(R()), R() * 6.3); p.push(x, y, .5 + R() * 3.4); } const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); const pp = new T.Points(b, new T.PointsMaterial({ map: pt, size: t, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending, color: '#ff9a55' })); pp.userData = { o: p.slice() }; g.add(pp); sparks.push(pp); }
g.rotation.set(-.62, .34, .12); g.position.set(2.55, .25, 0); cam.position.set(0, 0, 14.6); cam.lookAt(0, 0, 0);
const cp = new EffectComposer(ren, new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, samples: 4 })); cp.addPass(new RenderPass(scene, cam)); cp.addPass(new UnrealBloomPass(new T.Vector2(W, H), .32, .75, .8)); cp.addPass(new OutputPass()); 
// u goes from 0 to 1 and the end meets the start
window.frame = u => { const P = 2 * Math.PI, s1 = Math.sin(P * u), c1 = Math.cos(P * u);
  g.rotation.set(-.62 + .022 * s1, .34 + .035 * c1, .12); spin.rotation.z = u * Math.PI / 6; spinStar.rotation.z = -u * Math.PI / 2; gem.rotation.y = u * P;
  for (const [m, r] of lights) m.emissiveIntensity = 1.75 + 1.1 * Math.pow(.5 + .5 * Math.cos(P * (u * 3 - r * .22)), 3);
  gem.material.emissiveIntensity = .9 + .35 * Math.cos(P * u * 3); lc.intensity = 5.5 + 2 * Math.cos(P * u * 3);
  for (const p of sparks) { const a = p.geometry.attributes.position, o = p.userData.o; for (let i = 0; i < a.count; i++) { const v = 1 + i % 2, z = (o[i * 3 + 2] - .5 + 3.4 * u * v) % 3.4; a.setXYZ(i, o[i * 3] + .12 * Math.sin(P * u + i), o[i * 3 + 1] + .1 * Math.cos(P * u + i), .5 + z); } a.needsUpdate = true; }
  cp.render(); return ren.domElement.toDataURL('image/jpeg', .93); };
frame(0); window.ready = true;
