import { app, BrowserWindow, Tray, Menu, ipcMain, clipboard, shell, dialog, screen, nativeImage } from 'electron';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { Motor } from './nucleo/motor.mjs';
import { importar, validar, linkBruto, buildsDoPob, Falha } from './nucleo/importar.mjs';
import { avaliar, ehItem, ehCodigo } from './nucleo/avaliar.mjs';
import { TEXTOS, paraTela } from './nucleo/textos.mjs';

const require = createRequire(import.meta.url), AQUI = import.meta.dirname;
if (process.env.POE2_OVERLAY_DADOS) app.setPath('userData', process.env.POE2_OVERLAY_DADOS); // testes
if (!app.requestSingleInstanceLock()) app.exit(0);
app.setAppUserModelId('app.poe2overlay');

// ------------------------------------------------------------ configuracoes
const dados = (...p) => path.join(app.getPath('userData'), ...p);
const PADRAO = { idioma: null, ligado: true, segundos: 10, cenario: 'chefe', principal: null, espectro: null, fonte: null, quando: null, avisou: false };
let cfg = { ...PADRAO }, build = null, situacao = 'vazio', erro = null, esperando = false, exemplo = 0, pedido = 0, novaVersao = null, saindo = false, jaListados = new Set();
const lerCfg = () => { try { cfg = { ...PADRAO, ...JSON.parse(fs.readFileSync(dados('ajustes.json'), 'utf8')) }; } catch {} cfg.idioma ??= app.getLocale().startsWith('pt') ? 'pt' : 'en'; };
const grava = (nome, t) => { fs.mkdirSync(app.getPath('userData'), { recursive: true }); fs.writeFileSync(dados(nome + '.tmp'), t); fs.renameSync(dados(nome + '.tmp'), dados(nome)); };
const salvarCfg = () => grava('ajustes.json', JSON.stringify(cfg, null, 1));
const T = () => TEXTOS[cfg.idioma];
const mensagem = e => T().erros[e.codigo ?? String(e.message).match(/^[A-Z_0-9]+/)?.[0]] ?? T().erros.MOTOR;

// ------------------------------------------------------------ motor
const recursos = app.isPackaged ? process.resourcesPath : path.join(AQUI, '..', 'recursos');
const motor = new Motor({ pob: path.join(recursos, 'pob'), pasta: app.isPackaged ? path.join(recursos, 'motor') : path.join(AQUI, 'motor'), koffi: require.resolve('koffi') });
let fila = Promise.resolve();
const naFila = f => { const p = fila.then(f); fila = p.catch(() => {}); return p; };
const estado = () => ({ situacao, erro, build, cfg, textos: paraTela(T()), novaVersao, versao: app.getVersion(), inicio: app.isPackaged && app.getLoginItemSettings().openAtLogin, empacotado: app.isPackaged });
const avisa = () => { janela?.webContents.send('estado', estado()); menu(); };

// Carrega uma build; so troca a que esta em uso se a nova funcionar
async function carregar(xml, fonte, manter = false) {
  const antes = situacao; situacao = 'lendo'; erro = null; avisa();
  try {
    const escolha = manter ? { principal: cfg.principal, espectro: cfg.espectro } : { principal: null, espectro: null };
    build = await naFila(() => motor.pedir('carregar', { xml, cenario: cfg.cenario, ...escolha }));
    Object.assign(cfg, { principal: escolha.principal ? build.principal : null, espectro: escolha.espectro });
    if (fonte) { grava('personagem.xml', xml); cfg.fonte = fonte; cfg.quando = Date.now(); }
    salvarCfg(); vigiar(); situacao = 'pronto'; esperando = false;
  } catch (e) {
    situacao = antes === 'pronto' ? 'pronto' : 'vazio'; erro = mensagem(e);
    if (antes === 'pronto') await naFila(() => motor.pedir('carregar', { xml: fs.readFileSync(dados('personagem.xml'), 'utf8'), cenario: cfg.cenario, principal: cfg.principal, espectro: cfg.espectro })).then(b => { build = b; }, () => {});
  }
  avisa();
}
const recarregar = () => { let x; try { x = fs.readFileSync(dados('personagem.xml'), 'utf8'); } catch { return; } return carregar(x, null, true); };
const conectar = async texto => { try { erro = null; const xml = await importar(texto); await carregar(xml, { tipo: 'codigo' }, true); } catch (e) { erro = mensagem(e); avisa(); } };
const conectarArquivo = async (arquivo, manter = true) => { let xml; try { xml = validar(fs.readFileSync(arquivo, 'utf8')); } catch (e) { erro = e instanceof Falha ? mensagem(e) : T().erros.ARQUIVO; return avisa(); } await carregar(xml, { tipo: 'arquivo', arquivo }, manter); };
let vigiado = null;
function vigiar() { // build salva no PoB2: acompanha o arquivo
  const novo = cfg.fonte?.tipo === 'arquivo' ? cfg.fonte.arquivo : null;
  if (novo === vigiado) return;
  if (vigiado) fs.unwatchFile(vigiado);
  vigiado = novo;
  if (novo) fs.watchFile(novo, { interval: 2000 }, (a, b) => { if (a.mtimeMs && a.mtimeMs !== b.mtimeMs) setTimeout(() => conectarArquivo(novo), 500); });
}

