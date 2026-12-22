import test from 'node:test'; import assert from 'node:assert/strict'; import { EventEmitter } from 'node:events'; import { atualizador } from '../app/nucleo/atualizar.mjs';
const falso = f => Object.assign(new EventEmitter(), { checkForUpdates: f, quitAndInstall(...a) { this.instalou = a; } });
test('acha, baixa e só instala quando está pronta', async () => {
  const u = falso(async () => { u.emit('update-available', { version: '9.0.0' }); }), a = atualizador(u, () => {});
  await a.procurar(); assert.deepEqual(a.estado, { fase: 'baixando', versao: '9.0.0', pct: 0 }); a.instalar(); assert.equal(u.instalou, undefined);
  u.emit('download-progress', { percent: 41.9 }); assert.equal(a.estado.pct, 41);
  u.emit('update-downloaded', { version: '9.0.0' }); u.emit('error', new Error('x')); assert.equal(a.estado.fase, 'pronta'); a.instalar(); assert.deepEqual(u.instalou, [true, true]);
});
test('em dia, falha e nova tentativa', async () => {
  let cai = true; const u = falso(async () => { if (cai) throw new Error('sem internet'); u.emit('update-not-available', {}); }), a = atualizador(u, () => {});
  await a.procurar(); assert.equal(a.estado.fase, 'falhou'); cai = false; await a.procurar(); assert.equal(a.estado.fase, 'em_dia');
});
