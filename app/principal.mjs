import { app, BrowserWindow, globalShortcut, Tray, Menu, ipcMain, clipboard, shell, dialog, screen, nativeImage } from 'electron';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { Motor } from './nucleo/motor.mjs';
import { importar, validar, buildsDoPob, paginaNinja, Falha } from './nucleo/importar.mjs';
import { avaliar, ehItem } from './nucleo/avaliar.mjs';
import { OPCOES, NIVEIS, nivelDe } from './nucleo/detalhes.mjs';
import { lerGuia } from './nucleo/guia.mjs';
import { nomeNoJogo } from './nucleo/jogo.mjs';
import { comparar } from './nucleo/comparar.mjs';
import { atalhoValido, criarAtalho, criarAviso } from './nucleo/atalho.mjs';
import { LARGURA, cantoDoOverlay, posicaoDe } from './nucleo/posicao.mjs';
import { atualizador } from './nucleo/atualizar.mjs';
import { TEXTOS, paraTela } from './nucleo/textos.mjs';

const require = createRequire(import.meta.url), AQUI = import.meta.dirname;
if (process.env.POE2_OVERLAY_DADOS) app.setPath('userData', process.env.POE2_OVERLAY_DADOS); // testes
if (!app.requestSingleInstanceLock()) app.exit(0);
app.setAppUserModelId('app.poe2overlay');

// ------------------------------------------------------------ configuracoes
const dados = (...p) => path.join(app.getPath('userData'), ...p);
const PADRAO = { idioma: 'en', mostra: NIVEIS.simples, preparado: false, dicas: 0, ligado: true, segundos: 10, cenario: 'chefe', principal: null, espectro: null, fonte: null, quando: null, avisou: false, nome: '', nomeDe: null, pagina: null, atalho: null, atalhoEq: 'Alt+E', pos: null };
let cfg = { ...PADRAO }, build = null, guia = null, recentes = [], amostra = null, erroGuia = null, recado = null, movendo = false, comp = null, compN = 0, desfaz = null, medindo = 0, situacao = 'vazio', erro = null, pedido = 0, atu = null, saindo = false, jaListados = new Set();
const lerCfg = () => { try { cfg = { ...PADRAO, ...JSON.parse(fs.readFileSync(dados('ajustes.json'), 'utf8')) }; } catch {} if (!(cfg.idioma in TEXTOS)) cfg.idioma = 'en'; cfg.mostra = Array.isArray(cfg.mostra) ? OPCOES.filter(o => cfg.mostra.includes(o)) : NIVEIS.simples; guia = lerJson('guia.json', null); recentes = lerJson('recentes.json', []); };
const lerJson = (n, d) => { try { return JSON.parse(fs.readFileSync(dados(n), 'utf8')) ?? d; } catch { return d; } };
const grava = (nome, t) => { fs.mkdirSync(app.getPath('userData'), { recursive: true }); fs.writeFileSync(dados(nome + '.tmp'), t); fs.renameSync(dados(nome + '.tmp'), dados(nome)); };
const salvarCfg = () => grava('ajustes.json', JSON.stringify(cfg, null, 1));
const T = () => TEXTOS[cfg.idioma];
const mensagem = e => T().erros[e.codigo ?? String(e.message).match(/^[A-Z_0-9]+/)?.[0]] ?? T().erros.MOTOR;

// ------------------------------------------------------------ motor
const recursos = app.isPackaged ? process.resourcesPath : path.join(AQUI, '..', 'recursos');
const motor = new Motor({ pob: path.join(recursos, 'pob'), pasta: app.isPackaged ? path.join(recursos, 'motor') : path.join(AQUI, 'motor'), koffi: require.resolve('koffi') });
let fila = Promise.resolve();
const naFila = f => { const p = fila.then(f); fila = p.catch(() => {}); return p; };
const estado = () => ({ situacao, erro, erroGuia, recado, movendo, build, cfg, guia, recentes, amostra, comp, desfaz: !!desfaz, opcoes: OPCOES, nivel: nivelDe(cfg.mostra), niveis: Object.keys(NIVEIS), textos: paraTela(T()), atualizacao: atu?.estado ?? null, versao: app.getVersion(), inicio: app.isPackaged && app.getLoginItemSettings().openAtLogin, empacotado: app.isPackaged });
const avisa = () => { janela?.webContents.send('estado', estado()); menu(); };

