import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export const finish = 12.5;
const smooth = THREE.MathUtils.smoothstep;
const drift = [
  // Delay, lateral and vertical travel, roll, tip slip, maximum surface loss.
  [1.70, .33, -.65, -.34, .21, .37],
  [ .62,-.72,-1.12,  .56,-.25, .82],
  [ .05,-.65, -.64,  .28,-.32, .98],
  [ .34, .46, -.28, -.19, .28, .74],
  [ .85, .69, -.57, -.35, .39, .92],
  [1.16, .63, -.98, -.46, .28, .81],
];

export function poseFlower(flower, petals, time, yaw, pitch) {
  const turn = smooth(time, 1.1, 6.8) * (1 - smooth(time, 8.5, finish));
  flower.rotation.set(-.83 - .16*turn + pitch, -.09 + .37*turn + yaw, -.035 + .032*turn);
  for (let i = 0; i < petals.length; i++) {
    const mesh = petals[i], tip = mesh.children[0];
    const [delay, x, y, roll, slip, loss] = drift[i];
    const away = smooth(time, 4.2 + delay, 7.6 + .55*delay);
    const home = smooth(time, 8.2 + .55*delay, 11.35 + .55*delay);
    const peel = away * (1-home);
    const lift = Math.sin(Math.PI*peel);
    const fold = .54 * (1-smooth(time, .18 + i*.035, 1.65 + i*.065)) + .50*peel;
    mesh.morphTargetInfluences[0] = tip.morphTargetInfluences[0] = fold;
    mesh.position.set(x*peel, y*peel, -.35*peel + .16*lift);
    mesh.rotation.set(-.29*peel, slip*peel, roll*peel);
    tip.position.set(slip*peel, -.31*peel, .19*lift);
    tip.rotation.set(.14*peel, -.17*peel, -.16*roll*peel);
    mesh.material.uniforms.erosion.value = loss * peel;
  }
}

// Sample the lit flower once per square; the displayed scene always passes through this shader.
export function createMosaic(renderer) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
  });
  const uniforms = {
    frame: { value: target.texture }, resolution: { value: new THREE.Vector2() },
    pitch: { value: 1 }, opening: { value: 0 }, coarse: { value: 0 },
    pulse: { value: -1 }, origin: { value: new THREE.Vector2(.5,.5) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false,
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
      uniform sampler2D frame;
      uniform vec2 resolution, origin;
      uniform float pitch, opening, coarse, pulse;
      float seed(vec2 id) { return fract(sin(dot(id, vec2(17.31,61.52))) * 4194.07); }
      void main() {
        vec2 pos = gl_FragCoord.xy - floor(.5*resolution);
        vec2 parent = floor(pos/(6.*pitch));
        float order = .35*length(parent)/12. + .65*seed(parent);
        float size = pitch;
        if (opening < .95 + order*.40) size *= 3.;
        if (opening < .37 + order*.27) size = 6.*pitch;
        if (coarse > .19 + .53*order) size = max(size, 2.*pitch);
        // Keep the surviving style legible as the outer remnants coarsen.
        if (coarse > .88 + .15*order && abs(parent.x) > 3.) size = max(size, 3.*pitch);
        vec2 id = floor(pos/size);
        vec2 uv = ((id+.5)*size + floor(.5*resolution)) / resolution;
        vec3 col = texture2D(frame, uv).rgb;
        float luma = dot(col, vec3(.2126,.7152,.0722));
        vec3 ash = vec3(.91,.79,.85) * sqrt(luma)*.79;
        col = mix(ash, col, smoothstep(.10,.85,opening));
        if (pulse >= 0. && pulse < 1.1) {
          float d = length((uv-origin)*resolution / resolution.y);
          float wave = 1.-smoothstep(.015,.12,abs(d - pulse*.87));
          col += sqrt(col)*vec3(.25,.19,.26)*wave*(1.-smoothstep(.60,1.10,pulse));
        }
        float gutter = max(1., floor(size * .12 + .5));
        vec2 inside = step(vec2(gutter), mod(pos, size));
        gl_FragColor = vec4(col * inside.x * inside.y, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const screen = new FullScreenQuad(material);
  return {
    origin: uniforms.origin.value,
    resize(width, height) {
      // Detail follows the displayed bloom. Two source samples per fine cell preserve narrow filaments.
      const pitch = Math.max(3, Math.round(width / (width < 520 ? 123 : 145)));
      uniforms.resolution.value.set(width, height);
      uniforms.pitch.value = pitch;
      target.setSize(Math.ceil(2 * width / pitch), Math.ceil(2 * height / pitch));
    },
    render(scene, camera, time, pulse) {
      uniforms.opening.value = time;
      uniforms.coarse.value = smooth(time, 6.4, 8.65) * (1-smooth(time, 9, 10.85));
      uniforms.pulse.value = pulse;
      renderer.setRenderTarget(target);
      renderer.render(scene,camera);
      renderer.setRenderTarget(null);
      screen.render(renderer);
    },
    dispose() { target.dispose(); material.dispose(); screen.dispose(); },
  };
}
