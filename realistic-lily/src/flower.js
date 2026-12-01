import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const pi = Math.PI;
// Seven transverse sections describe each blade from its insertion to its tip.
// A section gives outward reach, lateral sweep, elevation, half-width and bank.
function blade(angle, curl, sections) {
  const spine = sections.map(([reach,sweep,height]) => new THREE.Vector3(reach,sweep,height));
  const profile = sections.map(([, , ,width,bank]) => new THREE.Vector2(width,bank));
  return {angle, curl, spine: new THREE.CatmullRomCurve3(spine,false,'catmullrom',.46),
    profile: new THREE.SplineCurve(profile)};
}

export const tepals = [
  blade(112,.42,[
    [.04,0,-.21,.038,0],[.22,.01,.22,.30,-.04],[.59,.09,.55,.54,-.11],
    [1.10,.17,.82,.69,-.18],[1.66,.19,.98,.65,-.24],[2.15,.07,.98,.34,-.37],[2.61,-.21,.81,.002,-.72]]),
  blade(167,.38,[
    [.06,0,-.20,.037,0],[.28,-.02,.10,.26,.03],[.66,-.06,.37,.47,.04],
    [1.14,-.09,.52,.58,.08],[1.69,-.10,.62,.56,.25],[2.12,-.04,.53,.35,.42],[2.37,.18,.14,.002,.78]]),
  blade(218,.50,[
    [.04,0,-.17,.038,0],[.27,.01,.17,.30,.02],[.64,.06,.52,.56,.03],
    [1.16,.14,.78,.71,.03],[1.72,.21,.99,.67,-.06],[2.24,.14,.90,.34,-.22],[2.70,-.23,.35,.002,-.61]]),
  blade(284,.47,[
    [.05,0,-.20,.035,0],[.25,-.02,.13,.27,-.08],[.62,-.09,.38,.46,-.21],
    [1.13,-.16,.63,.56,-.35],[1.64,-.14,.73,.56,-.41],[2.08,.02,.51,.33,-.50],[2.35,.30,.01,.002,-.37]]),
  blade(340,.50,[
    [.04,0,-.17,.037,0],[.23,-.02,.23,.31,.02],[.59,-.08,.56,.53,.11],
    [1.09,-.20,.84,.66,.20],[1.66,-.29,1.03,.63,.30],[2.17,-.25,.84,.34,.51],[2.55,.05,.16,.002,.85]]),
  blade(42,.40,[
    [.05,0,-.21,.036,0],[.28,.03,.13,.28,-.04],[.67,.12,.42,.48,-.09],
    [1.23,.19,.65,.64,-.14],[1.81,.22,.91,.64,-.18],[2.32,.15,1.00,.43,-.37],[2.51,-.26,.39,.002,-1.02]]),
];

const spinePoint = new THREE.Vector3(), tangent = new THREE.Vector3();
const across = new THREE.Vector3(), surfaceNormal = new THREE.Vector3(), bank = new THREE.Vector2();

// Broad longitudinal tracts fan out with the blade and converge at each end.
function veinPhase(t, u, index) {
  return u*(23 + 6*Math.sin(pi*t)) + 1.3*Math.sin(4*t + index) + .8*Math.sin(3*u-5*t);
}

export function tepalPoint(index,t,u,out = new THREE.Vector3()) {
  const petal = tepals[index];
  petal.spine.getPoint(t,spinePoint);
  petal.spine.getTangent(t,tangent);
  petal.profile.getPoint(t,bank);
  // Transport each cross-section around the curved axis so the underside rolls into view.
  across.set(-tangent.y,tangent.x,0).normalize().applyAxisAngle(tangent,bank.y);
  surfaceNormal.crossVectors(tangent,across);
  const arch = Math.sin(pi*t), edge = Math.abs(u);
  const margin = (.6*Math.sin(14*t + 2*u + index) + .4*Math.sin(23*t - index + 3*u));
  const breadth = bank.x*u*(1 + .085*u*Math.sin(5*t+index) + .035*margin*edge**4);
  const keel = .047*Math.exp(-90*u*u) - .023*Math.exp(-70*(edge-.21)**2);
  const flute = .0038*Math.cos(veinPhase(t,u,index)) * (1 - .8*t*t);
  const cup = .47*(1-t)**1.6*u*u - .07*t*u**4 + .051*margin*edge**3;
  out.copy(spinePoint).addScaledVector(across,breadth).addScaledVector(surfaceNormal,arch*(keel+flute+cup));
  const angle = petal.angle*pi/180;
  return out.set(out.x*Math.cos(angle)-out.y*Math.sin(angle),out.x*Math.sin(angle)+out.y*Math.cos(angle),out.z);
}

