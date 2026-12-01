import * as THREE from 'three';
import { foldedPoint } from './flower.js';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';

export function createParticles(flower) {
  let seed = 73829;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const samplers = flower.children.filter(mesh => mesh.name === 'tepal')
    .map(mesh => new MeshSurfaceSampler(mesh).setRandomGenerator(random).setWeightAttribute('dustWeight').build());
  const count = 9600 * samplers.length;
  const positions = new Float32Array(count*3), normals = new Float32Array(count*3);
  const colors = new Float32Array(count*3), sizes = new Float32Array(count);
  const offsets = new Float32Array(count*3), petalIds = new Float32Array(count);
  const bud = new THREE.Vector3();
  const point = new THREE.Vector3(), normal = new THREE.Vector3(), uv = new THREE.Vector2();
  const palette = ['#c4c1ce', '#838299', '#a7a0a9', '#b6818b', '#783b51', '#eadfd7'].map(c => new THREE.Color(c));
  const tint = new THREE.Color();
  for (let i = 0; i < count; i++) {
    // Interleaving keeps all six petals populated when mobile draws a shorter prefix.
    const petal = i % samplers.length;
    samplers[petal].sample(point, normal, undefined, uv);
    point.addScaledVector(normal,.0014).toArray(positions,i*3);
    foldedPoint(petal,uv.y,point,bud).sub(point).toArray(offsets,i*3);
    petalIds[i] = petal;
    normal.toArray(normals,i*3);
    const edge = Math.abs(2*uv.x-1);
    const rare = random() > .981;
    const radiance = (.37 + 1.15*random()**2 + .51*edge**5)
      * (.16 + .84*THREE.MathUtils.smoothstep(uv.y,.06,.45));
    const pigment = rare ? 5 : Math.floor(random()*5);
    tint.copy(palette[pigment]).multiplyScalar(radiance).toArray(colors,i*3);
    sizes[i] = rare ? 1.55 + .35*random() : .47 + 1.00*random()**2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions,3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals,3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors,3));
  geometry.setAttribute('foldOffset', new THREE.BufferAttribute(offsets,3));
  geometry.setAttribute('petalId', new THREE.BufferAttribute(petalIds,1));
  geometry.setAttribute('grain', new THREE.BufferAttribute(sizes,1));
  const material = new THREE.ShaderMaterial({
    vertexColors: true, transparent: true, depthWrite: false,
    uniforms: { scale: { value: 1 }, coverage: { value: 1 },
      folds: {value: new Float32Array(6)}, sweep: {value: -2}, time: {value: 0} },
    vertexShader: `
      attribute float grain, petalId;
      attribute vec3 foldOffset;
      uniform float folds[6], sweep, time;
      uniform float scale;
      varying vec3 tint;
      varying float opacity;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position + foldOffset*folds[int(petalId)], 1.);
        vec3 N = normalize(normalMatrix * normal);
        vec3 V = normalize(-mv.xyz);
        vec3 L = normalize(vec3(-3.3, 4.2, 2.));
        float rim = pow(1. - abs(dot(N,V)), 2.);
        float grazing = max(0.,dot(faceforward(N,-V,N),L));
        float flash = step(1.5,grain)*pow(abs(dot(N,normalize(V + L))),14.);
        tint = color * (.09 + 1.75*grazing*grazing + .64*rim + 2.2*flash);
        float blade = length(position.xy)*.41 + .08*sin(petalId*2.3);
        float wave = exp(-70.*(blade-sweep)*(blade-sweep));
        float glint = step(1.54,grain)*pow(max(0.,sin(time*.79 + dot(position,vec3(8.,9.,4.)))),16.);
        tint *= 1. + wave*(.38 + .65*step(1.06,grain)) + .36*glint;
        float footprint = grain * scale * (1.+.13*wave) / -mv.z;
        gl_PointSize = clamp(footprint, 1., 5.);
        opacity = min(1., footprint * footprint) * (.58 + .32*grazing + .10*rim);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float coverage;
      varying vec3 tint;
      varying float opacity;
      void main() {
        float d = length(gl_PointCoord - .5)*2.;
        float alpha = 1. - smoothstep(.23, 1., d);
        gl_FragColor = vec4(tint, alpha * opacity * coverage);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.Points(geometry, material);
}