const suja = () => { amostra = comp = null; compN++; }; // o que foi medido deixou de valer
// Carrega uma build; so troca a que esta em uso se a nova funcionar
const guardar = l => { recentes = l; grava('recentes.json', JSON.stringify(l)); };
async function carregar(xml, fonte, manter = false) {
  const antes = situacao, classe = build?.classe; situacao = 'lendo'; erro = recado = null; avisa();
  try {
    const escolha = manter ? { principal: cfg.principal, espectro: cfg.espectro } : { principal: null, espectro: null };
    build = await naFila(() => motor.pedir('carregar', { xml, cenario: cfg.cenario, ...escolha }));
    Object.assign(cfg, { principal: escolha.principal ? build.principal : null, espectro: escolha.espectro });
    if (classe && classe !== build.classe) Object.assign(cfg, { nome: '', nomeDe: null, pagina: null }); // colou outro personagem
    if (fonte?.tipo === 'arquivo' && (!cfg.nome || cfg.fonte?.arquivo !== fonte.arquivo)) cfg.nome = path.basename(fonte.arquivo, path.extname(fonte.arquivo)).slice(0, 40);
    if (fonte) { desfaz = null; grava('personagem.xml', xml); cfg.fonte = fonte; cfg.quando = Date.now(); }
    if (fonte || recalcula) guardar([]); recalcula = false; suja(); // os vereditos antigos eram contra outro equipamento
    salvarCfg(); vigiar(); situacao = 'pronto';
  } catch (e) {
    situacao = antes === 'pronto' ? 'pronto' : 'vazio'; erro = mensagem(e);
    if (antes === 'pronto') await naFila(() => motor.pedir('carregar', { xml: fs.readFileSync(dados('personagem.xml'), 'utf8'), cenario: cfg.cenario, principal: cfg.principal, espectro: cfg.espectro })).then(b => { build = b; }, () => {});
  }
  avisa(); if (situacao === 'pronto') acharNome();
}
// Nome do personagem: vem do registro do jogo, a nao ser que a pessoa tenha escrito outro
async function acharNome() {
  if (!build || cfg.nomeDe === 'pessoa') return; const b = build, n = await nomeNoJogo(b, process.env.POE2_OVERLAY_REGISTRO ? [process.env.POE2_OVERLAY_REGISTRO] : undefined).catch(() => null);
  if (!n || b !== build || cfg.nomeDe === 'pessoa') return;
  Object.assign(cfg, { nome: n, nomeDe: 'jogo' }); salvarCfg(); avisa();
}
const recarregar = () => { let x; try { x = fs.readFileSync(dados('personagem.xml'), 'utf8'); } catch { return; } return carregar(x, null, true); };
const conectar = async texto => { const p = paginaNinja(texto); if (p) { Object.assign(cfg, { nome: p.nome, nomeDe: null, pagina: p.url }); erro = null; recado = p.nome; salvarCfg(); return avisa(); }
  try { erro = recado = null; const xml = await importar(texto); await carregar(xml, { tipo: 'codigo' }, true); } catch (e) { erro = mensagem(e); avisa(); } };
