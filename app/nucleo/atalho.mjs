// Atalho escolhido pela pessoa: a cada aperto, com o jogo na frente, manda um unico Ctrl+C e le o item uma vez.
// Sem atalho proprio (cfg.atalho nulo) a pessoa usa o Ctrl+C do jogo e nada e enviado.
const MOD = '(?:(?:Ctrl|Alt|Shift)\\+)';
const SOLTA = new RegExp(`^${MOD}{0,3}(?:F(?:[1-9]|1\\d|2[0-4])|Insert|Delete|Home|End|PageUp|PageDown|num(?:\\d|add|sub|mult|div|dec))$`), COMBO = new RegExp(`^(?=.*(?:Ctrl|Alt)\\+)${MOD}{1,3}(?:[A-Z0-9]|Space)$`);
export const atalhoValido = a => typeof a === 'string' && (SOLTA.test(a) || COMBO.test(a));
const CTRL = 0x11, C = 0x43, OUTROS = [0x10, 0x12, 0x5b, 0x5c], SOLTAR = 2; // Shift, Alt e Windows atrapalham o Ctrl+C
const espera = ms => new Promise(r => setTimeout(r, ms));

// Tecla que so avisa o app (nada e enviado ao jogo). Tambem fica presa apenas com o jogo na frente.
export function criarAviso({ atalhos, jogoNaFrente, acao, limite = 600 }) {
  let atual = null, ligado = null, ultimo = -1e9;
  const solta = () => { if (ligado) atalhos.unregister(ligado); ligado = null; };
  const aperto = () => { const agora = Date.now(), segurando = agora - ultimo < limite; ultimo = agora; if (!segurando && jogoNaFrente()) acao(); };
  return { usar(a) { solta(); atual = a; }, solta, aperto, olhar(ativo) { const quer = ativo && atual && jogoNaFrente(); if (quer && !ligado) { try { if (atalhos.register(atual, aperto)) ligado = atual; } catch {} } else if (!quer && ligado) solta(); } };
}

export function criarAtalho({ user32, atalhos, ler, aoLer, aoFalhar, jogo = 'Path of Exile 2', limite = 600 }) {
  const frente = user32.func('intptr_t __stdcall GetForegroundWindow()'), titulo = user32.func('int __stdcall GetWindowTextW(intptr_t janela, _Out_ uint16_t *texto, int max)');
  const tecla = user32.func('void __stdcall keybd_event(uint8_t vk, uint8_t scan, uint32_t flags, uintptr_t extra)'), apertada = user32.func('int16_t __stdcall GetAsyncKeyState(int vk)'), seq = user32.func('uint32_t __stdcall GetClipboardSequenceNumber()');
  const buf = new Uint16Array(256); let atual = null, ligado = null, ultimo = -1e9, lendo = false;
  const jogoNaFrente = () => { const n = titulo(frente(), buf, 256); return String.fromCharCode(...buf.subarray(0, Math.max(0, n))) === jogo; };
  async function copiar() {
    const meuCtrl = !(apertada(CTRL) & 0x8000); if (meuCtrl) tecla(CTRL, 0x1d, 0, 0);
    for (const k of OUTROS) if (apertada(k) & 0x8000) tecla(k, 0, SOLTAR, 0);
    tecla(C, 0x2e, 0, 0); await espera(30); tecla(C, 0x2e, SOLTAR, 0); if (meuCtrl) tecla(CTRL, 0x1d, SOLTAR, 0);
  }
  async function aperto() {
    const agora = Date.now(), segurando = agora - ultimo < limite; ultimo = agora; // tecla segurada repete: conta como um aperto
    if (segurando || lendo || !jogoNaFrente()) return;
    lendo = true;
    try { const antes = seq(); await copiar(); for (let i = 0; i < 25 && seq() === antes; i++) await espera(20); if (seq() === antes) aoFalhar(); else aoLer(await ler()); } catch { aoFalhar(); } finally { lendo = false; }
  }
  const solta = () => { if (ligado) atalhos.unregister(ligado); ligado = null; };
  return {
    livre(a) { if (a === ligado) return true; let ok = false; try { ok = atalhos.register(a, () => {}); } catch {} if (ok) atalhos.unregister(a); return ok; },
    usar(a) { solta(); atual = a; },
    // So prende a tecla enquanto o jogo esta na frente: nos outros programas ela continua normal
    olhar(ativo) { const quer = ativo && atual && jogoNaFrente(); if (quer && !ligado) { try { if (atalhos.register(atual, aperto)) ligado = atual; } catch {} } else if (!quer && ligado) solta(); },
    solta, aperto, jogoNaFrente,
  };
}
