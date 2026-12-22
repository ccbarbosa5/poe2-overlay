// Onde o veredito aparece. Guarda proporcoes da tela, para valer em qualquer monitor.
export const LARGURA = 440;
const entre = (v, a, b) => Math.min(Math.max(v, a), Math.max(a, b));
export const posicaoDe = (canto, tela) => ({ x: entre((canto.x - tela.x) / (tela.width - LARGURA), 0, 1), y: entre((canto.y - tela.y) / tela.height, 0, 1) });
export function cantoDoOverlay(tela, pos, altura) {
  if (!pos) return { x: Math.round(tela.x + (tela.width - LARGURA) / 2), y: tela.y + 14 };
  return { x: Math.round(tela.x + pos.x * (tela.width - LARGURA)), y: Math.round(entre(tela.y + pos.y * tela.height, tela.y, tela.y + tela.height - altura)) };
}
