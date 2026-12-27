// Draws the passive tree: drag to move, wheel to zoom, hover to read a point. Shapes only, no game art.
const TREE_COLORS = { have: '#e0b866', next: '#79d06a', missing: '#7fb4e6', extra: '#c4573f', other: '#4b4538' };
const RADIUS = { Normal: 38, Notable: 62, Keystone: 88, Socket: 58 };
let treeAt = null, treeOf = null, treeFocus = () => {}; // the position is kept while the screen redraws
function passiveTree(data, u) {
  const { nodes, plan } = data, byId = new Map(nodes.map(n => [n.id, n])), state = new Map();
  for (const id of plan.extra) state.set(id, 'extra'); for (const id of plan.next) state.set(id, 'missing'); for (const id of plan.next.slice(0, 10)) state.set(id, 'next'); for (const id of plan.have) state.set(id, 'have');
  const own = new Set(nodes.filter(n => n.own).map(n => n.id)), ascendancies = new Set([...state.keys()].map(id => byId.get(id).ascendancy).filter(Boolean)), shown = nodes.filter(n => !n.quest && !/Start$/.test(n.type) && (!n.ascendancy || ascendancies.has(n.ascendancy)));
  const isShown = new Set(shown.map(n => n.id)), links = shown.flatMap(n => n.links.filter(l => isShown.has(l)).map(l => [n, byId.get(l)])).filter(([a, b]) => a.ascendancy === b.ascendancy);
  const canvas = document.createElement('canvas'), box = document.createElement('div'), tip = document.createElement('div'); box.className = 'tree'; canvas.tabIndex = 0; canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', u.viewTree); tip.className = 'pn'; tip.id = 'hint';
  let W = 0, H = 0, hover = null, drag = null, queued = false;
  const frameOn = l => { const x = l.map(n => n.x), y = l.map(n => n.y), a = Math.min(...x), b = Math.max(...x), c = Math.min(...y), d = Math.max(...y); treeAt = { x: (a + b) / 2, y: (c + d) / 2, z: Math.min(W / (b - a + 700), H / (d - c + 700)) }; };
  const main = shown.filter(n => state.has(n.id) && !n.ascendancy), asc = shown.filter(n => n.ascendancy);
  const X = n => (n.x - treeAt.x) * treeAt.z + W / 2, Y = n => (n.y - treeAt.y) * treeAt.z + H / 2;
  const draw = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; paint(); }); } };
  function paint() {
    if (!W || !treeAt) return; const c = canvas.getContext('2d'), k = devicePixelRatio, z = treeAt.z; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H);
    const on = id => own.has(id) || state.has(id);
    for (const strong of [false, true]) { c.beginPath(); c.lineWidth = strong ? Math.max(1.4, 16 * z) : Math.max(.5, 8 * z); c.strokeStyle = strong ? '#8a7345' : '#2c2820'; for (const [a, b] of links) if ((on(a.id) && on(b.id)) === strong) { c.moveTo(X(a), Y(a)); c.lineTo(X(b), Y(b)); } c.stroke(); }
    const order = [...shown].sort((a, b) => (state.has(a.id) ? 1 : 0) - (state.has(b.id) ? 1 : 0));
    for (const n of order) {
      const x = X(n), y = Y(n), s = state.get(n.id), r = Math.max(s ? 2.6 : .9, (RADIUS[n.type] ?? 38) * z); if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue;
      c.beginPath(); if (n.type === 'Keystone') { c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); } else c.arc(x, y, r, 0, 7);
      c.fillStyle = TREE_COLORS[s ?? 'other']; if (s === 'missing' || s === 'next') { c.fillStyle = '#0c0d0e'; c.fill(); c.lineWidth = Math.max(1.6, r * .32); c.strokeStyle = TREE_COLORS[s]; c.stroke(); } else c.fill();
      if (n === hover) { c.lineWidth = 2; c.strokeStyle = '#fff3d0'; c.beginPath(); c.arc(x, y, r + 4, 0, 7); c.stroke(); }
    }
    c.font = '700 13px Caps, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeStyle = '#070707';
    plan.next.slice(0, 10).forEach((id, i) => { const n = byId.get(id), x = X(n), y = Y(n) - Math.max(11, (RADIUS[n.type] ?? 38) * z + 9); c.strokeText(i + 1, x, y); c.fillStyle = '#b8f0ad'; c.fillText(i + 1, x, y); });
  }
  const zoom = (f, x = W / 2, y = H / 2) => { const z = Math.min(.6, Math.max(.012, treeAt.z * f)), k = 1 / treeAt.z - 1 / z; treeAt = { x: treeAt.x + (x - W / 2) * k, y: treeAt.y + (y - H / 2) * k, z }; draw(); };
  const near = (x, y) => { let best = null, d = 14; for (const n of shown) { const e = Math.hypot(X(n) - x, Y(n) - y) - (state.has(n.id) ? 3 : 0); if (e < d) { d = e; best = n; } } return best; };
  const text = (c, t) => { const e = document.createElement(c === 'name' ? 'div' : 'p'); if (c) e.className = c; e.textContent = t; return e; };
  function show(n) {
    if (n === hover) return; hover = n; tip.remove(); draw(); const home = box.closest('#m'); if (!n || !home) return; // the screen may have been drawn again meanwhile
    const d = document.createElement('div'), s = state.get(n.id); d.className = 'den'; d.append(text('name', n.name), ...n.lines.map(l => text('', l))); if (s) d.append(text('m', { have: u.treeHave, next: u.treeNext, missing: u.treeMissing, extra: u.treeExtra }[s])); tip.replaceChildren(d);
    home.append(tip); const m = tip.offsetParent.getBoundingClientRect(), q = canvas.getBoundingClientRect(), left = q.left - m.left + X(n), top = q.top - m.top + Y(n); tip.style.left = Math.max(8, left - tip.offsetWidth - 14 > 0 ? left - tip.offsetWidth - 14 : left + 14) + 'px'; tip.style.top = Math.max(8, Math.min(top - 20, 740 - tip.offsetHeight)) + 'px';
  }
  canvas.onwheel = e => { e.preventDefault(); show(null); zoom(Math.exp(-e.deltaY * .0016), e.offsetX, e.offsetY); };
  canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); drag = { x: e.offsetX, y: e.offsetY }; show(null); };
  canvas.onpointermove = e => { if (!drag) return show(near(e.offsetX, e.offsetY)); treeAt = { ...treeAt, x: treeAt.x - (e.offsetX - drag.x) / treeAt.z, y: treeAt.y - (e.offsetY - drag.y) / treeAt.z }; drag = { x: e.offsetX, y: e.offsetY }; draw(); };
  canvas.onpointerup = canvas.onpointercancel = () => { drag = null; }; canvas.onpointerleave = () => { if (!drag) show(null); };
  canvas.onkeydown = e => { const d = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[e.key]; if (d) { e.preventDefault(); treeAt = { ...treeAt, x: treeAt.x + d[0] / treeAt.z, y: treeAt.y + d[1] / treeAt.z }; draw(); } else if (e.key === '+' || e.key === '=') zoom(1.4); else if (e.key === '-') zoom(1 / 1.4); };
  const button = (t, label, f) => { const b = document.createElement('button'); b.className = 'bt pq'; b.textContent = t; b.title = label; b.setAttribute('aria-label', label); b.onclick = () => { show(null); f(); }; return b; }, buttons = document.createElement('div');
  buttons.className = 'zoom'; buttons.append(button('+', u.zoomIn, () => zoom(1.5)), button('−', u.zoomOut, () => zoom(1 / 1.5)), button(u.zoomAll, u.zoomAll, () => { frameOn(main.length ? main : shown); draw(); }), ...(asc.length ? [button(u.zoomAsc, u.zoomAsc, () => { frameOn(asc); draw(); })] : []));
  treeFocus = id => { const n = byId.get(id); treeAt = { x: n.x, y: n.y, z: .11 }; hover = null; show(n); draw(); };
  box.append(canvas, buttons); box.state = state;
  new ResizeObserver(() => { W = box.clientWidth; H = box.clientHeight; if (!W) return; canvas.width = W * devicePixelRatio; canvas.height = H * devicePixelRatio; canvas.style.width = W + 'px'; canvas.style.height = H + 'px'; if (treeOf !== data || !treeAt) { treeOf = data; frameOn(main.length ? main : shown); } paint(); }).observe(box);
  return box;
}
