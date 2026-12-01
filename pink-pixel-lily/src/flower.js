import * as THREE from 'three';
import { petalMaterial } from './velvet.js';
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
  // Upright blade, upper left, low left, forward lip, low right, upper right.
  blade(92,.47,[
    [.04,0,-.21,.04,0],[.26,.00,.28,.27,-.08],[.72,.08,.66,.47,-.20],
    [1.25,.06,1.00,.53,-.20],[1.88,-.02,1.32,.59,-.22],[2.23,-.10,1.33,.52,-.26],[2.44,-.13,.72,.004,-.98]]),
  blade(151,.43,[
    [.04,0,-.20,.04,0],[.22,-.04,.23,.30,.06],[.66,-.11,.52,.45,.14],
    [1.13,-.17,.70,.51,.15],[1.80,-.28,1.22,.65,.16],[2.22,-.36,1.35,.53,.23],[2.40,-.27,.85,.003,.93]]),
  blade(195,.66,[
    [.04,0,-.18,.04,0],[.29,.03,.21,.24,-.12],[.70,.14,.58,.42,-.23],
    [1.25,.26,.87,.55,-.38],[1.84,.27,1.05,.53,-.54],[2.36,.17,.89,.32,-.82],[2.57,.01,.39,.003,-1.13]]),
  blade(294,.68,[
    [.03,0,-.14,.04,0],[.21,-.17,.35,.33,.13],[.63,-.39,.75,.69,.36],
    [1.15,-.49,1.12,.99,.50],[1.65,-.18,1.19,.83,.61],[2.23,.12,.70,.58,1.02],[2.47,.19,-.06,.004,1.51]]),
  blade(350,.54,[
    [.04,0,-.17,.04,0],[.29,-.02,.19,.25,.00],[.65,-.06,.46,.44,.13],
    [1.16,-.10,.72,.57,.25],[1.78,-.16,.88,.60,.43],[2.27,-.21,.63,.35,.72],[2.52,-.32,.20,.003,1.14]]),
  blade(40,.49,[
    [.04,0,-.20,.04,0],[.24,-.04,.24,.26,-.03],[.61,-.13,.61,.51,.05],
    [1.11,-.15,.94,.62,.17],[1.66,-.15,1.24,.70,.22],[2.12,-.19,1.39,.48,.16],[2.41,-.29,1.00,.003,-.71]]),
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
  const keel = .071*Math.exp(-90*u*u) - .023*Math.exp(-70*(edge-.21)**2);
  const flute = .008*Math.cos(veinPhase(t,u,index)) * (1 - .8*t*t);
  const cup = (.27 + .48*(1-t))*u*u - .10*t*u**4 + .115*margin*edge**3;
  const pleat = .11*Math.sin(4.6*u + .7*Math.sin(4*t+index)) + .047*Math.cos(8*u-2*t);
  out.copy(spinePoint).addScaledVector(across,breadth).addScaledVector(surfaceNormal,arch*(keel+flute+cup+pleat));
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
  const positions = [], folded = [], uvs = [], body = [], tip = [];
  const budPoint = new THREE.Vector3(), p = new THREE.Vector3();
  const rows = 54, cols = 34;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    for (let j = 0; j <= cols; j++) {
      const u = 2*j/cols-1;
      tepalPoint(index, t, u, p);
      positions.push(p.x, p.y, p.z);
      foldedPoint(index,t,p,budPoint);
      folded.push(budPoint.x,budPoint.y,budPoint.z);
      uvs.push(j/cols, t);
      if (i < rows && j < cols) {
        // A stepped, asymmetric seam opens only when the distal section lifts.
        const seam = .66 + .08*Math.sin(Math.floor(j/5)*.85 + index);
        const indices = t > seam ? tip : body;
        const a = i*(cols+1)+j, b = a+cols+1;
        indices.push(a, b, a+1, b, b+1, a+1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex([...body, ...tip]);
  geometry.computeVertexNormals();
  // The lifted pose carries its own normals so the light follows the curl.
  const bud = new THREE.BufferGeometry();
  bud.setIndex(geometry.index);
  bud.setAttribute('position',new THREE.Float32BufferAttribute(folded,3));
  bud.computeVertexNormals();
  geometry.morphAttributes.position = [bud.attributes.position];
  geometry.morphAttributes.normal = [bud.attributes.normal];
  // Compute both normal fields before cutting. A rejoined seam has identical shading.
  const distal = new THREE.BufferGeometry();
  distal.attributes = { ...geometry.attributes };
  distal.morphAttributes = { ...geometry.morphAttributes };
  distal.setIndex(tip);
  geometry.setIndex(body);
  return [geometry, distal];
}

// A seeded relief map gives the pollen sacs a granular surface at close range.
function pollenSurface() {
  const side = 32, bytes = new Uint8Array(side * side * 4);
  let state = 431;
  for (let i = 0; i < bytes.length; i += 4) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const grain = state / 4294967296;
    bytes[i] = 149 + 103 * grain;
    bytes[i + 1] = 110 + 121 * grain;
    bytes[i + 2] = 94 + 115 * grain;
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
  return new THREE.MeshStandardMaterial({map, emissive: 0x422229, bumpMap: map, bumpScale: .012, roughness: .87, vertexColors: true});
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
  tepals.forEach((_, i) => {
    const velvet = petalMaterial(i);
    const [base, tip] = petalGeometry(i);
    const blade = new THREE.Mesh(base, velvet);
    blade.name = 'tepal';
    blade.add(new THREE.Mesh(tip, velvet));
    flower.add(blade);
  });

  const material = color => new THREE.MeshStandardMaterial({color, roughness: .74});
  const filament = material('#f2e6f2'), pollen = pollenSurface();
  filament.vertexColors = true;
  filament.emissive.set('#654355');
  const style = material('#be96a8'), stigma = material('#ddc4d0');
  style.emissive.set('#79576d');
  stigma.emissive.set('#715b69');
  // The filament meets the back of a bowed anther, midway along its pollen groove.
  const anther = new THREE.SphereGeometry(1, 36, 26);
  const vertex = new THREE.Vector3();
  const sac = anther.attributes.position;
  const pollenColors = [];
  const ochre = new THREE.Color('#e5c6aa'), russet = new THREE.Color('#a87166');
  const pollenTint = new THREE.Color();
  for (let i = 0; i < sac.count; i++) {
    vertex.fromBufferAttribute(sac,i);
    const {x,y,z} = vertex;
    const furrow = .66*Math.exp(-x*x*34);
    sac.setXYZ(i, .068*x*(1+.16*y) + .031*y*y, y*.164,
      .060*z*(1-furrow) - .032*y*y + .018*x*y);
    const dusting = .5 + .40*Math.sin(x*3.5+.6)*Math.cos(y*2.1);
    pollenTint.copy(russet).lerp(ochre,dusting);
    pollenColors.push(pollenTint.r,pollenTint.g,pollenTint.b);
  }
  anther.setAttribute('color', new THREE.Float32BufferAttribute(pollenColors,3));
  anther.computeVertexNormals();
  const angles = [19, 72, 143, 192, 248, 316];
  const filamentBase = new THREE.Color('#704050'), filamentTip = new THREE.Color('#f8e8f3');
  const filamentTint = new THREE.Color();
  const anthers = new THREE.InstancedMesh(anther,pollen,angles.length);
  anthers.castShadow = true;
  const head = new THREE.Object3D();
  const stalks = angles.map((degrees, i) => {
    const angle = degrees*pi/180;
    const x = Math.cos(angle), y = Math.sin(angle);
    const spread = [.74,.45,.54,.69,.50,.59][i];
    const z = [1.13,1.55,1.39,1.02,1.35,1.43][i];
    const tip = [x*spread-.08, y*spread+.07, z];
    const stalk = curvedTube([[x*.12,y*.12,-.12], [x*.15-.02,y*.15+.045,.38],
      [x*spread*.64-.08,y*spread*.64+.08,z*.82], tip], .040, filament, .39);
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
    [-.10,.15,1.42],[-.04,.24,2.08]], .065, style, .39);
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
    const radius = (.087+.017*z)*lobes;
    stigmaVertices.setXYZ(i,x*radius,y*radius,.043*z + .038*(lobes-1) - .018*Math.max(0,z)**7);
  }
  cap.computeVertexNormals();
  const tip = new THREE.Mesh(cap,stigma);
  tip.position.set(-.04,.24,2.08);
  flower.add(tip);
  // A short tapering pedicel disappears behind the tilted corolla.
  flower.add(curvedTube([[0,0,.01],[.015,-.25,-.35],[.06,-.71,-.66],[.13,-1.06,-.80],[.11,-1.23,-.93]],
    .126, material('#493046'), .78));
  return flower;
}
