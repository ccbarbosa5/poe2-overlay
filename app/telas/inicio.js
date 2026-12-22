const $ = id => document.getElementById(id), P = window.app.pedir;
const el = (t, p = {}, ...f) => { const e = Object.assign(document.createElement(t), p); e.append(...f.filter(x => x != null && x !== false)); return e; };
let E, colado = '', conectando = false, builds, espectros, abertos = false;
const num = v => Math.round(v).toLocaleString(E.cfg.idioma === 'pt' ? 'pt-BR' : 'en');
const lista = (opcoes, valor, muda) => { const s = el('select', { onchange: () => muda(s.value) }, ...opcoes.map(([v, n]) => el('option', { value: v, textContent: n }))); s.value = valor; return s; };
const linha = (n, c) => el('label', { className: 'l' }, el('span', { textContent: n }), c);
const caixa = (v, f) => el('input', { type: 'checkbox', checked: v, onchange: e => f(e.target.checked) });
async function conexao(v) { conectando = v; if (v) { await P('limpar'); builds = await P('builds'); } E = await P('estado'); desenha(); }

function telaConectar(u) {
  const b = el('button', { className: 'p', textContent: u.colarBotao, disabled: !colado.trim(), onclick: () => P('conectar', colado) });
  const t = el('textarea', { ariaLabel: u.p3, placeholder: u.dica, spellcheck: false, value: colado, oninput: () => { colado = t.value; b.disabled = !colado.trim(); }, onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); b.click(); } } });
  return [el('h1', { textContent: u.conecte }), el('p', { className: 's', textContent: u.conecteSub }), E.erro && el('div', { className: 'er', role: 'alert', textContent: E.erro }),
    el('ol', {}, el('li', { className: 'e' }, el('div', {}, el('div', { textContent: u.p1 }), el('button', { className: 'p', style: 'margin-top:8px', textContent: u.abrir, onclick: () => P('ninja') }))), el('li', { className: 'e' }, u.p2), el('li', { className: 'e' }, el('div', { style: 'flex:1' }, el('div', { textContent: u.p3 }), t, b))),
    el('details', { open: abertos, ontoggle: e => { abertos = e.target.open; } }, el('summary', { textContent: u.outros }), el('h2', { textContent: u.pob }), el('p', { className: 's', textContent: builds?.length ? u.pobSub : u.pobNada }),
      ...(builds ?? []).slice(0, 5).map(b => el('button', { className: 'b', textContent: b.nome, onclick: () => P('arquivo', b.arquivo) })), el('button', { className: 'b', textContent: u.arquivo + '...', onclick: () => P('escolher') })),
    E.build && el('div', { className: 'r' }, el('button', { textContent: u.cancelar, onclick: () => conexao(false) }))];
}
function atualizacao(u, a) {
  const ocupado = a.fase === 'procurando' || a.fase === 'baixando', nota = { em_dia: u.emDia, falhou: u.falhou }[a.fase];
  const b = el('button', { disabled: ocupado, textContent: a.fase === 'pronta' ? u.atualizar : a.fase === 'procurando' ? u.procurando : a.fase === 'baixando' ? u.baixando.replace('{}', a.pct) : u.procurar, onclick: () => P(a.fase === 'pronta' ? 'atualizar' : 'procurar') });
  return el('div', { className: 'l' }, el('span', {}, `${u.versao} ${E.versao}`, nota && el('small', { className: 's', style: 'display:block', role: 'status', textContent: nota })), b);
}
function telaPronto(u) {
  const b = E.build, c = E.cfg, A = (k, v) => P('ajustar', k, v), dias = Math.floor((Date.now() - c.quando) / 864e5);
  if (b.espectro && !espectros) { espectros = []; P('espectros').then(l => { espectros = l; desenha(); }); }
  const falta = b.espectro && !b.espectro.definido;
  return [el('h1', { textContent: u.pronto }), el('p', { className: 's', textContent: u.prontoSub }), E.erro && el('div', { className: 'er', role: 'alert', textContent: E.erro }), E.atualizacao?.fase === 'pronta' && el('div', { className: 'av' }, el('div', { textContent: u.nova.replace('{}', E.atualizacao.versao) }), el('button', { className: 'p', style: 'margin-top:8px', textContent: u.atualizar, onclick: () => P('atualizar') })),
    el('div', { className: 'f' }, el('div', {}, el('small', { textContent: `${u.nivel} ${b.nivel}` }), el('b', { textContent: b.ascendencia && b.ascendencia !== 'None' ? b.ascendencia : b.classe })), el('div', {}, el('small', { textContent: u.dano }), el('b', { textContent: num(b.dps) })), el('div', {}, el('small', { textContent: u.aguenta }), el('b', { textContent: num(b.stats.TotalEHP) }))),
    el('p', { className: 's', textContent: dias >= 3 ? u.antigo.replace('{}', dias) : dias < 1 ? u.atualizado : '' }),
    el('div', { className: 'r' }, el('button', { className: 'p', textContent: u.testar, onclick: () => P('exemplo') }), el('button', { textContent: u.trocar, onclick: () => conexao(true) })),
    falta && el('div', { className: 'av', textContent: `${u.espectro}: ${u.espectroSub.toLowerCase()}` }),
    el('h2', { textContent: u.ajustes }),
    b.habilidades.length > 0 && linha(u.habilidade, lista(b.habilidades.map(h => [h.chave, h.chave === 'lacaios' ? u.lacaios : h.nome]), b.principal, v => A('principal', v))),
    b.espectro && linha(u.espectro, lista([['', b.espectro.nome ?? u.escolha + '...'], ...(espectros ?? []).map(x => [x.id, x.nome])], c.espectro ?? '', v => v && A('espectro', v))),
    linha(u.cenario, lista([['chefe', u.chefe], ['mapa', u.mapa]], c.cenario, v => A('cenario', v))), linha(u.tempo, lista([5, 10, 15, 20].map(s => [s, s + ' ' + u.segundos]), c.segundos, v => A('segundos', +v))),
    linha(u.ligado, caixa(c.ligado, v => A('ligado', v))), E.empacotado && linha(u.inicio, caixa(E.inicio, v => A('inicio', v))), linha(u.idioma, lista([['pt', 'Português'], ['en', 'English']], c.idioma, v => A('idioma', v))),
    E.atualizacao && atualizacao(u, E.atualizacao),
    el('p', { className: 's', style: 'margin-top:14px;font-size:13px', textContent: u.fechar })];
}
function desenha() {
  const t = E.textos.ui, u = t; document.documentElement.lang = E.cfg.idioma === 'pt' ? 'pt-BR' : 'en';
  $('m').replaceChildren(...(E.situacao === 'lendo' ? [el('h1', { textContent: u.lendo }), el('div', { className: 'w' }, el('i'))] : E.situacao === 'vazio' || conectando ? telaConectar(u) : telaPronto(u)).filter(Boolean));
  $('f').textContent = `${u.creditos} v${E.versao}`;
}
window.app.estado(e => { if (E?.situacao === 'lendo' && e.situacao === 'pronto' && !e.erro) { conectando = false; colado = ''; } E = e; desenha(); if (e.situacao === 'vazio' && !conectando) conexao(true); });
P('estado').then(e => { E = e; desenha(); if (e.situacao === 'vazio') conexao(true); });
