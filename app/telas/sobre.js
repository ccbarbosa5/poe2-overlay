const c = document.getElementById('c');
const lingua0 = T => { document.documentElement.lang = T.dano === 'Dano' ? 'pt-BR' : 'en'; };
// Escolher o lugar: arrastar o quadro inteiro
window.app.mover((r, T, mostra) => {
  lingua0(T); const b = (t, a, c) => el('button', { className: c, textContent: t, onclick: () => window.app.arrasta(a) });
  const v = el('div', { id: 'mover' }, el('div', { className: 'faixa' }, el('span', { textContent: T.ui.moverDica }), b(T.ui.moverVolta, 'padrao'), b(T.ui.moverFim, 'pronto', 'pr')), veredito(r, T, mostra));
  c.replaceChildren(v); cabe(v, screen.availHeight - 40); window.app.altura(v.getBoundingClientRect().height + 8);
});
let pego = null;
document.addEventListener('pointerdown', e => { if (!document.getElementById('mover') || e.target.closest('button')) return; pego = [e.screenX, e.screenY]; c.setPointerCapture(e.pointerId); window.app.arrasta('pega'); });
document.addEventListener('pointermove', e => { if (pego) window.app.arrasta('leva', e.screenX - pego[0], e.screenY - pego[1]); });
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, () => { if (pego) { pego = null; window.app.arrasta('solta'); } });
window.app.resultado((r, T, mostra) => {
  lingua0(T);
  const v = veredito(r, T, mostra); c.replaceChildren(v); cabe(v, screen.availHeight - 40); window.app.altura(v.getBoundingClientRect().height + 8);
  if (r.tipo !== 'calculando') v.classList.add('nova'); // depois de medir: a entrada muda o tamanho
});