const conectarArquivo = async (arquivo, manter = true) => { let xml; try { xml = validar(fs.readFileSync(arquivo, 'utf8')); } catch (e) { erro = e instanceof Falha ? mensagem(e) : T().erros.ARQUIVO; return avisa(); } await carregar(xml, { tipo: 'arquivo', arquivo }, manter); };
let vigiado = null, recalcula = false;
// "Equipei este item": poe o item recente na build guardada, sem passar pelo poe.ninja. O mesmo atalho desfaz.
async function trocarXml(xml) { build = await naFila(() => motor.pedir('carregar', { xml, cenario: cfg.cenario, principal: cfg.principal, espectro: cfg.espectro })); grava('personagem.xml', xml); suja(); }
async function equipar(i = 0) {
  const r = recentes[i]; if (situacao !== 'pronto' || medindo || !r?.texto || r.igual || r.vestido) return;
  const xml = fs.readFileSync(dados('personagem.xml'), 'utf8'), volta = { xml, recentes, quando: cfg.quando }; medindo++;
  try {
    const novo = (await naFila(() => motor.pedir('equipar', { texto: r.texto, slot: r.slot }))).xml; await trocarXml(validar(novo));
    desfaz = volta; cfg.quando = Date.now(); salvarCfg(); guardar([{ ...r, vestido: true }]); avisa();
    mostrar({ tipo: 'aviso', cor: 'bom', titulo: T().vestiu(r.nome.split(', ')[0]), sub: T().vestiuSub(cfg.atalhoEq) }, 5);
  } catch { await naFila(() => motor.pedir('carregar', { xml, cenario: cfg.cenario, principal: cfg.principal, espectro: cfg.espectro })).then(b => { build = b; }, () => {}); avisa(); mostrar({ tipo: 'aviso', cor: 'ruim', titulo: T().naoVestiu }, 5); } finally { medindo--; }
}
async function desequipar() {
  if (!desfaz || medindo) return; const d = desfaz; medindo++;
  try { await trocarXml(d.xml); desfaz = null; cfg.quando = d.quando; salvarCfg(); guardar(d.recentes); avisa(); mostrar({ tipo: 'aviso', titulo: T().desfeito }, 4); } catch (e) { erro = mensagem(e); avisa(); } finally { medindo--; }
}
const apertouEquipei = () => desfaz && recentes[0]?.vestido ? desequipar() : equipar(0);
async function compararGuia() {
  if (situacao !== 'pronto' || comp || !guia?.itens?.length) return; const n = compN;
  comp = { feito: 0, total: guia.itens.length }; avisa();
  try {
    const r = await comparar((op, d) => naFila(() => { if (n !== compN) throw new Error('PAROU'); return motor.pedir(op, d); }), guia, cfg.idioma, (feito, total) => { if (n !== compN) return false; comp = { feito, total }; avisa(); });
    if (r && n === compN) { comp = r; avisa(); }
  } catch (e) { if (n === compN) { comp = { falhou: true, lugares: [], melhorar: [] }; if (/^MOTOR/.test(e.message)) await naFila(() => motor.pedir('carregar', { xml: fs.readFileSync(dados('personagem.xml'), 'utf8'), cenario: cfg.cenario, principal: cfg.principal, espectro: cfg.espectro })).catch(() => {}); avisa(); } }
}
async function esquecer() { // "Trocar de personagem": apaga so o que o app guardou dele
  cfg = { ...cfg, principal: null, espectro: null, fonte: null, quando: null, preparado: false, nome: '', nomeDe: null, pagina: null }; vigiar(); salvarCfg(); guardar([]);
  fs.rmSync(dados('personagem.xml'), { force: true }); build = erro = desfaz = null; suja(); situacao = 'vazio'; pedido++; avisa();
}
async function porGuia(texto) { try { erroGuia = null; const g = await lerGuia(texto); await tipar(g); grava('guia.json', JSON.stringify(g)); guia = g; suja(); } catch (e) { erroGuia = mensagem(e); } avisa(); }
async function tipar(g = guia) { // tipo de cada item do guia, para escolher o desenho
  const l = g?.itens?.filter(i => i.peca === undefined) ?? []; if (!l.length) return;
  try { const { tipos } = await naFila(() => motor.pedir('tipos', { bases: l.map(i => i.base ?? i.nome.split(', ')[1] ?? '') })); l.forEach((i, n) => { i.peca = tipos[n] || null; }); if (g === guia) grava('guia.json', JSON.stringify(g)); } catch {} // sem o tipo, vale o desenho do encaixe
}
async function preparaAmostra() { // previa das opcoes: um item de verdade, medido no personagem da pessoa
  if (situacao !== 'pronto') return null;
  amostra ??= await naFila(() => avaliar(motor, EXEMPLO, cfg.idioma, guia, cfg.mostra.includes('outros'))).catch(() => null); avisa();
}
function vigiar() { // build salva no PoB2: acompanha o arquivo
  const novo = cfg.fonte?.tipo === 'arquivo' ? cfg.fonte.arquivo : null;
  if (novo === vigiado) return;
  if (vigiado) fs.unwatchFile(vigiado);
  vigiado = novo;
  if (novo) fs.watchFile(novo, { interval: 2000 }, (a, b) => { if (a.mtimeMs && a.mtimeMs !== b.mtimeMs) setTimeout(() => conectarArquivo(novo), 500); });
}

