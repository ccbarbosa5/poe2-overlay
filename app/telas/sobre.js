const c = document.getElementById('c');
window.app.resultado((r, T, mostra) => {
  document.documentElement.lang = T.dano === 'Dano' ? 'pt-BR' : 'en';
  const v = veredito(r, T, mostra); c.replaceChildren(v); cabe(v, screen.availHeight - 40); window.app.altura(v.getBoundingClientRect().height + 8);
  if (r.tipo !== 'calculando') v.classList.add('nova'); // depois de medir: a entrada muda o tamanho
});
