import { createFlower } from './flower.js';
import { createParticles } from './particles.js';
import { createScene } from './scene.js';
import { animateLily } from './interaction.js';

const canvas = document.querySelector('#lily');
const stage = createScene(canvas);
let flower;
let stop;

function showStill() {
  stop?.();
  const geometries = new Set();
  const materials = new Set();
  flower?.traverse(object => {
    if (object.geometry) geometries.add(object.geometry);
    if (object.material) materials.add(object.material);
    if (object.isInstancedMesh) object.dispose();
  });
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => {
    material.map?.dispose();
    material.dispose();
  });
  stage?.key.shadow.dispose();
  stage?.renderer.dispose();
  canvas.remove();
  document.documentElement.classList.remove('animated');
}

try {
  if (stage) {
    flower = createFlower();
    const dust = createParticles(flower);
    flower.add(dust);
    stage.scene.add(flower);
    stop = animateLily(canvas,stage,flower,dust);
    canvas.addEventListener('webglcontextlost',showStill,{once:true});
  } else showStill();
} catch (error) {
  console.warn('The lily could not start. Showing the still image.',error);
  showStill();
}