// ------------------------------------------------------------ item copiado
async function item(texto) {
  const n = ++pedido;
  if (situacao === 'vazio') return mostrar({ tipo: 'aviso', titulo: T().erros.SEM_BUILD }, 5);
  mostrar({ tipo: 'calculando', titulo: T().calculando }, 60);
  try {
    const r = await naFila(() => n === pedido ? avaliar(motor, texto, cfg.idioma) : null); // so o ultimo item interessa
    if (r && n === pedido) mostrar(r, cfg.segundos);
  } catch (e) {
    if (/^MOTOR/.test(e.message)) { mostrar({ tipo: 'aviso', titulo: mensagem(e) }, 5); await recarregar(); } // reinicia o motor para o proximo item
    else if (n === pedido) mostrar({ tipo: 'aviso', titulo: mensagem(e) }, 5);
  }
}
let seq = null, ultimaSeq = 0;
async function olharCopia() { // so abre a area de transferencia quando ela muda
  const s = seq(); if (s === ultimaSeq) return; ultimaSeq = s;
  let t; try { t = await clipboard.readText(); } catch { return; }
  if (typeof t !== 'string' || !t || t.length > 2e6 || s !== ultimaSeq) return;
  if (esperando && situacao !== 'lendo' && (ehCodigo(t) || (t.length < 300 && linkBruto(t.trim())))) { abrir(); return conectar(t); }
  if (cfg.ligado && t.length < 20000 && ehItem(t)) item(t);
}

