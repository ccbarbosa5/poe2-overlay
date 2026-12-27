// Engine client: a separate process running PoB2, one JSON per line.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import path from 'node:path';

export class Engine {
  constructor({ pob, folder, koffi, limitMs = 90000 }) { Object.assign(this, { pob, folder, koffi, limitMs, pend: new Map(), n: 0 }); }
  start() {
    return this.ready ??= new Promise((ok, fail) => {
      const p = this.p = spawn(process.execPath, [path.join(this.folder, 'host.cjs'), this.pob, path.join(this.folder, 'engine.lua')], { windowsHide: true, env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', ...(this.koffi && { KOFFI: this.koffi }) } });
      let err = ''; const late = setTimeout(() => { fail(new Error('ENGINE_TIMEOUT start')); p.kill(); }, this.limitMs); late.unref();
      p.stderr.on('data', d => { err = (err + d).slice(-2000); });
      p.stdin.on('error', () => {});
      createInterface({ input: p.stdout }).on('line', l => {
        if (!l.startsWith('@@')) return;
        const m = JSON.parse(l.slice(2));
        if (m.ready) { clearTimeout(late); this.version = m.version; return ok(); }
        const q = this.pend.get(m.id); if (!q) return;
        this.pend.delete(m.id); clearTimeout(q.t); m.ok ? q.ok(m.r) : q.fail(new Error(m.error));
      });
      const end = e => {
        clearTimeout(late); const x = new Error('ENGINE_STOPPED ' + (err || e)); fail(x); // whoever waits for this start is told, even if another process took its place
        if (this.p !== p) return;
        for (const q of this.pend.values()) { clearTimeout(q.t); q.fail(x); }
        this.pend.clear(); this.ready = null; this.p = null;
      };
      p.on('error', end); p.on('exit', end);
    });
  }
  async request(op, data = {}) {
    const fresh = !this.ready; await this.start();
    if (op !== 'load') {
      if (fresh && this.last) try { await this.send('load', this.last); } catch (e) { this.last = null; throw e; } // it stopped and started again: gets its build back first
      return this.send(op, data);
    }
    // A build that breaks PoB2 leaves it broken: the process starts clean for the next one
    const p = this.p; try { const r = await this.send(op, data); this.last = data; return r; } catch (e) { if (this.p === p) { this.p = this.ready = null; } p.kill(); throw e; }
  }
  send(op, data) {
    if (!this.p) return Promise.reject(new Error('ENGINE_STOPPED')); const id = ++this.n;
    return new Promise((ok, fail) => {
      const t = setTimeout(() => { this.pend.delete(id); fail(new Error('ENGINE_TIMEOUT')); this.p?.kill(); }, this.limitMs);
      this.pend.set(id, { ok, fail, t });
      this.p.stdin.write(JSON.stringify({ id, op, ...data }) + '\n');
    });
  }
  forget() { this.last = null; }
  close() { this.p?.stdin.end(); }
  restart() { const p = this.p; this.p = this.ready = null; p?.kill(); for (const q of this.pend.values()) { clearTimeout(q.t); q.fail(new Error('ENGINE_STOPPED restart')); } this.pend.clear(); }
}
