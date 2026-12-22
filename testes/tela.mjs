// Abre o app de verdade com dados temporarios e uma area de transferencia falsa (nao toca na sua). Uso: electron testes/tela.mjs
import { app, BrowserWindow, clipboard } from 'electron';
import { createRequire } from 'node:module'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import zlib from 'node:zlib'; import assert from 'node:assert/strict';
import { BUILDS, ANEL, ANEL_PT } from './builds.mjs';
const FOTOS = path.join(import.meta.dirname, 'privado'), pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'poe2ação ')); process.env.POE2_OVERLAY_DADOS = pasta; // com acento e espaco
const lerReal = clipboard.readText.bind(clipboard); let texto = '', n = 1; clipboard.readText = async () => texto; // assincrona, como a do Electron
let solta = null; process.on('uncaughtException', e => { solta = e; }); process.on('unhandledRejection', e => { solta = e; }); const copiar = t => { texto = t; n++; };
const k = createRequire(import.meta.url)('koffi'), real = k.load; k.load = f => f === 'user32.dll' ? { func: () => () => n } : real(f);
const espera = async (f, o, ms = 25000) => { const fim = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > fim) throw new Error('demorou: ' + o); await new Promise(r => setTimeout(r, 60)); } };
const jan = nome => BrowserWindow.getAllWindows().find(w => w.webContents.getURL().endsWith(nome)), js = (w, s) => w.webContents.executeJavaScript(s), txt = w => js(w, 'document.body.innerText');
const foto = async (w, nome) => { await new Promise(r => setTimeout(r, 250)); fs.writeFileSync(path.join(FOTOS, nome + '.png'), (await w.webContents.capturePage()).toPNG()); };
const codigo = x => zlib.deflateSync(x).toString('base64');
const passo = s => console.log('ok', s);
async function roda() { try {
  await import('../app/principal.mjs'); await app.whenReady();
  const r = lerReal(); assert.ok(r instanceof Promise, 'a leitura real mudou de tipo'); assert.equal(typeof await r, 'string'); passo('a leitura real responde como a falsa');
  const ini = await espera(() => jan('inicio.html'), 'janela'); await espera(async () => /poe\.ninja/.test(await txt(ini)), 'tela conectar');
  await js(ini, "app.pedir('ajustar','idioma','pt')"); await espera(async () => /Cole o código aqui/.test(await txt(ini)), 'português'); await foto(ini, '1-conectar'); passo('tela de conexão');
  copiar(ANEL); const sob = jan('sobre.html'); await espera(async () => sob.isVisible() && /Conecte seu personagem/.test(await txt(sob)), 'aviso sem personagem'); passo('item sem personagem avisa');
  const colar = t => js(ini, `(() => { const c = document.querySelector('textarea'); c.value = ${JSON.stringify(t)}; c.dispatchEvent(new Event('input')); [...document.querySelectorAll('li button')].at(-1).click(); })()`);
  await colar('banana'); await espera(async () => /não parece um código/.test(await txt(ini)), 'erro'); assert.equal(await js(ini, "document.querySelector('textarea').value"), 'banana'); passo('código errado explica');
  const cod = codigo(process.env.XML ? fs.readFileSync(process.env.XML, 'utf8') : BUILDS[1].xml); copiar(cod); await new Promise(r => setTimeout(r, 800)); assert.match(await txt(ini), /Cole o código aqui/); passo('copiar o código não conecta sozinho');
  await colar(cod); await espera(async () => /Tudo pronto/.test(await txt(ini)), 'personagem'); await foto(ini, '2-pronto'); passo('código colado conecta');
  const t = Date.now(); copiar(ANEL_PT); await espera(async () => /Anel/.test(await js(sob, "document.querySelector('.g') ? document.body.innerText : ''")), 'veredito'); console.log('tempo do item', Date.now() - t, 'ms'); await foto(sob, '3-item'); passo('item copiado mostra o veredito');
  assert.equal(sob.isFocusable(), false); assert.ok(sob.isAlwaysOnTop()); assert.ok(!sob.isFocused());
  copiar('conversa qualquer'); await js(ini, "app.pedir('ajustar','ligado',false)"); await js(sob, "document.getElementById('c').textContent=''"); copiar(ANEL); await new Promise(r => setTimeout(r, 1500)); assert.equal(await txt(sob), ''); passo('pausado não reage');
  for (const [fase, frase] of [['em_dia', 'Você já tem a mais nova'], ['baixando', 'Baixando 41%'], ['pronta', 'Atualizar agora']]) { await js(ini, `E.atualizacao = { fase: '${fase}', versao: '9.0.0', pct: 41 }; desenha()`); assert.ok((await txt(ini)).includes(frase), fase); if (fase !== 'baixando') { await js(ini, "scrollTo(0, " + (fase === 'pronta' ? 0 : 9999) + ")"); await foto(ini, '5-' + fase); } } passo('botão de atualização');
  await js(ini, "app.pedir('ajustar','ligado',true)"); await js(ini, "app.pedir('ajustar','idioma','en')"); copiar(ANEL.replace('Rarity: Rare', 'Rarity: Rare')); await espera(async () => /Replace|Keep|No real|Only|Use it/.test(await txt(sob)), 'inglês'); await foto(ini, '4-ingles'); passo('inglês');
  await js(ini, "app.pedir('ajustar','segundos',5)"); copiar(ANEL); await espera(async () => sob.isVisible(), 'mostra'); await espera(() => !sob.isVisible(), 'some', 14000); passo('some sozinho');
  const aj = JSON.parse(fs.readFileSync(path.join(pasta, 'ajustes.json'), 'utf8')); assert.equal(aj.idioma, 'en'); assert.ok(fs.existsSync(path.join(pasta, 'personagem.xml'))); passo('ajustes salvos');
  ini.close(); await new Promise(r => setTimeout(r, 500)); copiar(ANEL); await espera(() => sob.isVisible(), 'segue ligado'); passo('continua ligado com a janela fechada');
  assert.equal(solta, null); console.log('TELA OK');
} catch (e) { console.error('FALHOU', e); process.exitCode = 1; }
app.once('quit', () => { try { fs.rmSync(pasta, { recursive: true, force: true }); } catch {} }); app.quit(); setTimeout(() => app.exit(process.exitCode), 3000);
}
roda();