// ------------------------------------------------------------ janelas
let janela, sobre, bandeja, some;
const web = { preload: path.join(AQUI, 'telas', 'ponte.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false };
const icone = () => nativeImage.createFromPath(path.join(AQUI, 'telas', 'icone.png'));
function travar(w) { w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', e => e.preventDefault()); }
function abrir() {
  if (janela) { if (janela.isMinimized()) janela.restore(); janela.show(); return janela.focus(); }
  janela = new BrowserWindow({ width: 520, height: 680, minWidth: 420, minHeight: 520, show: false, backgroundColor: '#12100e', title: 'PoE2 Overlay', icon: icone(), autoHideMenuBar: true, webPreferences: web });
  janela.removeMenu(); travar(janela); janela.loadFile(path.join(AQUI, 'telas', 'inicio.html'));
  janela.once('ready-to-show', () => janela?.show());
  janela.on('closed', () => {
    janela = null; esperando = false;
    if (!saindo && !cfg.avisou && situacao === 'pronto') { cfg.avisou = true; salvarCfg(); bandeja.displayBalloon({ title: T().bandeja.aviso, content: T().bandeja.avisoSub, iconType: 'info' }); }
  });
}
function criarSobre() {
  sobre = new BrowserWindow({ width: 440, height: 300, show: false, frame: false, transparent: true, resizable: false, focusable: false, skipTaskbar: true, hasShadow: false, webPreferences: { ...web, backgroundThrottling: false } });
  sobre.setAlwaysOnTop(true, 'screen-saver'); sobre.setIgnoreMouseEvents(true); travar(sobre);
  return sobre.loadFile(path.join(AQUI, 'telas', 'sobre.html'));
}
function mostrar(r, segundos) {
  if (!sobre || sobre.isDestroyed()) return;
  sobre.webContents.send('resultado', r, paraTela(T()));
  clearTimeout(some); some = setTimeout(() => sobre.hide(), segundos * 1000);
}
ipcMain.on('altura', (e, h) => {
  if (e.sender !== sobre?.webContents || !(h > 0 && h < 2000)) return;
  const a = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).bounds;
  sobre.setBounds({ x: Math.round(a.x + (a.width - 440) / 2), y: a.y + 14, width: 440, height: Math.ceil(h) });
  if (!sobre.isVisible()) sobre.showInactive();
  sobre.moveTop();
});
let menuAnterior;
function menu() {
  if (!bandeja) return;
  const b = T().bandeja, chave = cfg.idioma + cfg.ligado; if (chave === menuAnterior) return; menuAnterior = chave;
  bandeja.setContextMenu(Menu.buildFromTemplate([{ label: b.abrir, click: abrir }, { label: cfg.ligado ? b.pausar : b.retomar, click: () => ajustar('ligado', !cfg.ligado) }, { type: 'separator' }, { label: b.sair, click: () => app.quit() }]));
}

// ------------------------------------------------------------ pedidos da tela
const REGRAS = { idioma: v => v in TEXTOS, ligado: v => typeof v === 'boolean', segundos: v => [5, 10, 15, 20].includes(v), cenario: v => ['chefe', 'mapa'].includes(v), principal: v => build?.habilidades.some(h => h.chave === v), espectro: v => typeof v === 'string' && v.length < 200 };
async function ajustar(k, v) {
  if (k === 'inicio') { if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: !!v, args: ['--oculto'] }); return avisa(); }
  if (!REGRAS[k]?.(v)) return;
  cfg[k] = v; salvarCfg(); avisa();
  if (['cenario', 'principal', 'espectro'].includes(k)) await recarregar();
}
const EXEMPLO = 'Item Class: Rings\nRarity: Rare\nExample Ring\nRuby Ring\n--------\nItem Level: 60\n--------\n+25% to Fire Resistance (implicit)\n--------\n+80 to maximum Life\n+30% to Cold Resistance\n+30% to Lightning Resistance';
const PEDIDOS = {
  estado, ajustar, conectar: t => typeof t === 'string' && t.length < 2e6 ? conectar(t) : null,
  esperar: v => { esperando = !!v; erro = null; },
  ninja: () => shell.openExternal('https://poe.ninja/poe2/builds'),
  exemplo: () => item(EXEMPLO),
  espectros: () => naFila(() => motor.pedir('espectros')),
  builds: () => { const l = buildsDoPob(app.getPath('documents')).slice(0, 30); jaListados = new Set(l.map(b => b.arquivo)); return l; },
  arquivo: a => jaListados.has(a) ? conectarArquivo(a) : null,
  escolher: async () => { const r = await dialog.showOpenDialog(janela, { filters: [{ name: 'Path of Building', extensions: ['xml'] }], properties: ['openFile'] }); if (!r.canceled) await conectarArquivo(r.filePaths[0]); },
};
ipcMain.handle('pedir', (e, nome, ...a) => { if (e.sender !== janela?.webContents || !Object.hasOwn(PEDIDOS, nome)) return null; return PEDIDOS[nome](...a); });

// ------------------------------------------------------------ vida do app
app.on('second-instance', abrir);
app.on('window-all-closed', () => {}); // continua na bandeja
app.on('before-quit', () => { saindo = true; motor.fechar(); });
app.whenReady().then(async () => {
  lerCfg();
  bandeja = new Tray(icone().resize({ width: 16, height: 16 })); bandeja.setToolTip('PoE2 Overlay'); bandeja.on('click', abrir); menu();
  await criarSobre();
  const temBuild = fs.existsSync(dados('personagem.xml'));
  if (!process.argv.includes('--oculto') || !temBuild) abrir();
  const u = require('koffi').load('user32.dll'); seq = u.func('uint32_t __stdcall GetClipboardSequenceNumber()'); ultimaSeq = seq(); // o que ja estava copiado nao conta
  setInterval(olharCopia, 150);
  if (temBuild) { if (cfg.fonte?.tipo === 'arquivo' && fs.existsSync(cfg.fonte.arquivo)) await conectarArquivo(cfg.fonte.arquivo); else await recarregar(); }
  if (app.isPackaged && fs.existsSync(path.join(process.resourcesPath, 'app-update.yml'))) {
    const { autoUpdater } = require('electron-updater');
    autoUpdater.on('update-downloaded', i => { novaVersao = i.version; avisa(); }); autoUpdater.on('error', () => {});
    autoUpdater.checkForUpdates().catch(() => {});
  }
});