// ------------------------------------------------------------ item copiado
async function item(texto, exemplo = false) {
  const n = ++pedido;
  if (situacao === 'vazio') return mostrar({ tipo: 'aviso', titulo: T().erros.SEM_BUILD }, 5);
  mostrar({ tipo: 'calculando', titulo: T().calculando }, 60); medindo++;
  try {
    const r = await naFila(() => n === pedido ? avaliar(motor, texto, cfg.idioma, guia, cfg.mostra.includes('outros')) : null); // so o ultimo item interessa
    if (!r || n !== pedido) return;
    const dica = !exemplo && cfg.preparado && cfg.dicas < 5 && nivelDe(cfg.mostra) === 'simples'; if (dica) { cfg.dicas++; salvarCfg(); }
    mostrar({ ...r, dica, tecla: exemplo ? null : teclaDe(r) }, cfg.segundos);
    if (r.slot && !exemplo) { guardar([r, ...recentes.filter(x => x.nome !== r.nome)].slice(0, 4)); avisa(); }
  } catch (e) {
    if (/^MOTOR/.test(e.message)) { mostrar({ tipo: 'aviso', titulo: mensagem(e) }, 5); await recarregar(); } // reinicia o motor para o proximo item
    else if (n === pedido) mostrar({ tipo: 'aviso', titulo: mensagem(e) }, 5);
  } finally { medindo--; }
}
const teclaDe = r => r.slot && !r.igual && !r.vestido && r.cor !== 'ruim' ? cfg.atalhoEq : null;
let seq = null, ultimaSeq = 0, atalho = null, avisoEq = null;
const semItem = () => mostrar({ tipo: 'aviso', titulo: T().semItem }, 3);
async function olharCopia() { // so abre a area de transferencia quando ela muda
  const s = seq(); if (s === ultimaSeq) return; ultimaSeq = s; if (cfg.atalho) return; // com atalho proprio, o app so le quando a pessoa aperta
  let t; try { t = await clipboard.readText(); } catch { return; }
  if (typeof t !== 'string' || !t || t.length > 20000 || s !== ultimaSeq) return;
  if (cfg.ligado && ehItem(t)) item(t);
}

