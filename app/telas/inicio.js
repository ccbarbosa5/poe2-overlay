const $ = id => document.getElementById(id), P = window.app.pedir, calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;
let E, u, T, aba = 'Inicio', passo = 1, fonte = 'ninja', colado = '', coladoG = '', builds = [], espectros = null, atualizando = false, trocandoGuia = false, perguntando = false, antes = '', testou = null, verAjustes = false, busca = null, gravando = null, erroTecla = false, pecaC = null;
const num = v => Math.round(v).toLocaleString(lingua());
const bt = (t, f, c = '', o = {}) => el('button', { className: 'bt ' + c, onclick: f, ...o }, t);
const lista = (n, o, valor, muda) => { const s = el('select', { ariaLabel: n, onchange: () => muda(s.value) }, o.map(([v, t]) => el('option', { value: v, textContent: t }))); s.value = valor; return s; };
const chave = (n, v, f) => { const b = el('button', { className: 'tg', ariaLabel: n, onclick: () => f(!v) }); b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', v); return b; };
const linha = (n, c, sub) => el('div', { className: 'li' }, el('div', {}, el('b', { textContent: n }), sub && el('small', { textContent: sub, role: 'status' })), c);
const an = (e, i = 0) => { e.classList.add('an'); e.style.setProperty('--i', i); return e; };
const A = (k, v) => P('ajustar', k, v), idiomas = () => lista(u.idioma, [['en', 'English'], ['pt', 'Português']], E.cfg.idioma, v => A('idioma', v));
const tecla = () => E.cfg.atalho ?? 'Ctrl+C', classeDe = b => b.ascendencia && b.ascendencia !== 'None' ? b.ascendencia : b.classe;
const retrato = b => { const f = n => `arte/classes/${n.toLowerCase().replaceAll(' ', '-')}.webp`, i = el('img', { alt: '', draggable: false, src: f(classeDe(b)) }); i.onerror = () => { i.onerror = () => i.parentNode?.remove(); i.src = f(b.classe); }; return el('div', { className: 'ret' }, i); };
const vai = a => { aba = a; busca = pecaC = gravando = null; erroTecla = false; atualizando = trocandoGuia = perguntando = false; if (E.erro || E.erroGuia) P('limpar'); if (a === 'Info') P('previa'); if (a === 'Comparar') P('comparar'); desenha(); };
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
    ninja: () => { const abre = (t, r, f) => el('div', { style: 'display:flex;align-items:center;gap:18px' }, el('span', { style: 'flex:1', textContent: t }), bt([r, ic('sair')], f, 'pq')), passo = (alvo, t) => el('div', {}, el('div', { className: 'cx' }, alvo), t), copia = passo(el('span', { className: 'v3' }, el('code', { textContent: 'eNrtPdtz...' }), el('span', { className: 'alvo' }, ic('copiar'))), u.ninjaC), seta = () => el('i', { textContent: '›' });
      if (atualizando && E.cfg.pagina) return painel(u.ninjaT, ps(1, abre(u.pagina1, u.abrirPagina, () => P('pagina'))), ps(2, u.ninja2b, el('div', { className: 'trio', style: 'grid-template-columns:240px' }, copia)), ps(3, u.cole, campo()));
      return painel(u.ninjaT, ps(1, abre(u.ninja1, u.abrir, () => P('ninja')), el('p', { className: 'm', style: 'margin-top:8px;font-size:16px;line-height:1.3', textContent: u.ninjaNota })),
        ps(2, u.ninja2, el('div', { className: 'trio', ariaHidden: 'true' }, passo(el('span', { className: 'alvo v1', textContent: 'POE 2 Characters' }), u.ninjaP), seta(), passo(el('span', { className: 'alvo v2', textContent: u.ninjaS }), u.ninjaN), seta(), copia)), ps(3, u.ninja3, campo(), el('p', { className: 'm', style: 'margin-top:8px;font-size:16px;line-height:1.3', textContent: u.ninjaDica }))); },
    pob: () => painel(u.pobT, ps(1, u.pob1), ps(2, u.pob2), ps(3, u.pob3, el('div', { style: 'margin-top:10px' }, builds.length ? el('div', { className: 'lista' }, builds.map(b => el('button', { textContent: b.nome, onclick: () => P('arquivo', b.arquivo) }))) : el('p', { className: 'm', textContent: u.pobNada }), el('div', { style: 'margin-top:12px' }, bt([ic('pasta'), u.arquivo], () => P('escolher'), 'pq'))))),
    codigo: () => painel(u.codigoT, el('p', { textContent: u.codigo1 }), el('p', { textContent: u.codigo2 }), campo()),
  };
  return [coluna(u.conecte, u.conecteSub, erro(E.erro), E.recado && el('div', { className: 'av', role: 'status', textContent: enche(u.paginaOk, E.recado) }), an(opcao('ninja', 'poe.ninja', u.ninjaSub, fonte === 'ninja', escolhe('ninja')), 0), an(opcao('pob', 'Path of Building 2', u.pobSub, fonte === 'pob', escolhe('pob')), 1), an(opcao('codigo', u.codigo, u.codigoSub, fonte === 'codigo', escolhe('codigo')), 2), el('p', { className: 'm', style: 'font-size:15px;line-height:1.35;margin-top:14px', textContent: u.nomeAviso })), corpo[fonte]()];
}
// ---------------------------------------------------------------- build guia
const LUGARES = { 'Weapon 1': [0, 0, 144, 270], 'Weapon 2': [458, 0, 144, 270], Helmet: [231, 0, 140, 116], 'Body Armour': [231, 126, 140, 196], Belt: [231, 332, 140, 72], Amulet: [381, 54, 67, 62], 'Ring 1': [154, 126, 67, 67], 'Ring 2': [381, 126, 67, 67], 'Ring 3': [154, 49, 67, 67], Gloves: [81, 280, 140, 124], Boots: [381, 280, 140, 124] };
function inventario(itens) {
  const posto = {}, sobra = []; // cada item no seu lugar; anel ou arma sem lugar certo vai para o proximo livre
  for (const i of itens) { const k = [i.lugar, i.slot, ...[1, 2, 3].map(n => `${i.slot} ${n}`)].find(k => LUGARES[k] && !posto[k] && (k !== 'Ring 3' || i.lugar === k || posto['Ring 2'])); k ? posto[k] = i : sobra.push(i); }
  const lugar = ([x, y, w, h]) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px`, tira = () => $('dica')?.remove();
  const mostra = (i, b) => { tira(); const [n, base] = nomes(i), q = b.getBoundingClientRect(), d = el('div', { className: 'pn', id: 'dica' }, el('div', { className: 'den' }, el('div', { className: 'nome ' + (i.unico ? 'UNIQUE' : 'RARE'), textContent: n }), base && el('div', { className: 'nome base ' + (i.unico ? 'UNIQUE' : 'RARE'), style: 'font-size:16px', textContent: base }), i.linhas.length > 0 && el('div', { className: 'fio', style: 'margin:7px 0' }, el('i')), i.linhas.map(l => el('p', { textContent: l })))); $('m').append(d); cabe(d, 640); const z = d.getBoundingClientRect(), k = +d.style.zoom || 1; d.style.left = Math.max(12, q.left - z.width - 10) / k + 'px'; d.style.top = Math.min(Math.max(66, q.top), 744 - z.height) / k + 'px'; };
  const casa = ([k, p]) => { const i = posto[k]; if (!i) return k === 'Ring 3' ? null : el('div', { className: 'of', style: lugar(p) }); const [n] = nomes(i), r = i.unico ? 'UNIQUE' : 'RARE', b = el('button', { className: 'r' + r, style: lugar(p), ariaLabel: `${n}, ${i.linhas.join(', ')}`, onfocus: () => mostra(i, b), onblur: tira }, figura(k, i.peca), p[2] > 100 && el('b', { className: r, textContent: n })); b.onmouseenter = () => mostra(i, b); b.onmouseleave = tira; b.dataset.lugar = k; return b; };
  return [el('p', { className: 'm', style: 'text-align:center;margin:-6px 0 -4px', textContent: u.guiaPasse }), el('div', { className: 'inv' }, Object.entries(LUGARES).map(casa)), sobra.length > 0 && el('p', { className: 'm', textContent: sobra.map(i => nomes(i)[0]).join(', ') })];
}
function guiaForm() { return painel(u.guiaT, erro(E.erroGuia), ps(1, u.guia1, el('div', { style: 'margin-top:12px' }, bt([ic('pasta'), u.arquivo], () => P('guiaArquivo'), 'pr'))), ps(2, u.guia2, colar('codigoG', () => coladoG, v => { coladoG = v; }, u.adicionar, v => P('guia', v)))); }
function guiaTem() {
  const g = E.guia; return painel(g.nome, g.itens.length ? inventario(g.itens) : el('p', { textContent: u.guiaSem }));
}
const guiaBotoes = () => E.guia && !trocandoGuia && el('div', { style: 'display:flex;gap:10px' }, bt(u.guiaTrocar, () => { trocandoGuia = true; desenha(); }, 'pq'), bt(u.guiaTirar, () => P('semGuia'), 'pq'));
const telaGuia = () => [coluna(u.abaGuia, u.guiaSub, trocandoGuia ? bt(u.voltar, () => { trocandoGuia = false; P('limpar'); desenha(); }, 'pq') : guiaBotoes()), E.guia && !trocandoGuia ? guiaTem() : guiaForm()];
// ---------------------------------------------------------------- comparar com o guia
const COR = { sobe: 'sobe', depende: 'troca' }, CASAS = { ...LUGARES, Amulet: [376, 49, 77, 67], 'Ring 1': [149, 126, 77, 67], 'Ring 2': [376, 126, 77, 67], 'Ring 3': [149, 49, 77, 67] };
const ganho = l => (l.dano ?? 0) >= (l.defesa ?? 0) ? [l.dano, u.danoP] : [l.defesa, u.defesaP];
function rotulo(l, fina) {
  if (!(l.estado in COR)) return fina ? { igual: '=', fora: '–', nada: '?' }[l.estado] ?? u.ficaP : { igual: u.igualG, fora: u.foraG, nada: u.nadaG }[l.estado] ?? u.fica;
  const [v, n] = ganho(l); return fina ? pct(v, T) : `${pct(v, T)} ${n}`;
}
const abre = s => { pecaC = s; desenha(); };
function telaComparar() {
  const c = E.comp, temGuia = E.guia?.itens?.length, pronto = c?.lugares && !c.falhou;
  const lado = (l, k) => l[k] == null ? '' : el('div', {}, el('span', { textContent: (k === 'dano' ? u.dano : u.aguenta) + ' ' }), el('b', { className: tom(l[k]), textContent: pct(l[k], T) }));
  const fila = pronto ? c.melhorar.map((s, i) => { const l = c.lugares.find(x => x.slot === s), b = el('button', { className: 'pri' + (pecaC === s ? ' on' : ''), onclick: () => abre(s) }, el('b', { textContent: i + 1 }), el('div', { className: 'slot' }, figura(l.slot, l.peca)), el('div', { style: 'min-width:0' }, el('div', { className: 'nome ' + (l.unico ? 'UNIQUE' : 'RARE'), textContent: l.nome }), el('p', { textContent: l.estado === 'depende' ? l.avisos[0] ?? (l.dano < 0 ? u.trocaD : l.defesa < 0 ? u.trocaS : l.titulo) : l.meu ? enche(u.noLugar, l.meu.nome) : u.vazioL })), el('div', { className: 'n' }, lado(l, 'dano'), lado(l, 'defesa'))); b.dataset.pri = s; return b; }) : [];
  const esq = el('div', { className: 'abs', style: 'left:36px;top:80px;width:456px' }, el('h1', { className: 'k', style: 'font-size:36px', textContent: u.compT }), el('p', { style: 'margin:8px 0 14px;color:#d2c7b1', textContent: temGuia ? u.compSub : u.compSem }), !temGuia ? bt(u.guiaT, () => vai('Guia'), 'pr') : pronto && !fila.length ? el('p', { className: 'v', textContent: u.compNada }) : el('div', { className: 'fila' }, fila.map(an)));
  const l = pronto && c.lugares.find(x => x.slot === pecaC); if (l) return [esq, doisLados(l)];
  if (!temGuia) return [esq];
  if (!pronto) return [esq, painel(u.compLado, el('div', { style: 'margin:auto;text-align:center;width:360px' }, c?.falhou ? [el('p', { style: 'margin-bottom:16px', textContent: u.compFalhou }), bt(u.tentar, () => P('comparar'), 'pr')] : [el('p', { role: 'status', textContent: enche(u.compMede, c?.feito ?? 0, c?.total ?? temGuia) }), el('div', { className: 'barra' }, el('i', { style: `width:${100 * (c?.feito ?? 0) / (c?.total ?? 1)}%` }))]))];
  const casa = ([k, [x, y, w, h]]) => { const l = c.lugares.find(x => x.slot === k), pos = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`, fina = w < 100; if (!l) return k === 'Ring 3' ? null : el('div', { className: 'of', style: pos }); const t = rotulo(l, fina), b = el('button', { className: `casa ${COR[l.estado] ?? 'fica'}${fina ? ' fina' : ''}`, style: pos, ariaLabel: `${l.nome ?? l.meu?.nome}: ${rotulo(l)}`, title: l.nome ?? l.meu?.nome ?? '', onclick: () => abre(k) }, figura(k, l.peca ?? l.meu?.tipo), el('em', { textContent: t })); b.dataset.casa = k; return b; };
  const leg = (c, t) => el('span', {}, el('i', { className: c }), t);
  return [esq, painel(u.compLado, el('div', { className: 'leg' }, leg('sobe', u.sobe), leg('troca', u.depende), leg('fica', u.fica)), el('div', { className: 'inv' }, Object.entries(CASAS).map(casa)), el('p', { className: 'm', style: 'text-align:center', textContent: u.compClique }))];
}
function doisLados(l) { // a peca escolhida: o que a pessoa usa e o que a guia pede
  const item = (t, i, unico) => el('div', { className: 'ld' }, el('h3', { textContent: t }), i ? [el('div', { className: 'slot' }, figura(l.slot, i.peca)), el('div', { className: 'nome ' + (unico ? 'UNIQUE' : i.raridade ?? 'RARE'), textContent: i.nome }), i.base && el('div', { className: 'nome base ' + (unico ? 'UNIQUE' : i.raridade ?? 'RARE'), textContent: i.base }), el('div', { className: 'fio' }, el('i')), i.linhas.map(x => el('p', { textContent: x }))] : el('p', { className: 'm', textContent: u.vazioS }));
  const cor = { sobe: 'v', depende: 'd' }[l.estado] ?? 'z', num = (n, v) => v == null ? null : el('div', {}, n, el('b', { className: tom(v), textContent: pct(v, T) }));
  return painel(null, el('div', { style: 'display:flex;align-items:center;gap:14px' }, bt(u.voltar, () => abre(null), 'pq', { id: 'voltaC' }), el('h2', { className: 't2 ' + cor, textContent: l.titulo && l.estado !== 'igual' ? l.titulo : rotulo(l) })), l.dano != null || l.defesa != null ? el('div', { className: 'duas' }, num(u.dano, l.dano), num(u.aguenta, l.defesa)) : null, el('div', { className: 'lados' }, item(u.seu, l.meu && { ...l.meu, peca: l.meu.tipo }, l.meu?.unico), item(u.daGuia, l.nome && l, l.unico)), l.avisos.map(a => el('p', { className: 'm', textContent: a })), l.medio && el('p', { className: 'm', textContent: u.mediaU }));
}
// ---------------------------------------------------------------- quanto mostrar
const niveis = () => [['simples', u.simples, u.simplesSub], ['detalhado', u.detalhado, u.detalhadoSub], ['tudo', u.tudo, u.tudoSub]].map(([k, t, s], i) => an(opcao(k, t, s, E.nivel === k, () => P('nivel', k)), i));
const previa = (x, w) => el('div', { className: 'abs', style: `left:${x}px;top:84px;width:${w}px` }, el('p', { className: 'm', style: 'text-align:center;margin-bottom:10px', textContent: u.previa }), E.recentes[0] ?? E.amostra ? el('div', { id: 'previa' }, veredito(E.recentes[0] ?? E.amostra, T, E.cfg.mostra)) : el('p', { className: 'm', style: 'text-align:center;margin-top:60px', textContent: T.calculando }));
function telaInfo() {
  const marca = k => { const v = E.cfg.mostra.includes(k), b = el('button', { className: 'op', onclick: () => A('mostra', v ? E.cfg.mostra.filter(x => x !== k) : [...E.cfg.mostra, k]) }, el('i', {}, ic('ok')), el('span', { textContent: T.grupo[k] })); b.dataset.op = k; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', v); return b; };
  return [el('div', { className: 'abs', style: 'left:40px;top:82px;width:330px' }, el('h1', { className: 'k', style: 'font-size:34px', textContent: u.infoT }), el('p', { style: 'margin:12px 0 18px', textContent: u.infoSub }), niveis()),
    an(el('div', { className: 'abs', style: 'left:398px;top:84px;width:318px' }, el('h2', { style: 'margin-bottom:8px', textContent: u.infoLista }), E.opcoes.map(marca), el('p', { className: 'm', style: 'font-size:15px;margin-top:12px', textContent: u.infoNota })), 1), previa(744, 420)];
}
const telaTeste = () => [el('div', { className: 'abs', style: 'left:52px;top:82px;width:480px' }, el('h1', { className: 'k', textContent: u.testeT }), el('p', { style: 'margin:12px 0 14px;font-size:18px', textContent: enche(u.testeSub, tecla()) }), el('p', { role: 'status', className: testou ? 'v' : 'm', style: 'margin-bottom:18px', textContent: testou ? enche(u.testeOk, testou) : u.testeEspera }), niveis()), previa(640, 432)];
// ---------------------------------------------------------------- inicio
function telaInicio() {
  const b = E.build, dias = Math.floor((Date.now() - E.cfg.quando) / 864e5), nome = E.cfg.nome || classeDe(b), idade = dias < 1 ? u.atualizado : dias < 2 ? u.ontem : enche(u.antigo, dias);
  const d = (n, v) => el('div', {}, el('div', { className: 'm', textContent: n }), el('div', { className: 'num', textContent: num(v) }));
  const card = (r, i) => { const [n, base] = nomes(r), l = (t, v) => el('div', { className: 'dl' }, el('span', { className: 'm', textContent: t }), el('b', { className: tom(v), textContent: v == null ? '' : pct(v, T) })); const eq = r.vestido ? el('div', { className: 'eqc' }, el('b', { className: 'v' }, ic('ok'), u.vestido), E.desfaz && bt(u.desfazer, () => P('desequipar'), 'mn')) : r.texto && !r.igual && el('div', { className: 'eqc' }, bt(u.equipei, () => P('equipar', i), 'mn'));
    return an(el('div', { className: 'pn ' + r.cor }, el('div', { className: 'den cv' }, el('button', { className: 'vr', ariaLabel: n, onclick: () => P('rever', i) }), el('div', { style: 'display:flex;gap:13px;align-items:center' }, el('div', { className: 'slot' }, figura(r.slot, r.peca)), el('div', { style: 'min-width:0' }, el('div', { className: 'nome ' + r.raridade, textContent: n }), el('div', { className: 'm', style: 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis', textContent: base ?? '' }))), el('div', { className: 't', textContent: r.titulo }), el('div', { className: 'dls' }, l(u.dano, r.dano), l(u.aguenta, r.defesa)), eq)), i + 1); };
  const nova = E.atualizacao?.fase === 'pronta', semSpectre = b.espectro && !b.espectro.definido;
  return [el('div', { className: 'abs', style: 'left:52px;top:88px;width:660px' }, el('div', { className: 'eu' }, retrato(b), el('div', { style: 'min-width:0' }, el('h1', { style: `overflow-wrap:anywhere;font-size:${nome.length > 22 ? 30 : nome.length > 14 ? 38 : 50}px`, textContent: nome }), el('p', { style: 'font-size:19px;margin-top:8px;color:#c9bda6', textContent: `${E.cfg.nome ? enche(u.nivel, b.nivel, classeDe(b)) : enche(u.soNivel, b.nivel)}, ${idade}` }))), el('div', { style: 'display:flex;gap:46px;margin-top:20px' }, d(u.dano, b.dps), d(u.aguenta, b.stats.TotalEHP)),
      ),
    el('div', { className: 'av abs lembra' }, el('div', {}, el('b', { textContent: u.subiu }), el('span', { textContent: enche(u.subiuSub, E.cfg.atalhoEq) })), el('div', { style: 'display:flex;gap:10px' }, bt(u.atualizarEq, () => { atualizando = true; desenha(); }, 'pr pq'), bt(u.trocarPers, () => { perguntando = true; desenha(); }, 'pq'))),
    el('div', { className: 'abs', style: 'left:640px;right:36px;top:76px;z-index:2' }, erro(E.erro), nova && el('div', { className: 'av' }, el('span', { textContent: enche(u.nova, E.atualizacao.versao) }), bt(u.atualizar, () => P('atualizar'), 'pr pq')), semSpectre && el('div', { className: 'av' }, el('span', { textContent: u.espectroSub }), bt(u.escolher, () => { vai('Personagem'); busca = ''; desenha(); }, 'pq'))),
    el('div', { className: 'abs', style: 'left:36px;right:36px;top:422px;display:flex;align-items:center;gap:18px' }, el('h2', { textContent: u.recentes }), el('span', { style: 'flex:1;height:1px;background:linear-gradient(90deg,#6f5a35,transparent)' }), bt([ic('olho'), u.escolherInfo], () => vai('Info'), 'pq', { id: 'escolher' })),
    el('div', { className: 'cards' }, E.recentes.length ? E.recentes.map(card) : el('div', { className: 'vazio' }, el('span', { textContent: u.recentesVazio }), bt(u.exemplo, () => P('exemplo'), 'pq'))),
    el('div', { className: 'pe' }, chave(u.mostrar, E.cfg.ligado, v => A('ligado', v)), el('b', { textContent: E.cfg.ligado ? u.ligado : u.desligado }), E.cfg.ligado && el('span', { textContent: enche(u.comoUsar, tecla()) }), el('span', { style: 'margin-left:auto' }, u.abaGuia + ': ', el('b', { textContent: E.guia?.nome ?? u.semGuia })))];
}
// ---------------------------------------------------------------- personagem e ajustes
function telaPersonagem() {
  const b = E.build, c = E.cfg; if (b.espectro && !espectros) { espectros = []; P('espectros').then(l => { espectros = l ?? []; desenha(); }); }
  // busca do Spectre: a lista filtra enquanto a pessoa digita
  const acha = () => {
    const l = el('div', { className: 'lista' }), escolhe = x => { busca = null; A('espectro', x.id); }, achados = () => { const p = busca.toLowerCase().split(/\s+/).filter(Boolean); return (espectros ?? []).filter(x => p.every(q => x.nome.toLowerCase().includes(q))); };
    const enchel = () => { const r = achados(); l.replaceChildren(...(r.length ? r.map(x => el('button', { textContent: x.nome, onclick: () => escolhe(x) })) : [el('p', { className: 'm', role: 'status', textContent: espectros?.length ? u.nadaAchado : T.calculando })])); };
    const i = el('input', { type: 'text', id: 'buscaE', placeholder: u.buscar, ariaLabel: u.buscar, value: busca, spellcheck: false, oninput: () => { busca = i.value; enchel(); }, onkeydown: e => { if (e.key === 'Escape') { busca = null; desenha(); } else if (e.key === 'Enter') { const r = achados(); if (r[0]) escolhe(r[0]); } } }); enchel(); if (antes !== 'Personagemfalse' || !document.getElementById('buscaE')) setTimeout(() => $('buscaE')?.focus());
    return el('div', { className: 'acha' }, el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px' }, el('b', { textContent: u.espectro, style: 'font-weight:500;color:#e6dac1' }), bt(u.cancelar, () => { busca = null; desenha(); }, 'pq')), i, l);
  };
  const esp = c.espectro && espectros?.find(x => x.id === c.espectro)?.nome || b.espectro?.nome;
  return [coluna(u.abaPersonagem, `${classeDe(b)}, ${enche(u.nivel, b.nivel, b.classe)}`, erro(E.erro), el('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' }, bt(u.atualizarEq, () => { atualizando = true; desenha(); }, 'pr'), bt(u.trocarPers, () => { perguntando = true; desenha(); }))),
    painel(u.persT, el('div', {}, linha(u.nome, el('input', { type: 'text', id: 'nome', maxLength: 40, ariaLabel: u.nome, value: c.nome, spellcheck: false, onchange: e => A('nome', e.target.value.trim()), onkeydown: e => { if (e.key === 'Enter') e.target.blur(); } }), E.cfg.nomeDe === 'jogo' ? u.nomeJogo : u.nomeDica), b.habilidades.length > 0 && linha(u.habilidade, lista(u.habilidade, b.habilidades.map(h => [h.chave, h.chave === 'lacaios' ? u.lacaios : h.nome]), b.principal, v => A('principal', v))),
      b.espectro && (busca !== null ? acha() : linha(u.espectro, bt([esp ?? u.escolha + '...', ic('lupa')], () => { busca = ''; desenha(); }, 'pq', { id: 'espectro' }), !b.espectro.definido && u.espectroSub)), linha(u.cenario, lista(u.cenario, [['chefe', u.chefe], ['mapa', u.mapa]], c.cenario, v => A('cenario', v)))))];
}
function telaAjustes() {
  const c = E.cfg, a = E.atualizacao;
  const at = a && bt(a.fase === 'pronta' ? u.atualizar : a.fase === 'procurando' ? u.procurando : a.fase === 'baixando' ? enche(u.baixando, a.pct) : u.procurar, () => P(a.fase === 'pronta' ? 'atualizar' : 'procurar'), 'pq' + (a.fase === 'pronta' ? ' pr' : ''), { disabled: a.fase === 'procurando' || a.fase === 'baixando' });
  const grava = k => () => { gravando = gravando === k ? null : k; erroTecla = false; desenha(); }, botao = (k, v) => bt(gravando === k ? u.aperte : [v, ' · ', u.mudar], grava(k), 'pq' + (gravando === k ? ' pr' : ''), { id: k }), teclas = el('div', { style: 'display:flex;gap:10px;flex:none' }, c.atalho && !gravando && bt(u.voltaCtrl, () => A('atalho', null), 'pq'), botao('atalho', c.atalho ?? 'Ctrl+C'));
  return [coluna(u.abaAjustes, u.fechar, erro(erroTecla ? u.atalhoNao : E.erro)), painel(null, el('div', {}, linha(u.idioma, idiomas()), !verAjustes && linha(u.escolherInfo, bt([ic('olho'), u.abaInfo], () => vai('Info'), 'pq')), linha(u.atalho, teclas, c.atalho ? u.atalhoSub : u.atalhoJogo), linha(u.atalhoEq, botao('atalhoEq', c.atalhoEq)), linha(u.lugar, bt(E.movendo ? u.moverFim : u.mover, () => P('mover', !E.movendo), 'pq' + (E.movendo ? ' pr' : ''))), linha(u.mostrar, chave(u.mostrar, c.ligado, v => A('ligado', v))), linha(u.tempo, lista(u.tempo, [5, 10, 15, 20].map(s => [s, `${s} ${u.segundos}`]), c.segundos, v => A('segundos', +v))), E.empacotado && linha(u.inicio, chave(u.inicio, E.inicio, v => A('inicio', v))), linha(`${u.versao} ${E.versao}`, at, { em_dia: u.emDia, falhou: u.falhou }[a?.fase])), el('p', { className: 'm', style: 'font-size:15px;margin-top:auto', textContent: u.creditos }))];
}
// ---------------------------------------------------------------- moldura
function pergunta() {
  const fecha = () => { perguntando = false; desenha(); }, b = E.build;
  return el('div', { id: 'pergunta', role: 'dialog', ariaModal: 'true', ariaLabel: u.trocarT, onkeydown: e => { if (e.key === 'Escape') fecha(); } }, el('div', { className: 'pn' }, el('div', { className: 'den' }, el('h2', { textContent: u.trocarT }), el('p', { textContent: enche(u.trocarSub, E.cfg.nome || classeDe(b)) }), el('div', { style: 'display:flex;gap:10px;justify-content:flex-end' }, bt(u.cancelar, fecha, '', { id: 'nao' }), bt(u.trocarSim, () => { perguntando = false; passo = 1; colado = ''; aba = 'Inicio'; P('esquecer'); }, 'pr')))));
}
function passos() {
  const segue = passo === 2 ? [bt(E.guia ? u.continuar : u.pular, () => { passo = 3; testou = null; P('previa'); desenha(); }, E.guia ? 'pr' : '')] : passo === 3 ? [bt(u.voltar, () => { passo = 2; desenha(); }), bt(u.concluir, () => { aba = 'Inicio'; A('preparado', true); }, 'pr')] : [];
  return el('div', { className: 'passos' }, [u.passo1, u.passo2, u.passo3].map((t, i) => el('span', { className: i + 1 === passo ? 'on' : '', textContent: t })), el('span', { style: 'margin-left:auto;display:flex;gap:10px' }, segue));
}
function desenha() {
  T = E.textos; u = T.ui; document.documentElement.lang = E.cfg.idioma === 'pt' ? 'pt-BR' : 'en';
  const vazio = E.situacao === 'vazio', preparando = vazio || !E.cfg.preparado, lendo = E.situacao === 'lendo';
  if (!preparando) verAjustes = false;
  if (vazio) passo = 1; else if (preparando && passo === 1 && !lendo) passo = 2;
  const nome = lendo ? 'lendo' : preparando && verAjustes ? 'ajustes' : preparando ? 'p' + passo + (passo === 1 ? fonte : '') : atualizando ? 'conectar' + fonte : aba + trocandoGuia + (pecaC ?? '');
  const telas = { Inicio: telaInicio, Personagem: telaPersonagem, Guia: telaGuia, Comparar: telaComparar, Info: telaInfo, Ajustes: telaAjustes };
  const corpo = lendo ? [el('div', { className: 'abs', style: 'left:52px;top:300px;width:600px' }, el('h1', { className: 'k', role: 'status', textContent: u.lendo }))] : preparando && verAjustes ? [...telaAjustes(), el('div', { className: 'passos' }, bt(u.voltar, () => { verAjustes = false; gravando = null; P('limpar'); desenha(); }, 'pr'))] : preparando ? [...(passo === 1 ? conectar() : passo === 2 ? [coluna(u.abaGuia, u.guiaSub, guiaBotoes()), E.guia && !trocandoGuia ? guiaTem() : guiaForm()] : telaTeste()), passos()] : atualizando ? [...conectar(), el('div', { className: 'passos' }, bt(u.voltar, () => { atualizando = false; P('limpar'); desenha(); }, 'pq'))] : telas[aba]();
  const foco = document.activeElement?.id || document.activeElement?.dataset?.op, rola = document.querySelector('.painel .den')?.scrollTop;
  $('m').className = nome === antes ? '' : 'entra'; $('m').replaceChildren(...corpo.flat().filter(Boolean)); if (perguntando) $('m').append(pergunta());
  document.body.className = lendo || (!preparando && !atualizando && aba === 'Inicio') ? 'capa' : 'lado';
  $('topo').inert = perguntando; $('topo').replaceChildren(el('div', { className: 'marca' }, ic('marca'), 'PoE2 Overlay'), el('nav', { className: 'abas' }, !preparando && ['Inicio', 'Personagem', 'Guia', 'Comparar', 'Info', 'Ajustes'].map(a => { const b = el('button', { className: a === aba && !atualizando ? 'on' : '', textContent: u['aba' + a], disabled: lendo, onclick: () => vai(a) }); b.dataset.aba = a; if (a === aba) b.setAttribute('aria-current', 'page'); return b; })), el('div', { className: 'jan' }, preparando && !lendo && !verAjustes && [bt(u.abaAjustes, () => { verAjustes = true; desenha(); }, 'pq', { id: 'verAjustes' }), idiomas()], el('button', { ariaLabel: u.minimizar, onclick: () => P('minimizar') }, ic('menos')), el('button', { ariaLabel: u.fecharJ, onclick: () => P('fechar') }, ic('fechar'))));
  if (nome === antes) { (foco && ($(foco) ?? document.querySelector(`[data-op="${foco}"]`)))?.focus?.(); const d = document.querySelector('.painel .den'); if (d && rola) d.scrollTop = rola; }
  const pv = document.querySelector('#previa .pn'); if (pv) cabe(pv, 590);
  if (perguntando) $('nao').focus(); antes = nome;
}
// O movimento para quando a janela perde o foco: o jogo fica com a placa de video
const anda = () => { const v = $('arte'); !calmo && document.hasFocus() && !document.hidden ? v.play().catch(() => {}) : v.pause(); };
for (const [o, e] of [[window, 'focus'], [window, 'blur'], [document, 'visibilitychange']]) o.addEventListener(e, anda);
window.app.estado(e => {
  if (E?.situacao === 'lendo' && e.situacao === 'pronto' && !e.erro) { atualizando = false; colado = ''; }
  if (e.recado && !E?.recado) colado = '';
  if (E && e.guia && JSON.stringify(e.guia) !== JSON.stringify(E.guia)) { trocandoGuia = false; coladoG = ''; }
  if (e.recentes[0] && e.recentes[0].nome !== E?.recentes[0]?.nome) testou = nomes(e.recentes[0])[0];
  const pede = !e.amostra && !e.recentes[0] && e.situacao === 'pronto' && (E?.amostra || E?.situacao === 'lendo') && (aba === 'Info' || passo === 3);
  if (!e.comp?.lugares) pecaC = null;
  E = e; desenha(); if (pede) P('previa'); if (aba === 'Comparar' && !e.comp && e.guia && e.situacao === 'pronto') P('comparar');
});
// Gravar o atalho: a proxima combinacao apertada vale
const NOMES = { Insert: 'Insert', Delete: 'Delete', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', Space: 'Space', NumpadAdd: 'numadd', NumpadSubtract: 'numsub', NumpadMultiply: 'nummult', NumpadDivide: 'numdiv', NumpadDecimal: 'numdec' };
document.addEventListener('keydown', e => {
  if (!gravando) return; e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape') { gravando = null; return desenha(); }
  if (/^(Control|Alt|AltGraph|Shift|Meta)$/.test(e.key)) return;
  const k = /^F\d+$/.test(e.code) ? e.code : e.code.match(/^(?:Key|Digit)(.)$/)?.[1] ?? (/^Numpad\d$/.test(e.code) ? 'num' + e.code.slice(-1) : NOMES[e.code]), a = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', k].filter(Boolean).join('+');
  erroTecla = !k || (/^([A-Z0-9]|Space)$/.test(k) && !e.ctrlKey && !e.altKey); if (erroTecla) return desenha();
  const qual = gravando; gravando = null; A(qual, a);
}, true);
window.app.ir(a => { if (E?.situacao === 'pronto' && E.cfg.preparado && a === 'info') vai('Info'); });
P('estado').then(e => { E = e; desenha(); anda(); });
