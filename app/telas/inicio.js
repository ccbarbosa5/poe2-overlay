const $ = id => document.getElementById(id), P = window.app.pedir, calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;
let E, u, T, aba = 'Inicio', passo = 1, fonte = 'ninja', colado = '', coladoG = '', builds = [], espectros = null, atualizando = false, trocandoGuia = false, perguntando = false, antes = '', testou = null;
const num = v => Math.round(v).toLocaleString(lingua());
const bt = (t, f, c = '', o = {}) => el('button', { className: 'bt ' + c, onclick: f, ...o }, t);
const lista = (n, o, valor, muda) => { const s = el('select', { ariaLabel: n, onchange: () => muda(s.value) }, o.map(([v, t]) => el('option', { value: v, textContent: t }))); s.value = valor; return s; };
const chave = (n, v, f) => { const b = el('button', { className: 'tg', ariaLabel: n, onclick: () => f(!v) }); b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', v); return b; };
const linha = (n, c, sub) => el('div', { className: 'li' }, el('div', {}, el('b', { textContent: n }), sub && el('small', { textContent: sub, role: 'status' })), c);
const an = (e, i = 0) => { e.classList.add('an'); e.style.setProperty('--i', i); return e; };
const A = (k, v) => P('ajustar', k, v), idiomas = () => lista(u.idioma, [['en', 'English'], ['pt', 'Português']], E.cfg.idioma, v => A('idioma', v));
const vai = a => { aba = a; atualizando = trocandoGuia = perguntando = false; if (E.erro || E.erroGuia) P('limpar'); if (a === 'Info') P('previa'); desenha(); };
const erro = t => t && el('div', { className: 'er', role: 'alert', textContent: t });
const opcao = (i, t, s, sel, f) => { const b = el('button', { className: 'es' + (sel ? ' sel' : ''), onclick: f }, el('div', { className: 'slot' }, ic(i)), el('div', {}, el('h2', { textContent: t }), el('p', { textContent: s }))); b.setAttribute('aria-pressed', !!sel); return b; };
const ps = (n, ...f) => el('div', { className: 'ps' }, el('b', { textContent: n }), el('div', {}, f));
const painel = (titulo, ...f) => an(el('div', { className: 'pn painel' }, el('div', { className: 'den' }, titulo && [el('h2', { className: 'g', textContent: titulo }), el('div', { className: 'fio' }, el('i'))], f)), 1);
const coluna = (t, s, ...f) => el('div', { className: 'abs', style: 'left:52px;top:82px;width:410px' }, el('h1', { className: 'k', textContent: t }), el('p', { style: 'margin:12px 0 20px;font-size:18px;color:#d2c7b1', textContent: s }), f);
// campo de colar com o botao ao lado
function colar(id, valor, guarda, rotulo, f) {
  const b = bt(rotulo, () => f(valor()), 'pr', { style: 'height:50px', disabled: !valor().trim() });
  const t = el('textarea', { id, ariaLabel: u.cole, placeholder: u.dica, spellcheck: false, value: valor(), oninput: () => { guarda(t.value); b.disabled = !t.value.trim(); }, onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); b.click(); } } });
  return el('div', { style: 'display:flex;gap:10px;margin-top:10px' }, t, b);
}

