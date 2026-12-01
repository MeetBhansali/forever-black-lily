import { playFallback } from './motion-fallback.js';
import { createFlower } from './flower.js';
import { createScene } from './scene.js';
import { animateLily } from './interaction.js';

const canvas = document.querySelector('#lily');
const stage = canvas.parentElement;
let view, flower, stop;

function showStill() {
  stop?.();
  stage.classList.remove('painted');
  stage.disabled = true;
  stage.setAttribute('aria-hidden', 'true');
  const materials = new Set();
  flower?.traverse(object => {
    object.geometry?.dispose();
    if (object.material) materials.add(object.material);
    if (object.isInstancedMesh) object.dispose();
  });
  materials.forEach(material => { material.map?.dispose(); material.dispose(); });
  view?.renderer.dispose();
  playFallback(stage);
}
try {
  view = createScene(canvas);
  if (view) {
    flower = createFlower();
    view.scene.add(flower);
    stop = animateLily(canvas, view, flower);
    canvas.addEventListener('webglcontextlost', showStill, { once: true });
  } else showStill();
} catch (error) {
  console.warn('Showing the still lily.', error);
  showStill();
}
