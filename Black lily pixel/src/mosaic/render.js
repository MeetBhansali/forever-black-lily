import { ambientLight, rippleLight, smooth, tileMotion } from './motion.js';

const baseLevel = 128;
const maxLevel = 164;

function shades(color) {
  const rgb = parseInt(color.slice(1), 16);
  const channels = [rgb >> 16, (rgb >> 8) & 255, rgb & 255];
  return Array.from({ length: maxLevel + 1 }, (_, level) =>
    'rgb(' + channels.map(v => Math.min(255, Math.round(v * level / baseLevel))).join(',') + ')');
}

export function createPainter(context, grid) {
  const colors = new Map();
  const tiles = grid.cells.map(({ x, y, color }) => {
    if (!colors.has(color)) colors.set(color, shades(color));
    return { x, y, ...tileMotion(x, y), shades: colors.get(color), level: -1, hover: 0 };
  });

  return function paint(layout, time, dt, pointer, ripples, still, reset) {
    const { left, top, pitch, side } = layout;
    const ease = 1 - Math.exp(-dt * (pointer ? 8 : 4));
    for (const tile of tiles) {
      let level = baseLevel;
      if (still) {
        tile.hover = 0;
      } else {
        const near = pointer ? Math.hypot(tile.x - pointer.x, tile.y - pointer.y) : Infinity;
        tile.hover += (0.14 * smooth(1 - near / 2.8) - tile.hover) * ease;
        let ripple = 0;
        for (const pulse of ripples) {
          const distance = Math.hypot(tile.x - pulse.x, tile.y - pulse.y);
          ripple = Math.max(ripple, rippleLight(distance, time - pulse.start));
        }
        const brightness = 1 + ambientLight(tile, time) + tile.hover + ripple;
        const reveal = smooth((time - tile.start) / 0.72);
        level = Math.min(maxLevel, Math.round(baseLevel * brightness * reveal));
      }
      if (reset || level !== tile.level) {
        context.fillStyle = tile.shades[level];
        context.fillRect(left + tile.x * pitch, top + tile.y * pitch, side, side);
        tile.level = level;
      }
    }
  };
}
