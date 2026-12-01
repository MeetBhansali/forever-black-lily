import * as THREE from 'three';

export function createScene(canvas) {
  const context = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.setClearColor(0x000000, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-3.2, 3.2, 2.3, -2.3, .1, 20);
  camera.position.set(0, .60, 8);
  scene.add(new THREE.HemisphereLight(0xf1e3fa, 0x774051, 1.3));
  const key = new THREE.DirectionalLight(0xffe5dd, 2.5);
  key.position.set(-3, 4, 3);
  const fill = new THREE.DirectionalLight(0xf0e2ff, 1.65);
  fill.position.set(2, -.5, 4);
  scene.add(key, fill);
  return { renderer, scene, camera };
}
