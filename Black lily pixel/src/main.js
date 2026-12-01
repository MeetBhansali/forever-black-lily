import { createGrid, fitGrid } from './mosaic/grid.js';
import { lilyRows } from './mosaic/lily.js';
import { throat, revealEnd, rippleDuration } from './mosaic/motion.js';
import { palette } from './mosaic/palette.js';
import { createPainter } from './mosaic/render.js';

const canvas = document.querySelector('#lily');
const stage = canvas.parentElement;

function start(context) {
  const grid = createGrid(lilyRows, palette);
  const paint = createPainter(context, grid);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let still = motion.matches;
  const ripples = [];
  let layout, frame, previous, pointer;
  let elapsed = still ? revealEnd : 0;

  function draw(dt, reset = false) {
    paint(layout, elapsed, dt, pointer, ripples, still, reset);
  }
  function tick(now) {
    frame = undefined;
    previous ??= now;
    const dt = (now - previous) / 1000;
    if (elapsed < revealEnd || ripples.length || dt >= 1 / 30) {
      previous = now;
      elapsed += dt;
      while (ripples.length && elapsed - ripples[0].start >= rippleDuration) ripples.shift();
      draw(dt);
    }
    wake();
  }
  function wake() {
    if (frame === undefined && layout && !still && !document.hidden) {
      frame = requestAnimationFrame(tick);
    }
  }
  function pause() {
    cancelAnimationFrame(frame);
    frame = previous = pointer = undefined;
    ripples.length = 0;
  }
  function resize() {
    const rect = canvas.getBoundingClientRect();
    const snap = edge => Math.round(edge * devicePixelRatio);
    const width = snap(rect.right) - snap(rect.left);
    const height = snap(rect.bottom) - snap(rect.top);
    if (!width || !height || context.isContextLost?.()) return;
    const resized = !layout || width !== canvas.width || height !== canvas.height;
    if (resized) {
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      layout = fitGrid(grid, width, height);
      pointer = undefined;
    }
    draw(0, resized);
    stage.classList.add('painted');
    stage.disabled = still;
    stage.setAttribute('aria-hidden', String(still));
    wake();
  }
  function watchResolution() {
    resize();
    matchMedia(`(resolution: ${devicePixelRatio}dppx)`)
      .addEventListener('change', watchResolution, { once: true });
  }
  function hit(event) {
    if (!layout || !layout.pitch) return null;
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) * canvas.width / rect.width - layout.left) / layout.pitch;
    const y = ((event.clientY - rect.top) * canvas.height / rect.height - layout.top) / layout.pitch;
    const cell = lilyRows[Math.floor(y)]?.[Math.floor(x)];
    return cell && cell !== '.' ? { x: x - 0.5, y: y - 0.5 } : null;
  }

  stage.addEventListener('pointermove', event => {
    if (!still && event.pointerType !== 'touch') pointer = hit(event);
  });
  for (const type of ['pointerleave', 'pointercancel', 'blur']) {
    stage.addEventListener(type, () => { pointer = undefined; });
  }
  stage.addEventListener('click', event => {
    if (still) return;
    const origin = event.detail === 0 ? throat : hit(event);
    if (!origin || elapsed - (ripples.at(-1)?.start ?? -Infinity) < 0.15) return;
    if (ripples.length === 3) ripples.shift();
    ripples.push({ ...origin, start: elapsed });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
    else wake();
  });
  motion.addEventListener('change', event => {
    still = event.matches;
    pause();
    elapsed = Math.max(elapsed, revealEnd);
    resize();
  });
  canvas.addEventListener('contextlost', event => {
    event.preventDefault();
    pause();
    layout = undefined;
    stage.disabled = true;
    stage.setAttribute('aria-hidden', 'true');
    stage.classList.remove('painted');
    elapsed = revealEnd;
  });
  canvas.addEventListener('contextrestored', resize);
  new ResizeObserver(resize).observe(canvas);
  watchResolution();
}

const context = canvas.getContext('2d', { alpha: false });
if (context) start(context);
