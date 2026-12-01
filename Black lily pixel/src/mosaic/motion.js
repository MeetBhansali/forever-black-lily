// Grid coordinates of the throat and the six main petal tips.
export const throat = { x: 9, y: 6 };
const tips = [[9, 0], [15, 1], [18, 7], [14, 13], [5, 12], [0, 8]];
export const revealEnd = 3.6;
export const rippleDuration = 1.05;

export function smooth(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

export function tileMotion(x, y) {
  const dx = x - throat.x;
  const dy = y - throat.y;
  const radius = Math.hypot(dx, dy);
  let petal = 0;
  let best = -Infinity;
  for (const [index, [tipX, tipY]] of tips.entries()) {
    const vx = tipX - throat.x;
    const vy = tipY - throat.y;
    const projection = (dx * vx + dy * vy) / Math.hypot(vx, vy);
    if (projection > best) {
      best = projection;
      petal = index;
    }
  }
  const stagger = ((x * 13 + y * 7) % 11) / 10;
  return { radius, petal, start: 0.12 + radius * 0.255 + stagger * 0.32 };
}

export function ambientLight(tile, time) {
  if (time < revealEnd) return 0;
  const age = time - revealEnd;
  const turn = Math.floor(age / 4.2);
  if (tile.petal !== (turn * 5) % tips.length) return 0;
  const front = (age % 4.2) * 3.6 - 2;
  const band = Math.max(0, 1 - Math.abs(tile.radius - front) / 2.1);
  return 0.085 * smooth(band);
}

export function rippleLight(distance, age) {
  if (age < 0 || age >= rippleDuration || distance >= 5) return 0;
  const band = 1 - Math.abs(distance - age * 4.8) / 1.5;
  return 0.23 * smooth(band) * smooth(age / 0.13) * smooth(1 - age / rippleDuration);
}
