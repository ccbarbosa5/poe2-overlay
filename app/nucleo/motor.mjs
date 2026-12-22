// Cliente do motor: um processo separado com o PoB2, JSON por linha.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import path from 'node:path';

export class Motor {
  constructor({ pob, pasta, koffi, limiteMs = 90000 }) { Object.assign(this, { pob, pasta, koffi, limiteMs, pend: new Map(), n: 0 }); }
  iniciar() {
    return this.pronto ??= new Promise((ok, falha) => {
      const p = this.p = spawn(process.execPath, [path.join(this.pasta, 'host.cjs'), this.pob, path.join(this.pasta, 'motor.lua')], { windowsHide: true, env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', ...(this.koffi && { KOFFI: this.koffi }) } });
      let err = '';
      p.stderr.on('data', d => { err = (err + d).slice(-2000); });
      p.stdin.on('error', () => {});
      createInterface({ input: p.stdout }).on('line', l => {
        if (!l.startsWith('@@')) return;
        const m = JSON.parse(l.slice(2));
        if (m.pronto) { this.versao = m.versao; return ok(); }
        const q = this.pend.get(m.id); if (!q) return;
        this.pend.delete(m.id); clearTimeout(q.t); m.ok ? q.ok(m.r) : q.falha(new Error(m.erro));
      });
      const fim = e => {
        if (this.p !== p) return;
        const x = new Error('MOTOR_PAROU ' + (err || e)); falha(x);
        for (const q of this.pend.values()) { clearTimeout(q.t); q.falha(x); }
        this.pend.clear(); this.pronto = null; this.p = null;
      };
      p.on('error', fim); p.on('exit', fim);
    });
  }
  async pedir(op, dados = {}) {
    await this.iniciar();
    if (op !== 'carregar') return this.envia(op, dados);
    // Uma build que quebra o PoB2 o deixa quebrado: o processo recomeca limpo para a proxima
    const p = this.p; try { return await this.envia(op, dados); } catch (e) { if (this.p === p) { this.p = this.pronto = null; } p.kill(); throw e; }
  }
  envia(op, dados) {
    const id = ++this.n;
    return new Promise((ok, falha) => {
      const t = setTimeout(() => { this.pend.delete(id); falha(new Error('MOTOR_DEMOROU')); this.p?.kill(); }, this.limiteMs);
      this.pend.set(id, { ok, falha, t });
      this.p.stdin.write(JSON.stringify({ id, op, ...dados }) + '\n');
    });
  }
  fechar() { this.p?.stdin.end(); }
}
