// Where the verdict shows up. Stored as screen proportions, so it works on any monitor.
export const WIDTH = 440, CARD_POS = { x: 1, y: .1 }; // the Market search starts on the right side
const clamp = (v, a, b) => Math.min(Math.max(v, a), Math.max(a, b));
export const positionOf = (corner, area) => ({ x: clamp((corner.x - area.x) / (area.width - WIDTH), 0, 1), y: clamp((corner.y - area.y) / area.height, 0, 1) });
export function overlayCorner(area, pos, height) {
  if (!pos) return { x: Math.round(area.x + (area.width - WIDTH) / 2), y: area.y + 14 };
  return { x: Math.round(area.x + pos.x * (area.width - WIDTH)), y: Math.round(clamp(area.y + pos.y * area.height, area.y, area.y + area.height - height)) };
}
