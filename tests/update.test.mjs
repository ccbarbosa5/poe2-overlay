import test from 'node:test'; import assert from 'node:assert/strict'; import { EventEmitter } from 'node:events'; import { createUpdater } from '../app/core/update.mjs';
const fake = f => Object.assign(new EventEmitter(), { checkForUpdates: f, quitAndInstall(...a) { this.installed = a; } });
test('finds, downloads and installs only when ready', async () => {
  const u = fake(async () => { u.emit('update-available', { version: '9.0.0' }); }), a = createUpdater(u, () => {});
  await a.check(); assert.deepEqual(a.state, { phase: 'downloading', version: '9.0.0', pct: 0 }); a.install(); assert.equal(u.installed, undefined);
  u.emit('download-progress', { percent: 41.9 }); assert.equal(a.state.pct, 41);
  u.emit('update-downloaded', { version: '9.0.0' }); u.emit('error', new Error('x')); assert.equal(a.state.phase, 'ready'); a.install(); assert.deepEqual(u.installed, [true, true]);
});
test('up to date, failure and retry', async () => {
  let drops = true; const u = fake(async () => { if (drops) throw new Error('offline'); u.emit('update-not-available', {}); }), a = createUpdater(u, () => {});
  await a.check(); assert.equal(a.state.phase, 'failed'); drops = false; await a.check(); assert.equal(a.state.phase, 'up_to_date');
});
