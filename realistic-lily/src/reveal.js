import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export const smooth = THREE.MathUtils.smoothstep;
export const mosaicEnd = 2.35;
export const bloomEnd = 3.52;
const delays = [0, .29, .11, .42, .17, .35];

export function petalFold(time, index) {
  return 1 - smooth(time, 1.38 + delays[index], 3.10 + delays[index]);
}

// The only input image is the current scene. Nested grids share an origin,
// so a parent square resolves into four children at the same location.
export function createMosaic(renderer) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
    colorSpace: THREE.LinearSRGBColorSpace,
  });
  const uniforms = {
    frame: {value: target.texture}, resolution: {value: new THREE.Vector2()},
    baseCell: {value: 1}, time: {value: 0},
  };
  const material = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms,
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: `
      varying vec2 coord;
      uniform sampler2D frame;
      uniform vec2 resolution;
      uniform float time, baseCell;

      float hash(vec2 p) {
        return fract(sin(dot(p,vec2(37.71,91.17)))*13843.29);
      }
      vec4 tile(float size) {
        vec2 grid = (coord-.5)*resolution/size;
        vec2 id = floor(grid);
        vec2 center = (id+.5)*size/resolution + .5;
        vec4 flower = texture2D(frame,center);
        float seed = hash(id);
        float delay = .06 + .60*length((center-.5)*resolution/resolution.y) + .40*seed;
        float appear = smoothstep(delay,delay+.32,time);
        float detail = smoothstep(.92,2.22,time);
        float lumen = dot(flower.rgb,vec3(.2126,.7152,.0722));
        // A hairline crossing one cell should not become a detached, solid square.
        vec2 offset = vec2(.27*size/resolution.x,0.);
        float support = .5*(texture2D(frame,center-offset).a + texture2D(frame,center+offset).a);
        vec3 stone = mix(vec3(.032,.029,.040),vec3(.082,.080,.088),seed);
        stone *= .63 + 3.8*sqrt(max(0.,lumen));
        vec2 edge = .5-abs(fract(grid)-.5);
        float grout = smoothstep(.018,.087,min(edge.x,edge.y));
        float mask = flower.a*appear*mix(grout*smoothstep(.04,.75,support),1.,detail);
        return vec4(mix(stone,flower.rgb,detail)*mask,mask);
      }
      void main() {
        float subdivision = 4.*smoothstep(.79,2.18,time);
        float cell = max(1.,baseCell*exp2(-floor(subdivision)));
        vec4 mosaic = mix(tile(cell),tile(max(1.,cell*.5)),smoothstep(0.,1.,fract(subdivision)));
        vec4 result = mix(mosaic,texture2D(frame,coord),smoothstep(1.77,2.35,time));
        gl_FragColor = vec4(result.rgb / max(result.a,.001),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb = mix(vec3(5.,4.,8.)/255.,gl_FragColor.rgb,clamp(result.a,0.,1.));
      }`,
  });
  const screen = new FullScreenQuad(material);
  return {
    resize(width,height,dpr) {
      target.setSize(Math.round(width*dpr),Math.round(height*dpr));
      uniforms.resolution.value.set(width,height);
      uniforms.baseCell.value = Math.max(8,Math.min(width,height)/31);
    },
    render(scene,camera,time) {
      uniforms.time.value = time;
      renderer.setRenderTarget(target);
      renderer.setClearAlpha(0);
      renderer.render(scene,camera);
      renderer.setRenderTarget(null);
      renderer.setClearAlpha(1);
      screen.render(renderer);
    },
    dispose() { target.dispose(); material.dispose(); screen.dispose(); },
  };
}
