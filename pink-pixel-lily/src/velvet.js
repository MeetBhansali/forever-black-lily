import * as THREE from 'three';

// Broad bands are lit by the posed surface normal. Narrow ribs stay in blade coordinates.
export function petalMaterial(index) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { blade: { value: index }, erosion: { value: 0 } },
    vertexShader: `
      #include <common>
      #include <morphtarget_pars_vertex>
      varying vec2 leaf;
      varying vec3 facing;
      void main() {
        #include <morphinstance_vertex>
        #include <beginnormal_vertex>
        #include <morphnormal_vertex>
        #include <begin_vertex>
        #include <morphtarget_vertex>
        leaf = uv;
        facing = normalMatrix * objectNormal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.);
      }`,
    fragmentShader: `
      varying vec2 leaf;
      varying vec3 facing;
      uniform float blade, erosion;
      void main() {
        float u = leaf.x * 2. - 1., t = leaf.y;
        vec2 block = floor(leaf * vec2(10., 16.));
        float seed = fract(sin(dot(block + blade, vec2(41.32, 83.71))) * 4358.35);
        float cut = .49 * t + .30 * abs(u) + .14 * sin(.62 * block.y + blade) + .20 * seed;
        if (erosion > 0. && cut > 1.16 - erosion * .79) discard;
        vec3 n = normalize(facing);
        if (!gl_FrontFacing) n = -n;
        float sideLight = dot(n, normalize(vec3(-.62,.66,.41)));
        float shoulder = smoothstep(.06,.94,sideLight);
        float rim = pow(1.-abs(n.z), 2.8);
        float silk = smoothstep(.76,.99,dot(n,normalize(vec3(-.49,.37,.79))));
        float bounce = smoothstep(.58,.99,dot(n,normalize(vec3(.77,-.12,.62))));
        float grain = cos(u*(22.+7.*sin(t*3.14)) + 1.3*sin(4.*t+blade) + .8*sin(3.*u-5.*t));
        float keel = exp(-130.*u*u);
        float margin = smoothstep(.89,.995,abs(u))*sin(3.14159*t);
        vec3 wine = mix(vec3(.010,.003,.012),vec3(.085,.008,.026),.5+.5*sin(blade*2.7+t*3.));
        vec3 color = wine + vec3(.10,.041,.12)*shoulder*shoulder;
        color += vec3(.58,.41,.61)*silk*silk*(.24+.76*t);
        color += vec3(.095,.047,.145)*bounce;
        float lip = smoothstep(.66,.89,t) * (1.-smoothstep(.87,1.,t));
        color += vec3(.22,.16,.25)*lip*(.22+.78*shoulder)*(.5+.5*u);
        color *= .65 + .35*t + .10*grain*sin(3.14*t);
        // Transmitted light traces the rolled lip. A silver crest picks out the longitudinal fold.
        color += vec3(.52,.38,.62)*rim*(.28+.72*shoulder);
        color += vec3(.71,.50,.72)*margin*(.20+.80*shoulder);
        color += vec3(.16,.071,.115)*keel*(.20+.80*shoulder);
        color = mix(color, vec3(.042,.009,.015), (1.-smoothstep(.04,.37,t))*.71);
        gl_FragColor = vec4(color, 1.);
      }`,
  });
}
