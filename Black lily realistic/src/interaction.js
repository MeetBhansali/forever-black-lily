import * as THREE from 'three';
import { createMosaic, bloomEnd, mosaicEnd, petalFold, smooth } from './reveal.js';

export function animateLily(canvas, {renderer, scene, camera, key}, flower, dust) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-width: 600px), (pointer: coarse)');
  const petals = flower.children.filter(mesh => mesh.name === 'tepal');
  const uniforms = dust.material.uniforms;
  const events = new AbortController();
  const options = {signal: events.signal};
  const rest = {pitch: -.48, yaw: -.18, roll: -.10};
  let mosaic = motion.matches ? null : createMosaic(renderer);
  let elapsed = motion.matches ? bloomEnd : 0;
  let pitch = 0, yaw = 0, drag = null, pulseStart = -Infinity;
  let width = 1, height = 1, frame = 0, previous, lastCompact;
  let cameraCenter = 0, lastShadow = -Infinity;
  key.shadow.autoUpdate = false;
  const clamp = THREE.MathUtils.clamp;
  flower.rotation.set(rest.pitch,rest.yaw,rest.roll);

  function wake() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function tilt(x,y) {
    yaw = clamp(x,-.39,.39);
    pitch = clamp(y,-.24,.24);
    wake();
  }
  function shimmer() {
    if (!motion.matches && elapsed-pulseStart > 1.5) {
      pulseStart = Math.max(3.52,elapsed);
      wake();
    }
  }

  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary) {
      if (drag) drag.moved = true;
      return;
    }
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId, x:e.clientX, y:e.clientY, yaw, pitch, moved:false};
  }, options);
  canvas.addEventListener('pointermove', e => {
    if (drag?.id === e.pointerId) {
      const dx = e.clientX-drag.x, dy = e.clientY-drag.y;
      drag.moved ||= Math.hypot(dx,dy) >= 5;
      if (drag.moved) tilt(drag.yaw+dx/width*1.2, drag.pitch+dy/height*.9);
    } else if (!drag && !motion.matches && e.pointerType === 'mouse') {
      const rect = canvas.getBoundingClientRect();
      tilt(((e.clientX-rect.left)/width-.5)*.18, ((e.clientY-rect.top)/height-.5)*.11);
    }
  }, options);
  function release(e) {
    if (drag?.id !== e.pointerId) return;
    const tap = e.type === 'pointerup' && !drag.moved && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5;
    drag = null;
    tilt(0,0);
    if (tap) shimmer();
  }
  for (const event of ['pointerup','pointercancel','lostpointercapture']) {
    canvas.addEventListener(event,release,options);
  }
  canvas.addEventListener('pointerleave', () => { if (!drag) tilt(0,0); }, options);
  canvas.addEventListener('blur', () => { drag = null; tilt(0,0); }, options);
  canvas.addEventListener('keydown', e => {
    const delta = {ArrowLeft:[-.1,0], ArrowRight:[.1,0], ArrowUp:[0,-.07], ArrowDown:[0,.07]}[e.key];
    if (delta) {
      e.preventDefault();
      tilt(yaw+delta[0],pitch+delta[1]);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!e.repeat) shimmer();
    } else if (e.key === 'Escape') tilt(0,0);
  }, options);

  function resize() {
    const nextWidth = Math.max(1,canvas.clientWidth);
    const nextHeight = Math.max(1,canvas.clientHeight);
    const dpr = Math.min(devicePixelRatio,compact.matches ? 1.6 : 2);
    if (width === nextWidth && height === nextHeight && lastCompact === compact.matches &&
        renderer.getPixelRatio() === dpr) return;
    width = nextWidth;
    height = nextHeight;
    lastCompact = compact.matches;
    const total = dust.geometry.attributes.position.count;
    dust.geometry.setDrawRange(0,Math.floor(total*(compact.matches ? .42 : 1)));
    const shadowSize = compact.matches ? 768 : 1024;
    if (key.shadow.map && key.shadow.mapSize.x !== shadowSize) {
      key.shadow.map.dispose();
      key.shadow.map = null;
    }
    key.shadow.mapSize.set(shadowSize,shadowSize);
    key.shadow.needsUpdate = true;
    camera.aspect = width/height;
    const portraitFrame = camera.aspect < 1.15;
    // Fit both the spread of the petals and the height of the tilted bloom.
    camera.position.z = Math.max(portraitFrame ? 9.85 : 9.94, 9.99 / camera.aspect);
    cameraCenter = portraitFrame ? -.01 : -.055;
    camera.updateProjectionMatrix();
    renderer.setDrawingBufferSize(width,height,dpr);
    uniforms.scale.value = dpr*height/46;
    mosaic?.resize(width,height,compact.matches ? Math.min(dpr,1.25) : dpr);
    wake();
  }

  function draw(now) {
    frame = 0;
    const dt = Math.min((now-(previous ?? now))/1000,.12);
    previous = now;
    const still = motion.matches;
    elapsed = still ? Math.max(elapsed,bloomEnd) : elapsed+dt;
    const sway = still ? 0 : Math.sin(elapsed*.27)*smooth(elapsed,2.2,4.1);
    const blend = still ? 1 : 1-Math.exp(-(drag ? 9 : 4.4)*dt);
    const turnStrength = smooth(elapsed,2.2,3.5);
    flower.rotation.x += (rest.pitch+pitch*turnStrength+.011*sway-flower.rotation.x)*blend;
    flower.rotation.y += (rest.yaw+yaw*turnStrength-flower.rotation.y)*blend;
    flower.rotation.z = rest.roll+.007*sway;
    flower.position.y = .013*sway;
    for (let i=0; i<petals.length; i++) {
      const fold = petalFold(elapsed,i);
      petals[i].morphTargetInfluences[0] = fold;
      uniforms.folds.value[i] = fold;
    }
    // The folded upper tepal stands higher than the open bloom.
    camera.position.y = cameraCenter + .32*(flower.rotation.x-rest.pitch) + .24*uniforms.folds.value[0];
    const pulseAge = elapsed-pulseStart;
    uniforms.sweep.value = pulseAge >= 0 && pulseAge < 1.5 ? -.35+1.75*pulseAge/1.5 : -.35+1.75*(elapsed-2.05)/1.45;
    if (still || uniforms.sweep.value>1.4) uniforms.sweep.value = -2;
    uniforms.time.value = still ? 0 : elapsed;
    uniforms.coverage.value = smooth(elapsed,1.65,3.16);
    dust.visible = uniforms.coverage.value > 0;

    // Idle sway is too small to justify a shadow pass on every frame.
    if (still || elapsed<3.53 || drag || now-lastShadow>=100) {
      key.shadow.needsUpdate = true;
      lastShadow = now;
    }
    if (mosaic && elapsed<mosaicEnd) {
      mosaic.render(scene,camera,elapsed);
    } else {
      if (mosaic) { mosaic.dispose(); mosaic = null; }
      renderer.render(scene,camera);
    }
    if (!still) wake();
  }

  motion.addEventListener('change', () => { drag = null; tilt(0,0); }, options);
  compact.addEventListener('change',resize,options);
  document.addEventListener('visibilitychange', () => {
    previous = undefined;
    if (document.hidden) {
      cancelAnimationFrame(frame); frame = 0;
      drag = null; yaw = pitch = 0;
    } else wake();
  }, options);
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    events.abort();
    mosaic?.dispose();
  };
}