// ------------------------------------------------------------ janelas
let janela, sobre, bandeja, some;
const web = { preload: path.join(AQUI, 'telas', 'ponte.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false };
const icone = () => nativeImage.createFromPath(path.join(AQUI, 'telas', 'icone.png'));
function travar(w) { w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', e => e.preventDefault()); }
const tamanho = () => { const a = screen.getPrimaryDisplay().workAreaSize, z = Math.min(1, a.width / 1220, a.height / 780); return { width: Math.round(1200 * z), height: Math.round(760 * z), z }; };
function abrir() {
  if (janela) { if (janela.isMinimized()) janela.restore(); janela.show(); return janela.focus(); }
  janela = new BrowserWindow({ ...tamanho(), resizable: false, maximizable: false, fullscreenable: false, frame: false, show: false, backgroundColor: '#08090b', title: 'PoE2 Overlay', icon: icone(), autoHideMenuBar: true, webPreferences: web });
  janela.removeMenu(); travar(janela); janela.loadFile(path.join(AQUI, 'telas', 'inicio.html'));
  janela.webContents.on('did-finish-load', () => janela?.webContents.setZoomFactor(tamanho().z));
  janela.once('ready-to-show', () => janela?.show());
  janela.on('closed', () => {
    janela = null; mover(false);
    if (!saindo && !cfg.avisou && situacao === 'pronto') { cfg.avisou = true; salvarCfg(); bandeja.displayBalloon({ title: T().bandeja.aviso, content: T().bandeja.avisoSub.replace('{}', cfg.atalho ?? 'Ctrl+C'), iconType: 'info' }); }
  });
}
function criarSobre() {
  sobre = new BrowserWindow({ width: 440, height: 300, show: false, frame: false, transparent: true, resizable: false, focusable: false, skipTaskbar: true, hasShadow: false, webPreferences: { ...web, backgroundThrottling: false } });
  sobre.setAlwaysOnTop(true, 'screen-saver'); sobre.setIgnoreMouseEvents(true); travar(sobre);
  return sobre.loadFile(path.join(AQUI, 'telas', 'sobre.html'));
}
function mostrar(r, segundos) {
  if (!sobre || sobre.isDestroyed() || movendo) return;
  sobre.webContents.send('resultado', r, paraTela(T()), cfg.mostra);
  clearTimeout(some); some = setTimeout(() => sobre.hide(), segundos * 1000);
}
ipcMain.on('altura', (e, h) => {
  if (e.sender !== sobre?.webContents || !(h > 0 && h < 2000)) return;
  const a = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).bounds;
  sobre.setBounds({ ...cantoDoOverlay(a, cfg.pos, Math.ceil(h)), width: LARGURA, height: Math.ceil(h) });
  if (!sobre.isVisible()) sobre.showInactive();
  sobre.moveTop();
});
// Mover: o quadro aceita o mouse so enquanto a pessoa escolhe o lugar
function mover(sim) {
  if (sim === movendo || !sobre || sobre.isDestroyed()) return;
  clearTimeout(some); movendo = sim; sobre.setIgnoreMouseEvents(!sim);
  if (sim) sobre.webContents.send('mover', recentes[0] ?? amostra ?? { tipo: 'aviso', titulo: T().ui.moverExemplo }, paraTela(T()), cfg.mostra); else sobre.hide();
  avisa();
}
const telaDe = b => screen.getDisplayMatching(b).bounds;
let pego = null;
ipcMain.on('arrasta', (e, acao, x, y) => {
  if (e.sender !== sobre?.webContents || !movendo) return;
  if (acao === 'pega') pego = sobre.getBounds();
  else if (acao === 'leva' && pego && Number.isFinite(x) && Number.isFinite(y)) sobre.setBounds({ x: Math.round(pego.x + x), y: Math.round(pego.y + y), width: LARGURA, height: pego.height });
  else if (acao === 'solta') { pego = null; const b = sobre.getBounds(), a = telaDe(b); cfg.pos = posicaoDe(b, a); sobre.setBounds({ ...cantoDoOverlay(a, cfg.pos, b.height), width: LARGURA, height: b.height }); salvarCfg(); avisa(); }
  else if (acao === 'padrao') { cfg.pos = null; const b = sobre.getBounds(); sobre.setBounds({ ...cantoDoOverlay(telaDe(b), null, b.height), width: LARGURA, height: b.height }); salvarCfg(); avisa(); }
  else if (acao === 'pronto') mover(false);
});
function irPara(aba) { const w = janela.webContents, f = () => w.send('ir', aba); w.isLoading() ? w.once('did-finish-load', f) : f(); }
let menuAnterior;
function menu() {
  if (!bandeja) return;
  const b = T().bandeja, chave = cfg.idioma + cfg.ligado; if (chave === menuAnterior) return; menuAnterior = chave;
  bandeja.setContextMenu(Menu.buildFromTemplate([{ label: b.abrir, click: () => abrir() }, { label: b.info, click: () => { abrir(); irPara('info'); } }, { label: cfg.ligado ? b.pausar : b.retomar, click: () => ajustar('ligado', !cfg.ligado) }, { type: 'separator' }, { label: b.sair, click: () => app.quit() }]));
}

// ------------------------------------------------------------ pedidos da tela
const REGRAS = { nome: v => typeof v === 'string' && v.length <= 40, preparado: v => v === true, mostra: v => Array.isArray(v) && v.every(x => OPCOES.includes(x)), idioma: v => v in TEXTOS, ligado: v => typeof v === 'boolean', segundos: v => [5, 10, 15, 20].includes(v), cenario: v => ['chefe', 'mapa'].includes(v), principal: v => build?.habilidades.some(h => h.chave === v), espectro: v => typeof v === 'string' && v.length < 200 };
async function ajustar(k, v) {
  if (k === 'inicio') { if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: !!v, args: ['--oculto'] }); return avisa(); }
  if (k === 'atalhoEq') {
    if (!atalhoValido(v) || v === 'Ctrl+C') return;
    if (v === cfg.atalho || !atalho.livre(v)) { erro = T().erros.ATALHO; return avisa(); }
    erro = null; cfg.atalhoEq = v; avisoEq.usar(v); salvarCfg(); return avisa();
  }
  if (k === 'atalho') { // nulo volta ao Ctrl+C do jogo
    if (v !== null && !atalhoValido(v)) return; if (v === 'Ctrl+C') v = null;
    if (v && (v === cfg.atalhoEq || !atalho.livre(v))) { erro = T().erros.ATALHO; return avisa(); }
    erro = null; cfg.atalho = v; atalho.usar(v); ultimaSeq = seq(); salvarCfg(); return avisa();
  }
  if (!REGRAS[k]?.(v)) return;
  cfg[k] = k === 'mostra' ? OPCOES.filter(o => v.includes(o)) : v; if (k === 'nome') { cfg.nomeDe = v ? 'pessoa' : null; if (!v) acharNome(); } if (k === 'idioma') { guardar([]); desfaz = null; suja(); } salvarCfg(); avisa();
  if (['cenario', 'principal', 'espectro'].includes(k)) { recalcula = true; await recarregar(); }
}
const EXEMPLO = 'Item Class: Rings\nRarity: Rare\nExample Ring\nRuby Ring\n--------\nItem Level: 60\n--------\n+25% to Fire Resistance (implicit)\n--------\n+80 to maximum Life\n+30% to Cold Resistance\n+30% to Lightning Resistance';
const PEDIDOS = {
  estado, ajustar, conectar: t => typeof t === 'string' && t.length < 2e6 ? conectar(t) : null,
  procurar: () => atu?.procurar(), atualizar: () => atu?.instalar(),
  limpar: () => { erro = erroGuia = recado = null; avisa(); },
  ninja: () => shell.openExternal('https://poe.ninja/account'), pagina: () => cfg.pagina && shell.openExternal(cfg.pagina), mover: v => mover(v === true),
  exemplo: () => item(EXEMPLO, true), previa: preparaAmostra, esquecer, comparar: compararGuia, equipar: i => Number.isInteger(i) ? equipar(i) : null, desequipar,
  nivel: n => Object.hasOwn(NIVEIS, n) ? ajustar('mostra', NIVEIS[n]) : null,
  rever: i => { const r = recentes[i]; if (r) mostrar({ ...r, tecla: i === 0 ? teclaDe(r) : null }, cfg.segundos); },
  guia: t => typeof t === 'string' && t.length < 5e6 ? porGuia(t) : null,
  guiaArquivo: async () => { const r = await dialog.showOpenDialog(janela, { filters: [{ name: 'Build', extensions: ['build', 'xml'] }], properties: ['openFile'] }); if (r.canceled) return; let t = ''; try { if (fs.statSync(r.filePaths[0]).size < 5e6) t = fs.readFileSync(r.filePaths[0], 'utf8'); } catch {} await porGuia(t.replace(/^\uFEFF/, '') || '{'); },
  semGuia: () => { guia = erroGuia = null; suja(); fs.rmSync(dados('guia.json'), { force: true }); avisa(); },
  minimizar: () => janela.minimize(), fechar: () => janela.close(),
  espectros: () => naFila(() => motor.pedir('espectros')),
  builds: () => { const l = buildsDoPob(app.getPath('documents')).slice(0, 30); jaListados = new Set(l.map(b => b.arquivo)); return l; },
  arquivo: a => jaListados.has(a) ? conectarArquivo(a) : null,
  escolher: async () => { const r = await dialog.showOpenDialog(janela, { filters: [{ name: 'Path of Building', extensions: ['xml'] }], properties: ['openFile'] }); if (!r.canceled) await conectarArquivo(r.filePaths[0]); },
};
ipcMain.handle('pedir', (e, nome, ...a) => { if (e.sender !== janela?.webContents || !Object.hasOwn(PEDIDOS, nome)) return null; return PEDIDOS[nome](...a); });

