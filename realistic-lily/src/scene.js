import * as THREE from 'three';

export function createScene(canvas) {
  let renderer;
  try {
    const context = canvas.getContext('webgl2',{antialias:true,alpha:false});
    if (!context) return null;
    renderer = new THREE.WebGLRenderer({canvas,context});
  } catch (error) {
    console.warn('The WebGL renderer could not start. Showing the still lily.',error);
    return null;
  }
  renderer.setClearColor(0x050408);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 40);
  scene.add(new THREE.HemisphereLight(0xcad5ed, 0x5c3147, .66));
  function light(color, intensity, x, y, z) {
    const source = new THREE.DirectionalLight(color, intensity);
    source.position.set(x, y, z);
    scene.add(source);
    return source;
  }
  const key = light(0xe5e9ff, 3.05, -3.3, 4.2, 2.0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera, {left:-3, right:3, top:3, bottom:-3, near:.5, far:12});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = .014;
  key.shadow.radius = 3.5;
  key.shadow.intensity = .46;
  light(0xbcbeed, 3.4, 2.9, 1.1, -.6);
  light(0xeaa1a7, .84, 1.6, -2.7, 2.4);
  return {renderer, scene, camera, key};
}
