const c = document.getElementById('c'), el = (t, k, x) => { const e = document.createElement(t); if (k) e.className = k; if (x != null) e.textContent = x; return e; };
window.app.resultado((r, T) => {
  const num = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toLocaleString(document.documentElement.lang, { maximumFractionDigits: 1 }) + '%', k = v => v > 0 ? 'mais' : v < 0 ? 'menos' : 'igual';
  document.documentElement.lang = T.dano === 'Dano' ? 'pt-BR' : 'en';
  c.className = r.cor ?? 'neutro'; c.replaceChildren(el('h1', '', r.titulo));
  if (r.sub) c.append(el('div', 'n', r.sub));
  if (r.nome) c.append(el('div', 'n', r.nome + (r.atual && r.titulo !== T.equipado ? ` · ${T.noLugar.toLowerCase()} ${r.atual}` : '')));
  if (r.defesa != null && r.titulo !== T.equipado) {
    const g = el('div', 'g');
    for (const [n, v] of [[T.dano, r.dano], [T.defesa, r.defesa]]) if (v != null) { const d = el('div'); d.append(el('small', '', n), el('b', k(v), num(v))); g.append(d); }
    c.append(g);
  }
  for (const a of (r.avisos ?? []).slice(0, 4)) c.append(el('div', 'a', '⚠ ' + a));
  for (const o of r.outros ?? []) { if (o.defesa == null) continue; const d = el('div', 'o', `${T.noLugar} ${o.onde.replace(/^(o|a|os|as|um|uma) /, '')}: `); if (o.dano != null) d.append(el('span', k(o.dano), num(o.dano)), ` ${T.dano.toLowerCase()}, `); d.append(el('span', k(o.defesa), num(o.defesa)), ` ${T.defesa.toLowerCase()}`); c.append(d); }
  window.app.altura(c.getBoundingClientRect().height + 8);
});
