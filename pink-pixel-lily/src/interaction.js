import { MathUtils } from 'three';
import { createMosaic, finish, poseFlower } from './reveal.js';

export function animateLily(canvas, { renderer, scene, camera }, flower) {
  const stage = canvas.parentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const petals = flower.children.filter(mesh => mesh.name === 'tepal');
  const mosaic = createMosaic(renderer);
  const events = new AbortController();
  const on = (node, type, handler) => node.addEventListener(type, handler, { signal: events.signal });
  let still = reduced.matches;
  let time = still ? finish : 0, last, frame = 0, pulseStart = -100;
  let yaw = 0, pitch = 0, targetYaw = 0, targetPitch = 0;
  let width = 0, height = 0, dpr = 0;
  let touch;

  function paint() {
    const compact = width/height < 1.3;
    // Give the separated petals room without shrinking the settled portrait on phones.
    const spread = MathUtils.smoothstep(time,4.2,7.3)*(1-MathUtils.smoothstep(time,9.2,11.5));
    const halfWidth = compact ? 3.04 + .53*spread : 3.53;
    if (camera.right !== halfWidth || camera.top !== halfWidth*height/width) {
      camera.left = -halfWidth;
      camera.right = halfWidth;
      camera.top = halfWidth*height/width;
      camera.bottom = -camera.top;
      camera.updateProjectionMatrix();
    }
    poseFlower(flower, petals, time, yaw, pitch);
    mosaic.render(scene, camera, time, time - pulseStart);
    stage.classList.add('painted');
  }
  function wake() {
    if (!frame && !document.hidden && !still) frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = 0;
    const dt = last === undefined ? 0 : (now-last)/1000;
    if (last !== undefined && dt < 1/34) { wake(); return; }
    last = now;
    time += dt;
    const ease = 1 - Math.exp(-dt*8);
    yaw += (targetYaw-yaw)*ease;
    pitch += (targetPitch-pitch)*ease;
    const moving = Math.abs(targetYaw-yaw) + Math.abs(targetPitch-pitch) > .0003;
    if (!moving) { yaw = targetYaw; pitch = targetPitch; }
    paint();
    if (time < finish || time-pulseStart < 1.12 || moving) wake();
    else last = undefined;
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2, 1600 / Math.max(w, h, 1));
    if (!w || !h || (w === width && h === height && ratio === dpr)) return;
    width = w; height = h; dpr = ratio;
    renderer.setDrawingBufferSize(w, h, ratio);
    mosaic.resize(canvas.width, canvas.height);
    paint();
    wake();
  }
  function aim(e) {
    const rect = stage.getBoundingClientRect();
    targetYaw = ((e.clientX-rect.left)/rect.width-.5)*.27;
    targetPitch = ((e.clientY-rect.top)/rect.height-.5)*.16;
    wake();
  }
  function release() {
    touch = undefined;
    targetYaw = targetPitch = 0;
    wake();
  }
  on(stage, 'pointerdown', e => {
    if (still || !e.isPrimary || e.button !== 0) return;
    if (e.pointerType !== 'mouse') { touch = e.pointerId; aim(e); }
  });
  on(stage, 'pointermove', e => {
    if (!still && (e.pointerType === 'mouse' || e.pointerId === touch)) aim(e);
  });
  for (const type of ['pointerleave', 'pointercancel', 'blur']) on(stage, type, release);
  on(stage, 'pointerup', e => { if (e.pointerId === touch) release(); });
  on(stage, 'click', e => {
    if (still) return;
    const rect = stage.getBoundingClientRect();
    if (e.detail) mosaic.origin.set((e.clientX-rect.left)/rect.width, 1-(e.clientY-rect.top)/rect.height);
    else mosaic.origin.set(.5,.5);
    pulseStart = time;
    wake();
  });
  function setPreference(event) {
    if (event) still = event.matches;
    stage.disabled = still;
    stage.setAttribute('aria-hidden', String(still));
    if (still) {
      cancelAnimationFrame(frame); frame = 0; last = undefined;
      time = finish; pulseStart = -100;
      touch = undefined;
      yaw = pitch = targetYaw = targetPitch = 0;
      if (width) paint();
    }
  }
  on(reduced, 'change', setPreference);
  on(document, 'visibilitychange', () => {
    cancelAnimationFrame(frame); frame = 0; last = undefined;
    if (!document.hidden) wake();
  });
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  on(window, 'resize', resize);
  setPreference();
  resize();
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    events.abort();
    mosaic.dispose();
  };
}
