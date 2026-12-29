const c = document.getElementById('c');
const setLang = T => { document.documentElement.lang = T.damage === 'Dano' ? 'pt-BR' : 'en'; };
// Picking the place: drag the whole frame
window.app.move((r, T, shown) => {
  setLang(T); const b = (t, a, c) => el('button', { className: c, textContent: t, onclick: () => window.app.drag(a) });
  const v = el('div', { id: 'move' }, el('div', { className: 'strip' }, el('span', { textContent: T.ui.moveHint }), b(T.ui.moveReset, 'reset'), b(T.ui.moveDone, 'ready', 'pr')), verdict(r, T, shown));
  c.replaceChildren(v); fit(v, screen.availHeight - 40); window.app.height(v.getBoundingClientRect().height + 8);
});
let grabbed = null;
document.addEventListener('pointerdown', e => { if (!(document.getElementById('move') || e.target.closest('#card')) || e.target.closest('button')) return; grabbed = [e.screenX, e.screenY]; c.setPointerCapture(e.pointerId); window.app.drag('grab'); });
document.addEventListener('pointermove', e => { if (grabbed) window.app.drag('drag', e.screenX - grabbed[0], e.screenY - grabbed[1]); });
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, () => { if (grabbed) { grabbed = null; window.app.drag('released'); } });
window.app.result((r, T, shown) => {
  setLang(T);
  if (r.type === 'search') { // stays over the Market while the player searches
    const u = T.ui, v = el('div', { id: 'card' }, el('div', { className: 'strip' }, el('span', {}, el('b', { textContent: `${u.marketT}: ${r.name}` }), el('small', { textContent: u.cardDrag })), el('button', { id: 'foldCard', ariaExpanded: String(!r.folded), onclick: () => window.app.card('fold'), textContent: r.folded ? u.cardOpen : u.cardFold }), el('button', { id: 'closeCard', onclick: () => window.app.card('close'), textContent: r.closeKey ? `${r.closeKey} ${u.closes}` : u.close1 })), !r.folded && el('div', { className: 'pn ver' }, el('div', { className: 'den' }, searchCard(r, u, n => window.app.card('copy', n)))));
    c.replaceChildren(v); fit(v, screen.availHeight - 40); window.app.height(v.getBoundingClientRect().height + 8); return;
  }
  const v = verdict(r, T, shown); c.replaceChildren(v); fit(v, screen.availHeight - 40); window.app.height(v.getBoundingClientRect().height + 8);
  if (r.type !== 'calculating' && !r.update) v.classList.add('fresh'); // after measuring: the entrance changes the size
});