// ------------------------------------------------------------ vida do app
app.on('second-instance', abrir);
app.on('window-all-closed', () => {}); // continua na bandeja
app.on('before-quit', () => { saindo = true; atalho?.solta(); avisoEq?.solta(); motor.fechar(); });
app.whenReady().then(async () => {
  lerCfg();
  bandeja = new Tray(icone().resize({ width: 16, height: 16 })); bandeja.setToolTip('PoE2 Overlay'); bandeja.on('click', abrir); menu();
  await criarSobre();
  const temBuild = fs.existsSync(dados('personagem.xml'));
  if (temBuild && !fs.existsSync(dados('recentes.json'))) cfg.preparado = true; // quem ja usava a 0.1 nao repete a preparacao
  if (!process.argv.includes('--oculto') || !temBuild) abrir();
  const u = require('koffi').load('user32.dll'); seq = u.func('uint32_t __stdcall GetClipboardSequenceNumber()'); ultimaSeq = seq();
  atalho = criarAtalho({ user32: u, atalhos: globalShortcut, ler: () => clipboard.readText(), aoLer: t => typeof t === 'string' && t.length < 20000 && ehItem(t) ? item(t) : semItem(), aoFalhar: semItem }); atalho.usar(cfg.atalho);
  avisoEq = criarAviso({ atalhos: globalShortcut, jogoNaFrente: atalho.jogoNaFrente, acao: apertouEquipei }); avisoEq.usar(cfg.atalhoEq);
  // o que ja estava copiado nao conta
  setInterval(olharCopia, 150); setInterval(() => { atalho.olhar(cfg.ligado && !!cfg.atalho); avisoEq.olhar(cfg.ligado && situacao === 'pronto' && !!(desfaz || recentes[0]?.texto)); }, 250);
  if (temBuild) { if (cfg.fonte?.tipo === 'arquivo' && fs.existsSync(cfg.fonte.arquivo) && fs.statSync(cfg.fonte.arquivo).mtimeMs > (cfg.quando ?? 0)) await conectarArquivo(cfg.fonte.arquivo); else await recarregar(); await tipar(); avisa(); }
  if (app.isPackaged && fs.existsSync(path.join(process.resourcesPath, 'app-update.yml'))) {
    const { autoUpdater } = require('electron-updater');
    atu = atualizador(autoUpdater, avisa); atu.procurar(); setInterval(() => atu.procurar(), 6 * 36e5);
  }
});
