import test from 'node:test'; import assert from 'node:assert/strict'; import { atalhoValido, criarAtalho } from '../app/nucleo/atalho.mjs'; import { paginaNinja } from '../app/nucleo/importar.mjs'; import { cantoDoOverlay, posicaoDe } from '../app/nucleo/posicao.mjs';
const monta = (o = {}) => { // Windows de mentira: nenhuma tecla sai daqui
  const v = { titulo: 'Path of Exile 2', seq: 1, teclas: [], presas: new Set(), reg: {}, lidos: [], falhas: 0, copia: true, ...o };
  const fn = { GetForegroundWindow: () => 7, GetWindowTextW: (_, b) => { [...v.titulo].forEach((c, i) => { b[i] = c.charCodeAt(0); }); return v.titulo.length; }, keybd_event: (k, s, f) => { v.teclas.push([k, f]); if (k === 0x43 && !f && v.copia) v.seq++; }, GetAsyncKeyState: k => v.presas.has(k) ? -32768 : 0, GetClipboardSequenceNumber: () => v.seq };
  v.a = criarAtalho({ user32: { func: s => fn[s.match(/(\w+)\(/)[1]] }, atalhos: { register: (k, f) => { if (k === 'F5' || v.reg[k]) return false; v.reg[k] = f; return true; }, unregister: k => { delete v.reg[k]; } }, ler: async () => 'texto', aoLer: t => v.lidos.push(t), aoFalhar: () => v.falhas++, limite: 100 }); return v;
};
const pausa = ms => new Promise(r => setTimeout(r, ms));
test('quais teclas valem', () => { for (const a of ['F2', 'F24', 'Ctrl+D', 'Ctrl+Alt+Space', 'Shift+F1', 'num5', 'Insert', 'Alt+3']) assert.ok(atalhoValido(a), a); for (const a of ['D', 'Shift+D', 'F25', 'Ctrl+', 'Ctrl+<', '', null, 'Space', 'Win+D']) assert.ok(!atalhoValido(a), String(a)); });
test('um aperto manda um Ctrl+C e lê uma vez, mesmo com a tecla segurada', async () => {
  const v = monta(); v.a.usar('F2'); v.a.olhar(true); const p = v.reg.F2(); v.reg.F2(); v.reg.F2(); await p;
  assert.deepEqual(v.teclas, [[0x11, 0], [0x43, 0], [0x43, 2], [0x11, 2]]); assert.deepEqual(v.lidos, ['texto']); await pausa(120); await v.reg.F2(); assert.equal(v.lidos.length, 2);
});
test('fora do jogo não prende a tecla nem envia nada', async () => {
  const v = monta({ titulo: 'Bloco de notas' }); v.a.usar('F2'); v.a.olhar(true); assert.deepEqual(v.reg, {}); await v.a.aperto(); assert.deepEqual(v.teclas, []);
  v.titulo = 'Path of Exile 2'; v.a.olhar(true); assert.ok(v.reg.F2); v.titulo = 'Discord'; v.a.olhar(true); assert.deepEqual(v.reg, {}); v.titulo = 'Path of Exile 2'; v.a.olhar(false); assert.deepEqual(v.reg, {});
});
test('solta Shift e Alt antes de copiar e respeita o Ctrl que a pessoa segura', async () => { const v = monta({ presas: new Set([0x11, 0x12]) }); await v.a.aperto(); assert.deepEqual(v.teclas, [[0x12, 2], [0x43, 0], [0x43, 2]]); });
test('sem item embaixo do mouse avisa', async () => { const v = monta({ copia: false }); await v.a.aperto(); assert.equal(v.falhas, 1); assert.deepEqual(v.lidos, []); });
test('atalho ocupado por outro programa', () => { const v = monta(); assert.equal(v.a.livre('F5'), false); assert.equal(v.a.livre('F2'), true); assert.deepEqual(v.reg, {}); });
test('página do personagem no poe.ninja', () => {
  const p = paginaNinja(' https://poe.ninja/poe2/profile/fulano-1234/conquerorsofwraeclast/character/Meu%20Nome?x=1#i=0 '); assert.deepEqual(p, { url: 'https://poe.ninja/poe2/profile/fulano-1234/conquerorsofwraeclast/character/Meu%20Nome', nome: 'Meu Nome' });
  assert.equal(paginaNinja('https://poe.ninja/pt-br/poe2/builds/x/character/a-1/Bia').nome, 'Bia');
  for (const u of ['https://poe.ninja/poe2/pob/1a2b', 'https://poe.ninja.golpe.com/poe2/profile/a/b/character/c', 'https://golpe.com/poe.ninja/poe2/character/x', 'eNrtPd', 'https://poe.ninja/poe1/profile/a/b/character/c', 'https://poe.ninja/poe2/profile/a/b/character/%E0%A4%A']) assert.equal(paginaNinja(u), null, u);
});
test('posição do overlay: guarda proporção e nunca sai da tela', () => {
  const t1 = { x: 0, y: 0, width: 1920, height: 1080 }, t2 = { x: -1280, y: 100, width: 1280, height: 720 };
  assert.deepEqual(cantoDoOverlay(t1, null, 300), { x: 740, y: 14 }); const p = posicaoDe({ x: 1480, y: 540 }, t1); assert.deepEqual(cantoDoOverlay(t1, p, 300), { x: 1480, y: 540 });
  assert.deepEqual(cantoDoOverlay(t1, p, 800), { x: 1480, y: 280 }); assert.deepEqual(cantoDoOverlay(t2, p, 300), { x: -440, y: 460 }); assert.deepEqual(posicaoDe({ x: -50, y: 5000 }, t1), { x: 0, y: 1 });
});