// ---------------------------------------------------------------- conectar o personagem
function conectar() {
  const escolhe = f => async () => { fonte = f; if (f === 'pob') builds = await P('builds') ?? []; desenha(); };
  const campo = () => colar('codigo', () => colado, v => { colado = v; }, u.conectar, v => P('conectar', v));
  const corpo = {
    ninja: () => painel(u.ninjaT, ps(1, el('div', { style: 'display:flex;align-items:center;gap:18px' }, el('span', { style: 'flex:1', textContent: u.ninja1 }), bt([u.abrir, ic('sair')], () => P('ninja'), 'pq')), el('p', { className: 'm', style: 'margin-top:8px', textContent: u.ninjaNota })),
      ps(2, u.ninja2, el('div', { className: 'fake', ariaHidden: 'true' }, el('span', { style: 'left:26px;top:26px;font-size:21px;color:#c4ccd3', textContent: 'Import code for Path of Building' }), el('span', { className: 'c', textContent: 'eNrtPdtz27aXr...' }), el('span', { className: 'b' }, ic('copiar')))), ps(3, u.cole, campo())),
    pob: () => painel(u.pobT, ps(1, u.pob1), ps(2, u.pob2), ps(3, u.pob3, el('div', { style: 'margin-top:10px' }, builds.length ? el('div', { className: 'lista' }, builds.map(b => el('button', { textContent: b.nome, onclick: () => P('arquivo', b.arquivo) }))) : el('p', { className: 'm', textContent: u.pobNada }), el('div', { style: 'margin-top:12px' }, bt([ic('pasta'), u.arquivo], () => P('escolher'), 'pq'))))),
    codigo: () => painel(u.codigoT, el('p', { textContent: u.codigo1 }), el('p', { textContent: u.codigo2 }), campo()),
  };
  return [coluna(u.conecte, u.conecteSub, erro(E.erro), an(opcao('ninja', 'poe.ninja', u.ninjaSub, fonte === 'ninja', escolhe('ninja')), 0), an(opcao('pob', 'Path of Building 2', u.pobSub, fonte === 'pob', escolhe('pob')), 1), an(opcao('codigo', u.codigo, u.codigoSub, fonte === 'codigo', escolhe('codigo')), 2)), corpo[fonte]()];
}
// ---------------------------------------------------------------- build guia
function guiaForm() { return painel(u.guiaT, erro(E.erroGuia), ps(1, u.guia1, el('div', { style: 'margin-top:12px' }, bt([ic('pasta'), u.arquivo], () => P('guiaArquivo'), 'pr'))), ps(2, u.guia2, colar('codigoG', () => coladoG, v => { coladoG = v; }, u.adicionar, v => P('guia', v)))); }
function guiaTem() {
  const g = E.guia; return painel(g.nome, g.itens.length ? [el('h2', { textContent: u.guiaTem }), el('div', { className: 'itens' }, g.itens.map(i => { const [n, b] = nomes(i); return el('div', {}, el('div', { className: 'nome ' + (i.unico ? 'UNIQUE' : 'RARE'), textContent: n }), el('span', { className: 'm', textContent: i.unico ? u.unico : b ?? i.slot })); }))] : el('p', { textContent: u.guiaSem }));
}
const guiaBotoes = () => E.guia && !trocandoGuia && el('div', { style: 'display:flex;gap:10px' }, bt(u.guiaTrocar, () => { trocandoGuia = true; desenha(); }, 'pq'), bt(u.guiaTirar, () => P('semGuia'), 'pq'));
const telaGuia = () => [coluna(u.abaGuia, u.guiaSub, trocandoGuia ? bt(u.voltar, () => { trocandoGuia = false; P('limpar'); desenha(); }, 'pq') : guiaBotoes()), E.guia && !trocandoGuia ? guiaTem() : guiaForm()];
// ---------------------------------------------------------------- quanto mostrar
const niveis = () => [['simples', u.simples, u.simplesSub], ['detalhado', u.detalhado, u.detalhadoSub], ['tudo', u.tudo, u.tudoSub]].map(([k, t, s], i) => an(opcao(k, t, s, E.nivel === k, () => P('nivel', k)), i));
const previa = (x, w) => el('div', { className: 'abs', style: `left:${x}px;top:84px;width:${w}px` }, el('p', { className: 'm', style: 'text-align:center;margin-bottom:10px', textContent: u.previa }), E.recentes[0] ?? E.amostra ? el('div', { id: 'previa' }, veredito(E.recentes[0] ?? E.amostra, T, E.cfg.mostra)) : el('p', { className: 'm', style: 'text-align:center;margin-top:60px', textContent: T.calculando }));
function telaInfo() {
  const marca = k => { const v = E.cfg.mostra.includes(k), b = el('button', { className: 'op', onclick: () => A('mostra', v ? E.cfg.mostra.filter(x => x !== k) : [...E.cfg.mostra, k]) }, el('i', {}, ic('ok')), el('span', { textContent: T.grupo[k] })); b.dataset.op = k; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', v); return b; };
  return [el('div', { className: 'abs', style: 'left:40px;top:82px;width:330px' }, el('h1', { className: 'k', style: 'font-size:34px', textContent: u.infoT }), el('p', { style: 'margin:12px 0 18px', textContent: u.infoSub }), niveis()),
    an(el('div', { className: 'abs', style: 'left:398px;top:84px;width:318px' }, el('h2', { style: 'margin-bottom:8px', textContent: u.infoLista }), E.opcoes.map(marca), el('p', { className: 'm', style: 'font-size:15px;margin-top:12px', textContent: u.infoNota })), 1), previa(744, 420)];
}
const telaTeste = () => [el('div', { className: 'abs', style: 'left:52px;top:82px;width:480px' }, el('h1', { className: 'k', textContent: u.testeT }), el('p', { style: 'margin:12px 0 14px;font-size:18px', textContent: u.testeSub }), el('p', { role: 'status', className: testou ? 'v' : 'm', style: 'margin-bottom:18px', textContent: testou ? enche(u.testeOk, testou) : u.testeEspera }), niveis()), previa(640, 432)];
// ---------------------------------------------------------------- inicio
function telaInicio() {
  const b = E.build, dias = Math.floor((Date.now() - E.cfg.quando) / 864e5), nome = b.ascendencia && b.ascendencia !== 'None' ? b.ascendencia : b.classe, idade = dias < 1 ? u.atualizado : dias < 2 ? u.ontem : enche(u.antigo, dias);
  const d = (n, v) => el('div', {}, el('div', { className: 'm', textContent: n }), el('div', { className: 'num', textContent: num(v) }));
  const card = (r, i) => { const [n, base] = nomes(r), l = (t, v) => el('div', { className: 'dl' }, el('span', { className: 'm', textContent: t }), el('b', { className: tom(v), textContent: v == null ? '' : pct(v, T) })); return an(el('button', { className: 'pn ' + r.cor, onclick: () => P('rever', i) }, el('div', { className: 'den cv' }, el('div', { style: 'display:flex;gap:13px;align-items:center' }, el('div', { className: 'slot' }, ic(iconeDe(r.slot))), el('div', { style: 'min-width:0' }, el('div', { className: 'nome ' + r.raridade, textContent: n }), el('div', { className: 'm', style: 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis', textContent: base ?? '' }))), el('div', { className: 't', textContent: r.titulo }), l(u.dano, r.dano), l(u.aguenta, r.defesa))), i + 1); };
  const nova = E.atualizacao?.fase === 'pronta', semSpectre = b.espectro && !b.espectro.definido;
  return [el('div', { className: 'abs', style: 'left:52px;top:98px;width:560px' }, el('h1', { textContent: nome }), el('p', { style: 'font-size:20px;margin:10px 0 26px;color:#c9bda6', textContent: `${enche(u.nivel, b.nivel, b.classe)}, ${idade}${dias >= 3 ? '. ' + u.trocouItem : ''}` }), el('div', { style: 'display:flex;gap:46px' }, d(u.dano, b.dps), d(u.aguenta, b.stats.TotalEHP)),
      el('div', { style: 'display:flex;gap:12px;margin-top:30px' }, bt(u.atualizarEq, () => { atualizando = true; desenha(); }, 'pr'), bt(u.trocarPers, () => { perguntando = true; desenha(); }))),
    el('div', { className: 'abs', style: 'left:640px;right:36px;top:76px;z-index:2' }, erro(E.erro), nova && el('div', { className: 'av' }, el('span', { textContent: enche(u.nova, E.atualizacao.versao) }), bt(u.atualizar, () => P('atualizar'), 'pr pq')), semSpectre && el('div', { className: 'av' }, el('span', { textContent: u.espectroSub }), bt(u.escolher, () => vai('Personagem'), 'pq'))),
    el('div', { className: 'abs', style: 'left:36px;right:36px;top:422px;display:flex;align-items:center;gap:18px' }, el('h2', { textContent: u.recentes }), el('span', { style: 'flex:1;height:1px;background:linear-gradient(90deg,#6f5a35,transparent)' }), bt([ic('olho'), u.escolherInfo], () => vai('Info'), 'pq', { id: 'escolher' })),
    el('div', { className: 'cards' }, E.recentes.length ? E.recentes.map(card) : el('div', { className: 'vazio' }, el('span', { textContent: u.recentesVazio }), bt(u.exemplo, () => P('exemplo'), 'pq'))),
    el('div', { className: 'pe' }, chave(u.mostrar, E.cfg.ligado, v => A('ligado', v)), el('b', { textContent: E.cfg.ligado ? u.ligado : u.desligado }), E.cfg.ligado && el('span', { textContent: u.comoUsar }), el('span', { style: 'margin-left:auto' }, u.abaGuia + ': ', el('b', { textContent: E.guia?.nome ?? u.semGuia })))];
}
// ---------------------------------------------------------------- personagem e ajustes
function telaPersonagem() {
  const b = E.build, c = E.cfg; if (b.espectro && !espectros) { espectros = []; P('espectros').then(l => { espectros = l ?? []; desenha(); }); }
  return [coluna(u.abaPersonagem, `${b.ascendencia && b.ascendencia !== 'None' ? b.ascendencia : b.classe}, ${enche(u.nivel, b.nivel, b.classe)}`, erro(E.erro), el('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' }, bt(u.atualizarEq, () => { atualizando = true; desenha(); }, 'pr'), bt(u.trocarPers, () => { perguntando = true; desenha(); }))),
    painel(u.persT, el('div', {}, b.habilidades.length > 0 && linha(u.habilidade, lista(u.habilidade, b.habilidades.map(h => [h.chave, h.chave === 'lacaios' ? u.lacaios : h.nome]), b.principal, v => A('principal', v))),
      b.espectro && linha(u.espectro, lista(u.espectro, [['', b.espectro.nome ?? u.escolha + '...'], ...(espectros ?? []).map(x => [x.id, x.nome])], c.espectro ?? '', v => v && A('espectro', v)), !b.espectro.definido && u.espectroSub), linha(u.cenario, lista(u.cenario, [['chefe', u.chefe], ['mapa', u.mapa]], c.cenario, v => A('cenario', v)))))];
}
function telaAjustes() {
  const c = E.cfg, a = E.atualizacao;
  const at = a && bt(a.fase === 'pronta' ? u.atualizar : a.fase === 'procurando' ? u.procurando : a.fase === 'baixando' ? enche(u.baixando, a.pct) : u.procurar, () => P(a.fase === 'pronta' ? 'atualizar' : 'procurar'), 'pq' + (a.fase === 'pronta' ? ' pr' : ''), { disabled: a.fase === 'procurando' || a.fase === 'baixando' });
  return [coluna(u.abaAjustes, u.fechar), painel(null, el('div', {}, linha(u.idioma, idiomas()), linha(u.escolherInfo, bt([ic('olho'), u.abaInfo], () => vai('Info'), 'pq')), linha(u.mostrar, chave(u.mostrar, c.ligado, v => A('ligado', v))), linha(u.tempo, lista(u.tempo, [5, 10, 15, 20].map(s => [s, `${s} ${u.segundos}`]), c.segundos, v => A('segundos', +v))), E.empacotado && linha(u.inicio, chave(u.inicio, E.inicio, v => A('inicio', v))), linha(`${u.versao} ${E.versao}`, at, { em_dia: u.emDia, falhou: u.falhou }[a?.fase])), el('p', { className: 'm', style: 'font-size:15px;margin-top:auto', textContent: u.creditos }))];
}
// ---------------------------------------------------------------- moldura
function pergunta() {
  const fecha = () => { perguntando = false; desenha(); }, b = E.build;
  return el('div', { id: 'pergunta', role: 'dialog', ariaModal: 'true', ariaLabel: u.trocarT, onkeydown: e => { if (e.key === 'Escape') fecha(); } }, el('div', { className: 'pn' }, el('div', { className: 'den' }, el('h2', { textContent: u.trocarT }), el('p', { textContent: enche(u.trocarSub, b.ascendencia && b.ascendencia !== 'None' ? b.ascendencia : b.classe) }), el('div', { style: 'display:flex;gap:10px;justify-content:flex-end' }, bt(u.cancelar, fecha, '', { id: 'nao' }), bt(u.trocarSim, () => { perguntando = false; passo = 1; colado = ''; aba = 'Inicio'; P('esquecer'); }, 'pr')))));
}
function passos() {
  const segue = passo === 2 ? [bt(E.guia ? u.continuar : u.pular, () => { passo = 3; testou = null; P('previa'); desenha(); }, E.guia ? 'pr' : '')] : passo === 3 ? [bt(u.voltar, () => { passo = 2; desenha(); }), bt(u.concluir, () => { aba = 'Inicio'; A('preparado', true); }, 'pr')] : [];
  return el('div', { className: 'passos' }, [u.passo1, u.passo2, u.passo3].map((t, i) => el('span', { className: i + 1 === passo ? 'on' : '', textContent: t })), el('span', { style: 'margin-left:auto;display:flex;gap:10px' }, segue));
}
function desenha() {
  T = E.textos; u = T.ui; document.documentElement.lang = E.cfg.idioma === 'pt' ? 'pt-BR' : 'en';
  const vazio = E.situacao === 'vazio', preparando = vazio || !E.cfg.preparado, lendo = E.situacao === 'lendo';
  if (vazio) passo = 1; else if (preparando && passo === 1 && !lendo) passo = 2;
  const nome = lendo ? 'lendo' : preparando ? 'p' + passo + (passo === 1 ? fonte : '') : atualizando ? 'conectar' + fonte : aba + trocandoGuia;
  const telas = { Inicio: telaInicio, Personagem: telaPersonagem, Guia: telaGuia, Info: telaInfo, Ajustes: telaAjustes };
  const corpo = lendo ? [el('div', { className: 'abs', style: 'left:52px;top:300px;width:600px' }, el('h1', { className: 'k', role: 'status', textContent: u.lendo }))] : preparando ? [...(passo === 1 ? conectar() : passo === 2 ? [coluna(u.abaGuia, u.guiaSub, guiaBotoes()), E.guia && !trocandoGuia ? guiaTem() : guiaForm()] : telaTeste()), passos()] : atualizando ? [...conectar(), el('div', { className: 'passos' }, bt(u.voltar, () => { atualizando = false; P('limpar'); desenha(); }, 'pq'))] : telas[aba]();
  const foco = document.activeElement?.id || document.activeElement?.dataset?.op, rola = document.querySelector('.painel .den')?.scrollTop;
  $('m').className = nome === antes ? '' : 'entra'; $('m').replaceChildren(...corpo.flat().filter(Boolean)); if (perguntando) $('m').append(pergunta());
  document.body.className = lendo || (!preparando && !atualizando && aba === 'Inicio') ? 'capa' : 'lado';
  $('topo').inert = perguntando; $('topo').replaceChildren(el('div', { className: 'marca' }, ic('marca'), 'PoE2 Overlay'), el('nav', { className: 'abas' }, !preparando && ['Inicio', 'Personagem', 'Guia', 'Info', 'Ajustes'].map(a => { const b = el('button', { className: a === aba && !atualizando ? 'on' : '', textContent: u['aba' + a], disabled: lendo, onclick: () => vai(a) }); b.dataset.aba = a; if (a === aba) b.setAttribute('aria-current', 'page'); return b; })), el('div', { className: 'jan' }, preparando && idiomas(), el('button', { ariaLabel: u.minimizar, onclick: () => P('minimizar') }, ic('menos')), el('button', { ariaLabel: u.fecharJ, onclick: () => P('fechar') }, ic('fechar'))));
  if (nome === antes) { (foco && ($(foco) ?? document.querySelector(`[data-op="${foco}"]`)))?.focus?.(); const d = document.querySelector('.painel .den'); if (d && rola) d.scrollTop = rola; }
  const pv = document.querySelector('#previa .pn'); if (pv) cabe(pv, 590);
  if (perguntando) $('nao').focus(); antes = nome;
}
// O movimento para quando a janela perde o foco: o jogo fica com a placa de video
const anda = () => { const v = $('arte'); !calmo && document.hasFocus() && !document.hidden ? v.play().catch(() => {}) : v.pause(); };
for (const [o, e] of [[window, 'focus'], [window, 'blur'], [document, 'visibilitychange']]) o.addEventListener(e, anda);
window.app.estado(e => {
  if (E?.situacao === 'lendo' && e.situacao === 'pronto' && !e.erro) { atualizando = false; colado = ''; }
  if (E && e.guia && JSON.stringify(e.guia) !== JSON.stringify(E.guia)) { trocandoGuia = false; coladoG = ''; }
  if (e.recentes[0] && e.recentes[0].nome !== E?.recentes[0]?.nome) testou = nomes(e.recentes[0])[0];
  const pede = !e.amostra && !e.recentes[0] && e.situacao === 'pronto' && (E?.amostra || E?.situacao === 'lendo') && (aba === 'Info' || passo === 3);
  E = e; desenha(); if (pede) P('previa');
});
window.app.ir(a => { if (E?.situacao === 'pronto' && E.cfg.preparado && a === 'info') vai('Info'); });
P('estado').then(e => { E = e; desenha(); anda(); });