// The throat stays anchored while the distal blade curls inward and lifts.
export function foldedPoint(index, t, point, out) {
  const petal = tepals[index];
  const turn = petal.angle * pi/180;
  const x = Math.cos(turn), y = Math.sin(turn);
  const r = point.x*x + point.y*y, side = -point.x*y + point.y*x;
  const curl = petal.curl * t * (.28+.72*t);
  const bent = r*Math.cos(curl) - point.z*Math.sin(curl);
  const twist = side*(1-.12*t*t) + .045*Math.sin(turn)*t*t;
  return out.set(bent*x - twist*y, bent*y + twist*x, r*Math.sin(curl) + point.z*Math.cos(curl));
}

function petalGeometry(index) {
  const positions = [], folded = [], colors = [], uvs = [], weights = [], indices = [];
  const budPoint = new THREE.Vector3();
  const rows = 80, cols = 48;
  const blade = new THREE.Color(index % 2 ? '#232029' : '#301c27');
  const throat = new THREE.Color('#551a2c');
  const silk = new THREE.Color('#5c505e');
  const nectary = new THREE.Color('#8c4954');
  const p = new THREE.Vector3(), color = new THREE.Color();
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    for (let j = 0; j <= cols; j++) {
      const u = 2*j/cols-1;
      tepalPoint(index, t, u, p);
      positions.push(p.x, p.y, p.z);
      foldedPoint(index,t,p,budPoint);
      folded.push(budPoint.x,budPoint.y,budPoint.z);
      uvs.push(j/cols, t);
      const fiber = (.5 + .5*Math.cos(veinPhase(t,u,index)))**5;
      weights.push(.37 + 1.17*Math.abs(u)**8 + 1.95*fiber + .69*Math.exp(-u*u*70));
      color.copy(throat).lerp(blade, THREE.MathUtils.smoothstep(t,.05,.52))
        .lerp(silk, .10*Math.abs(u)**8 + .18*Math.exp(-u*u*145)*Math.sin(pi*t));
      const guide = Math.exp(-u*u*90) * (1-THREE.MathUtils.smoothstep(t,.16,.47));
      color.lerp(nectary,.67*guide);
      colors.push(color.r, color.g, color.b);
      if (i < rows && j < cols) {
        const a = i*(cols+1)+j, b = a+cols+1;
        indices.push(a, b, a+1, b, b+1, a+1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('dustWeight', new THREE.Float32BufferAttribute(weights,1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // Native morph targets also deform the shadow pass and interpolate the normals.
  const bud = new THREE.BufferGeometry();
  bud.setIndex(geometry.index);
  bud.setAttribute('position',new THREE.Float32BufferAttribute(folded,3));
  bud.computeVertexNormals();
  geometry.morphAttributes.position = [bud.attributes.position];
  geometry.morphAttributes.normal = [bud.attributes.normal];
  return geometry;
}

function petalMaterial() {
  const material = new THREE.MeshPhysicalMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: .58,
    specularIntensity: .32, sheen: .34, sheenRoughness: .62, sheenColor: 0x867e86,
  });
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 bladeUV;\n' + shader.vertexShader.replace(
      '#include <uv_vertex>', '#include <uv_vertex>\nbladeUV = uv;');
    shader.fragmentShader = 'varying vec2 bladeUV;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', `#include <color_fragment>
      float t = bladeUV.y;
      float side = bladeUV.x * 2.0 - 1.0;
      float sweep = sin(3.4*t + side*2.3);
      float track = side*(14.0+3.0*sin(3.14*t)) + .61*sweep + .37*sin(side*8.0-t*6.0);
      float vein = .5+.5*cos(track*6.283);
      float filament = track*3.15+.65*sin(track*.87+t*4.0);
      float hair = .5+.5*cos(filament*6.283) * (1.-smoothstep(.12,.49,fwidth(filament)));
      diffuseColor.rgb *= .85 + .42*pow(vein,4.0) + .16*pow(hair,6.0);
      float margin = smoothstep(.88,.993,abs(side))*sin(3.14159*t);
      diffuseColor.rgb += vec3(.012,.007,.013) * margin;
      if (!gl_FrontFacing) diffuseColor.rgb = diffuseColor.rgb*vec3(1.11,1.03,1.13) + vec3(.005,.005,.008);
      // Pigmented papillae grow along the lower blade and taper out before the shoulder.
      vec2 cells = vec2(side*8.0+2.0*t, t*19.0);
      vec2 id = floor(cells);
      vec2 seed = fract(sin(vec2(dot(id,vec2(127.1,311.7)),dot(id,vec2(269.5,183.3))))*43758.5453);
      vec2 delta = fract(cells)-(.27+.46*seed);
      vec2 oval = delta*vec2(7.2,3.5);
      float bed = smoothstep(.04,.19,t)*(1.-smoothstep(.29,.65,t))*smoothstep(.09,.24,abs(side));
      float fleck = (1.-smoothstep(.53,1.,length(oval)))*bed*step(.37,seed.x);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.012,.003,.008),fleck*.87);
      diffuseColor.rgb += vec3(.039,.014,.019)*fleck*max(0.,-oval.x+.3*oval.y);
      // Microscopic ribs and papillae interrupt grazing highlights on the cuticle.
      float relief = .0012*pow(vein,3.) + .0036*fleck;
      `).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
      vec3 bx = cross(dy,normal), by = cross(normal,dx);
      float jacobian = dot(dx,bx);
      normal = normalize(normal - sign(jacobian)*(bx*dFdx(relief)+by*dFdy(relief))/max(abs(jacobian),1e-8));
      `);
  };
  return material;
}

// A seeded relief map gives the pollen sacs a granular surface at close range.
function pollenSurface() {
  const side = 32, bytes = new Uint8Array(side * side * 4);
  let state = 431;
  for (let i = 0; i < bytes.length; i += 4) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const grain = state / 4294967296;
    bytes[i] = 79 + 158 * grain;
    bytes[i + 1] = 48 + 143 * grain;
    bytes[i + 2] = 46 + 123 * grain;
    bytes[i + 3] = 255;
  }
  const map = new THREE.DataTexture(bytes, side, side);
  map.wrapS = THREE.RepeatWrapping;
  map.repeat.set(1,.85);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return new THREE.MeshStandardMaterial({map, bumpMap: map, bumpScale: .012, roughness: .87, vertexColors: true});
}

function curvedTube(points, radius, material, taper = 0) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const segments = 32, sides = 10;
  const geometry = new THREE.TubeGeometry(curve, segments, radius, sides, false);
  const pos = geometry.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const center = curve.getPointAt(i / segments);
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      v.fromBufferAttribute(pos, k).lerp(center, taper * i / segments);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

export function createFlower() {
  const flower = new THREE.Group();
  const velvet = petalMaterial();
  tepals.forEach((_, i) => {
    const blade = new THREE.Mesh(petalGeometry(i), velvet);
    blade.name = 'tepal';
    blade.castShadow = blade.receiveShadow = true;
    flower.add(blade);
  });

  const material = color => new THREE.MeshStandardMaterial({color, roughness: .74});
  const filament = material('#ebe0db'), pollen = pollenSurface();
  filament.vertexColors = true;
  const style = material('#784656'), stigma = material('#997077');
  // The filament meets the back of a bowed anther, midway along its pollen groove.
  const anther = new THREE.SphereGeometry(1, 36, 26);
  const vertex = new THREE.Vector3();
  const sac = anther.attributes.position;
  const pollenColors = [];
  const ochre = new THREE.Color('#e5c6aa'), russet = new THREE.Color('#794c49');
  const pollenTint = new THREE.Color();
  for (let i = 0; i < sac.count; i++) {
    vertex.fromBufferAttribute(sac,i);
    const {x,y,z} = vertex;
    const furrow = .66*Math.exp(-x*x*34);
    sac.setXYZ(i, .044*x*(1+.16*y) + .031*y*y, y*.151,
      .040*z*(1-furrow) - .032*y*y + .018*x*y);
    const dusting = .5 + .40*Math.sin(x*3.5+.6)*Math.cos(y*2.1);
    pollenTint.copy(russet).lerp(ochre,dusting);
    pollenColors.push(pollenTint.r,pollenTint.g,pollenTint.b);
  }
  anther.setAttribute('color', new THREE.Float32BufferAttribute(pollenColors,3));
  anther.computeVertexNormals();
  const angles = [19, 72, 143, 192, 248, 316];
  const filamentBase = new THREE.Color('#572637'), filamentTip = new THREE.Color('#9e8584');
  const filamentTint = new THREE.Color();
  const anthers = new THREE.InstancedMesh(anther,pollen,angles.length);
  anthers.castShadow = true;
  const head = new THREE.Object3D();
  const stalks = angles.map((degrees, i) => {
    const angle = degrees*pi/180;
    const x = Math.cos(angle), y = Math.sin(angle);
    const spread = [.67,.41,.51,.65,.47,.57][i];
    const z = [1.06,1.39,1.25,1.02,1.17,1.27][i];
    const tip = [x*spread-.08, y*spread+.07, z];
    const stalk = curvedTube([[x*.12,y*.12,-.12], [x*.15-.02,y*.15+.045,.38],
      [x*spread*.64-.08,y*spread*.64+.08,z*.82], tip], .024, filament, .53);
    const pigment = [];
    const wall = stalk.geometry.attributes.position;
    for (let j = 0; j < wall.count; j++) {
      filamentTint.copy(filamentBase).lerp(filamentTip,
        THREE.MathUtils.smoothstep(wall.getZ(j)/z,.21,1));
      pigment.push(filamentTint.r,filamentTint.g,filamentTint.b);
    }
    stalk.geometry.setAttribute('color',new THREE.Float32BufferAttribute(pigment,3));

    head.position.set(...tip);
    head.rotation.set(.33+.16*i, .20*Math.cos(i), angle+.20);
    head.scale.y = .91 + .12*Math.sin(i*2);
    head.updateMatrix();
    anthers.setMatrixAt(i,head.matrix);
    return stalk.geometry;
  });
  flower.add(anthers, new THREE.Mesh(mergeGeometries(stalks),filament));
  stalks.forEach(geometry => geometry.dispose());
  // The three-sided ovary and its narrowing style are one continuous surface.
  const styleMesh = curvedTube([[0,0,-.22],[-.015,.01,.14],[-.04,.04,.52],
    [-.12,.13,1.16],[-.05,.29,1.55]], .045, style, .52);
  const wall = styleMesh.geometry.attributes.position;
  for (let i = 0; i < wall.count; i++) {
    vertex.fromBufferAttribute(wall,i);
    const t = THREE.MathUtils.clamp((vertex.z+.18)/.55,0,1);
    const angle = Math.atan2(vertex.y-.01,vertex.x+.015);
    const rib = Math.sin(pi*t)**1.3 * (.073+.018*Math.cos(3*angle));
    wall.setXY(i,vertex.x+rib*Math.cos(angle),vertex.y+rib*Math.sin(angle));
  }
  styleMesh.geometry.computeVertexNormals();
  flower.add(styleMesh);
  const cap = new THREE.SphereGeometry(1, 36, 20);
  const stigmaVertices = cap.attributes.position;
  for (let i = 0; i < stigmaVertices.count; i++) {
    const {x,y,z} = vertex.fromBufferAttribute(stigmaVertices,i);
    const lobes = 1 + .34*Math.cos(3*Math.atan2(y,x))*(1-z*z);
    const radius = (.059+.014*z)*lobes;
    stigmaVertices.setXYZ(i,x*radius,y*radius,.043*z + .038*(lobes-1) - .018*Math.max(0,z)**7);
  }
  cap.computeVertexNormals();
  const tip = new THREE.Mesh(cap,stigma);
  tip.position.set(-.05,.29,1.55);
  flower.add(tip);
  // A short tapering pedicel disappears behind the tilted corolla.
  flower.add(curvedTube([[0,0,.01],[.04,-.28,-.36],[.20,-1.07,-.60],[.08,-1.69,-.85],[.035,-1.78,-.89]],
    .057, material('#332532'), .91));
  return flower;
}
