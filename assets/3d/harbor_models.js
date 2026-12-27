// The harbor is built in board-cell units. Y is up, and the camera looks toward -Z.
import * as THREE from './vendor/three.module.min.js';

const TAU = Math.PI * 2;
const ivory = '#fff0c9';
const stone = '#d9be91';
const chalk = '#f6dfb0';
const shadow = '#76644e';
const ink = '#233849';
const timber = '#875136';
const brass = '#efb34e';
const azure = '#23599c';
const tile = '#be4828';
const moss = '#719c43';

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function group(parent, x = 0, y = 0, z = 0, yaw = 0) {
  const obj = new THREE.Group();
  obj.position.set(x, y, z);
  obj.rotation.y = yaw;
  parent.add(obj);
  return obj;
}

// Collect repeated masonry, roofs, vegetation and timber into a few instanced draws.
function workshop() {
  const shapes = new Map();
  const material = new THREE.MeshStandardMaterial({ roughness: .85, flatShading: true, vertexColors: true });
  const pieces = new Map();
  const matrix = new THREE.Matrix4();
  const local = new THREE.Object3D();
  const color = new THREE.Color();
  const instances = [];

  function shape(id, build) {
    if (!shapes.has(id)) {
      const geometry = build();
      const points = geometry.attributes.position;
      const occlusion = [];
      for (let i = 0; i < points.count; i++) {
        const t = THREE.MathUtils.clamp(.5 + points.getY(i), 0, 1);
        occlusion.push(.68 + t * .39, .72 + t * .34, .83 + t * .2);
      }
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(occlusion, 3));
      shapes.set(id, geometry);
    }
    return shapes.get(id);
  }
  const cube = shape('cube', () => new THREE.BoxGeometry());
  const rock = shape('rock', () => new THREE.DodecahedronGeometry(1));
  const sphere = shape('globe', () => new THREE.SphereGeometry(1, 14, 9));
  function stamp(parent, geometry, tint, x, y, z, w, h, d, pitch = 0, yaw = 0, roll = 0) {
    local.position.set(x, y, z);
    local.scale.set(w, h, d);
    local.rotation.set(pitch, yaw, roll, 'YXZ');
    local.updateMatrix();
    if (!pieces.has(geometry)) pieces.set(geometry, []);
    pieces.get(geometry).push({ parent, tint, transform: local.matrix.clone() });
  }
  function box(parent, tint, x, y, z, w, h, d, pitch = 0, yaw = 0, roll = 0) {
    stamp(parent, cube, tint, x, y, z, w, h, d, pitch, yaw, roll);
  }
  function round(parent, tint, x, y, z, r, height, taper = 1, sides = 12, pitch = 0, roll = 0) {
    const geometry = shape('ring' + sides + '-' + taper, () => new THREE.CylinderGeometry(taper, 1, 1, sides));
    stamp(parent, geometry, tint, x, y, z, r, height, r, pitch, 0, roll);
  }
  function stoneBlock(parent, tint, x, y, z, w, h, d, angle = 0) {
    stamp(parent, rock, tint, x, y, z, w, h, d, 0.21, angle, 0.12);
  }
  function globe(parent, tint, x, y, z, w, h = w, d = w) {
    stamp(parent, sphere, tint, x, y, z, w, h, d);
  }
  function beam(parent, tint, a, b, width, depth = width) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    const transform = new THREE.Matrix4().compose(
      a.clone().lerp(b, 0.5),
      rotation,
      new THREE.Vector3(width, dir.length(), depth)
    );
    if (!pieces.has(cube)) pieces.set(cube, []);
    pieces.get(cube).push({ parent, tint, transform });
  }
  function bake(root) {
    root.updateWorldMatrix(true, true);
    const inverse = root.matrixWorld.clone().invert();
    for (const [geometry, parts] of pieces) {
      const mesh = new THREE.InstancedMesh(geometry, material, parts.length);
      parts.forEach(({ parent, tint, transform }, i) => {
        matrix.multiplyMatrices(inverse, parent.matrixWorld).multiply(transform);
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, color.set(tint));
      });
      mesh.receiveShadow = mesh.castShadow = true;
      instances.push(mesh);
      root.add(mesh);
    }
    pieces.clear();
  }
  function dispose() {
    for (const item of instances) item.dispose();
    for (const geo of shapes.values()) geo.dispose();
    material.dispose();
  }
  return { box, round, stoneBlock, globe, beam, bake, dispose };
}

function coloredSurface(parent, faces, vertexColors, transparent = false) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(faces, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(vertexColors, 3));
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide,
    vertexColors: true,
    roughness: 0.98,
    flatShading: true,
    transparent,
    opacity: transparent ? 0.83 : 1,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function terrain(parent, rx, rz, random) {
  const faces = [],
    colors = [];
  const steps = 108;
  const verts = [];
  const vector = (x, y, z) => new THREE.Vector3(x, y, z);
  const center = vector(0, 0, 0);
  const strata = [
    [1, 0],
    [1.012, -0.16],
    [1.031, -0.35],
    [1.018, -0.69],
    [1.05, -0.94],
    [1.069, -1.07],
    [1.096, -1.13],
    [1.12, -1.22],
  ];
  const tones = [moss, '#6e9043', '#926a45', '#907864', '#7f7163', '#ead29b', '#fae4ad', '#c1f5dc'];
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * TAU;
    const coast = 1 + 0.046 * Math.sin(t * 5) + 0.018 * Math.cos(t * 13) + 0.034 * random();
    // An inlet at the shipyard leaves water between the quay and the bow.
    const inlet = Math.max(0, Math.cos(t - 0.81));
    const cut = 0.26 * Math.pow(inlet, 16);
    verts.push(
      strata.map(([radius, height], j) => {
        const r = (radius - cut) * coast;
        return vector(Math.cos(t) * rx * r, height + (j > 1 ? 0.08 * random() : 0), Math.sin(t) * rz * r);
      })
    );
  }
  function triangle(a, b, c, tone, strength) {
    const rgb = new THREE.Color(tone).multiplyScalar(strength).toArray();
    faces.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    colors.push(...rgb, ...rgb, ...rgb);
  }
  for (let i = 0; i < steps; i++) {
    const a = verts[i],
      b = verts[(i + 1) % steps];
    triangle(center, b[0], a[0], '#93bd54', 0.985 + random() * 0.03);
    for (let j = 1; j < strata.length; j++) {
      const shade = 0.87 + random() * 0.18;
      triangle(a[j - 1], b[j - 1], a[j], tones[j], shade);
      triangle(a[j], b[j - 1], b[j], tones[j], shade + 0.07);
    }
  }
  return { edge: verts.map(v => v[0]), mesh: coloredSurface(parent, faces, colors) };
}

function seaPlane(parent, shores = null) {
  const surface = new THREE.ShaderMaterial({
    uniforms: {
      clock: { value: 0 },
      shore: { value: new THREE.Vector2(shores?.width ?? 0, shores?.height ?? 0).multiplyScalar(.5) },
    },
    vertexShader: `
      varying vec2 ocean;
      void main() {
        ocean=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`,
    fragmentShader: `
      varying vec2 ocean;
      uniform float clock;
      uniform vec2 shore;
      float hash(vec2 p) {return fract(sin(dot(p,vec2(41.37,79.11)))*18311.718);}
      float noise(vec2 p) {
        vec2 a=floor(p), b=fract(p);
        b=b*b*(3.-2.*b);
        return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
      }
      void main() {
        vec2 p=ocean;
        float swell=noise(p*.39+vec2(clock*.06,0.));
        vec2 drift=p+vec2(swell*.14,noise(p*.92+clock*.08)*.35);
        float ripple=noise(drift*vec2(1.64,6.)+vec2(clock*.34,clock*.51)+swell);
        float crosswave=noise(drift*vec2(3.7,8.4)+vec2(-clock*.18,clock*.31));
        float chop=sin((drift.y+crosswave*.076)*41.+swell*7.+clock*.89);
        float depth;
        if (shore.x>0.) {
          vec2 edge=max(vec2(0.),abs(p)-shore);
          depth=length(edge)-.49;
          float inside=min(shore.x-abs(p.x),shore.y-abs(p.y));
          depth=mix(depth,1.25+.4*sin(p.x*.95+p.y),smoothstep(.05,.9,inside));
        } else {
          depth=(length(p*vec2(.76,1.0))-12.5)*.58;
        }
        float shallow=depth+swell*.53+ripple*.13;
        float deep=smoothstep(.51,6.3,shallow*1.17+swell*.58);
        vec3 color=mix(vec3(.016,.35,.418),vec3(.004,.076,.182),deep);
        color=mix(vec3(.109,.63,.61),color,smoothstep(.0,1.64,shallow));
        float sun=noise(p*vec2(.49,1.2)+vec2(-clock*.12,clock*.04));
        float wave=ripple*.5+crosswave*.5;
        float glint=smoothstep(.65,.8,wave)*smoothstep(.26,.73,sun)*(.1+.9*smoothstep(.44,1.,chop));
        float surf=sin(shallow*10.+clock*1.26+sun*.7);
        float crest=smoothstep(.7,.99,surf)*smoothstep(.22,.60,ripple)*(1.-smoothstep(.35,1.65,shallow));
        float foam=1.-smoothstep(.25,.55,abs(shallow));
        color*=.69+.34*swell+.16*sun+.21*wave+.027*chop;
        if (shore.x == 0.) crest *= smoothstep(-.42,.04,shallow);
        color=mix(color,vec3(.61,.93,.94),clamp(.46*crest+glint*.83+foam*.81,0.,.96));
        color=mix(color,vec3(.51,.76,.89),smoothstep(10.,42.,depth));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), surface);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -1.15;
  parent.add(sea);
  return sea;
}

function rampartTools(kit, pennants) {
  const { box, round, globe } = kit;
  function door(parent, x, y, z, wide, tall, tint = ink) {
    const r = wide / 2;
    round(parent, stone, x, y + tall - r, z, r + 0.066, 0.062, 1, 16, Math.PI / 2);
    box(parent, stone, x, y + (tall - r) / 2, z, wide + 0.125, tall - r, 0.062);
    round(parent, tint, x, y + tall - r, z + 0.038, r, 0.035, 1, 16, Math.PI / 2);
    box(parent, tint, x, y + (tall - r) / 2, z + 0.038, wide, tall - r + 0.004, 0.035);
    box(parent, chalk, x, y + 0.03, z + 0.096, wide + 0.19, 0.077, 0.16);
  }
  function flag(parent, x, y, z, height, tint = azure) {
    round(parent, timber, x, y + height * 0.5, z, 0.035, height, 1, 6);
    globe(parent, brass, x, y + height, z, 0.079);
    const mast = group(parent, x, y + height - 0.14, z);
    pennants.push({ mast, tint, width: height * 0.76, height: height * 0.39 });
  }
  function crown(parent, y, r, count, tone = ivory) {
    round(parent, stone, 0, y - 0.08, 0, r * 1.03, 0.13, 1, 16);
    round(parent, tone, 0, y + 0.04, 0, r * 1.09, 0.16, 1, 16);
    for (let i = 0; i < count; i++) {
      const a = (i * TAU) / count;
      box(
        parent,
        tone,
        Math.sin(a) * r * 0.97,
        y + 0.22,
        Math.cos(a) * r * 0.97,
        (r * 2.9) / count,
        0.31,
        0.18,
        0,
        a
      );
    }
  }
  function spire(parent, x, z, r, h, roof = true, tint = azure) {
    const base = group(parent, x, 0, z);
    round(base, stone, 0, 0.22, 0, r * 1.22, 0.44, 0.9, 12);
    round(base, chalk, 0, h / 2, 0, r, h, 0.96, 12);
    for (const y of [0.48, h * 0.55, h - 0.19]) round(base, stone, 0, y, 0, r * 1.05, 0.095, 1, 12);
    for (let i = 0; i < 8; i++) {
      const wall = group(base, 0, 0, 0, (i * TAU) / 8);
      door(wall, 0, h - 0.9, r * 0.94, r * 0.25, 0.52);
    }
    crown(base, h, r * 1.065, 10);
    if (roof) {
      round(base, tint, 0, h + 0.3, 0, r * 1.16, 0.27, 0.84, 12);
      round(base, tint, 0, h + 0.47 + r * 0.84, 0, r * 0.98, r * 1.78, 0.043, 12);
      round(base, '#4078a5', 0, h + 0.59, 0, r * 0.96, 0.065, 1, 12);
      for (let level = 1; level <= 3; level++) {
        const t = level * .218;
        round(base, level === 1 ? '#275590' : tint, 0, h + .44 + r * t * 1.78, 0, r * (1.055 - t), .066, .944, 12);
      }
      round(base, brass, 0, h + .45 + r * 1.59, 0, r * .167, .078, .77, 10);
      globe(base, brass, 0, h + 0.5 + r * 1.73, 0, 0.117);
    }
    return base;
  }
  return { door, flag, crown, spire };
}

function buildCitadel(base, kit, works) {
  const { box, round, globe } = kit;
  const { door, flag, spire } = works;
  box(base, shadow, 0, 0.12, 0, 8.12, 0.33, 4.13);
  box(base, stone, 0, 0.33, 0, 8.04, 0.25, 4.04);
  box(base, chalk, 0, 1.09, 0, 7.73, 1.63, 3.8);
  box(base, stone, 0, 1.72, 0, 7.86, 0.19, 3.96);
  for (let i = -9; i <= 9; i++) box(base, ivory, i * 0.4, 2.03, 1.86, 0.22, 0.38, 0.24);
  for (const s of [-1, 1]) {
    spire(base, s * 3.3, -1.4, 0.76, 2.85, true);
    spire(base, s * 3.45, 1.55, 0.78, 2.29, false);
    flag(base, s * 3.45, 2.56, 1.55, 1.27);
    spire(base, s * 1.26, 1.8, 0.61, 2.72, true);
    box(base, azure, s * 2.41, 1.16, 1.93, 0.54, 1.21, 0.09);
    box(base, brass, s * 2.41, 1.36, 2, 0.22, 0.22, 0.044, 0, 0, Math.PI / 4);
    for (const i of [-1, 0, 1]) door(base, s * 3.87, 0.51, i * 0.84, 0.24, 0.63);
  }
  const keep = group(base, 0, 0.92, -0.55);
  box(keep, ivory, 0, 1.56, 0, 4.08, 3.12, 2.05);
  box(keep, stone, 0, 2.91, 0, 4.26, 0.21, 2.21);
  box(keep, '#183d75', 0, 3.1, 0, 4.62, 0.18, 2.48);
  for (const side of [-1, 1]) {
    box(keep, azure, 0, 3.59, side * 0.61, 4.62, 0.19, 1.57, side * 0.72);
    for (let strip = 0; strip < 3; strip++) {
      box(keep, '#204f8b', 0, 3.26 + strip * .237, side * (1.123 - strip * .269), 4.64, .068, .137, side * .72);
    }
    spire(keep, side * 1.75, -0.18, 0.56, 3.33, true);
  }
  for (let i = -2; i <= 2; i++) door(keep, i * 0.57, 1.91, 1.04, 0.28, 0.81);
  spire(keep, 0, -0.36, 0.84, 4.06, true);
  flag(keep, 0, 5.92, -0.36, 1.06);
  box(base, ivory, 0, 1.49, 1.92, 1.98, 2.66, 0.78);
  box(base, stone, 0, 2.84, 1.96, 2.08, 0.23, 0.96);
  door(base, 0, 0.11, 2.34, 1.44, 1.98, '#3b3027');
  for (let i = -3; i <= 3; i++) box(base, timber, i * 0.18, 0.82, 2.408, 0.052, 1.42, 0.044);
  for (let i = 0; i < 3; i++) box(base, '#b88044', 0, 0.39 + i * 0.46, 2.43, 1.35, 0.063, 0.05);
  box(base, azure, 0, 2.53, 2.36, 0.82, 0.66, 0.07);
  round(base, brass, 0, 2.552, 2.434, .277, .07, 1, 8, Math.PI / 2);
  round(base, '#245285', 0, 2.552, 2.483, .217, .039, 1, 8, Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    box(base, ivory, 0, 2.552, 2.512, .052, i % 2 ? .269 : .406, .032, 0, 0, i * Math.PI / 4);
  }
  globe(base, brass, 0, 2.552, 2.538, .086, .086, .047);
  for (let i = 0; i < 4; i++) box(base, ivory, 0, 0.145 - i * 0.045, 2.55 + i * 0.19, 1.94 + i * 0.18, 0.2, 0.28);
  for (const s of [-1, 1]) {
    round(base, ink, s * 1.14, 0.37, 2.69, 0.18, 0.74, 0.8, 7);
    globe(base, '#ffab39', s * 1.14, 0.88, 2.69, 0.15, 0.26, 0.15);
  }
}

function buildColosseum(base, kit, works) {
  const { box, round } = kit;
  const { door, flag } = works;
  round(base, stone, 0, 0.16, 0, 3.3, 0.31, 1, 32);
  round(base, '#d59955', 0, 0.34, 0, 3.09, 0.08, 1, 32);
  round(base, '#efd09a', 0, 0.39, 0, 1.95, 0.025, 1, 32);
  const count = 26;
  for (let i = 0; i < count; i++) {
    const a = (i * TAU) / count;
    const gate = group(base, 0, 0, 0, a);
    const back = Math.cos(a) < 0.2;
    const h = back ? 2.03 : 1.18;
    for (let j = 0; j < 4; j++) {
      box(gate, j % 2 ? chalk : stone, 0, 0.45 + j * 0.15, 2.07 + j * 0.24, 0.57 + j * 0.05, 0.17, 0.28);
    }
    box(gate, chalk, 0, h / 2, 2.94, 0.73, h, 0.42);
    door(gate, 0, 0.15, 3.16, 0.43, 0.82, shadow);
    if (back) door(gate, 0, 1.16, 3.16, 0.38, 0.63, shadow);
    box(gate, ivory, 0, h + 0.02, 2.96, 0.77, 0.14, 0.58);
    if (back) {
      box(gate, i % 2 === 0 ? '#af332c' : '#de5834', 0, h + 0.21, 2.74, 0.76, 0.11, 0.94, -0.26);
      box(gate, brass, 0, h + 0.12, 2.31, 0.68, 0.062, 0.08);
      if (i % 3 === 0) flag(gate, 0, h + 0.19, 2.92, 1.19, '#bd3329');
    }
  }
  box(base, ivory, 0, 0.84, 3.07, 1.39, 1.66, 0.86);
  door(base, 0, 0.05, 3.51, 1, 1.31, '#522d26');
  box(base, tile, 0, 1.72, 3.15, 1.64, 0.21, 1.06);
  for (const s of [-1, 1]) {
    round(base, chalk, s * 0.78, 0.93, 3.47, 0.17, 1.82, 1, 8);
    flag(base, s * 0.78, 1.76, 3.47, 1, '#c42f27');
  }
}

function buildObservatory(base, kit, works) {
  const { round, box, globe } = kit;
  const { door, flag } = works;
  const bronze = '#bb7934';
  const copper = '#1c8584';
  round(base, stone, 0, 0.15, 0, 2.48, 0.31, 0.93, 20);
  round(base, chalk, 0, 1.12, 0, 1.99, 1.96, 0.85, 16);
  for (let i = 0; i < 12; i++) {
    const face = group(base, 0, 0, 0, (i * TAU) / 12);
    if (i) door(face, 0, 0.71, 1.8, 0.33, 0.94, '#263b54');
    else door(face, 0, 0.21, 1.96, 0.83, 1.49, '#2e4c4e');
    box(face, stone, 0.46, 1.21, 1.77, 0.16, 1.66, 0.32, 0.14);
  }
  round(base, brass, 0, 1.97, 0, 2.09, 0.19, 1, 24);
  round(base, ink, 0, 2.14, 0, 2.21, 0.22, 0.98, 24);
  round(base, brass, 0, 2.146, 0, 2.21, .063, 1, 24);
  round(base, chalk, 0, 2.28, 0, 2.15, 0.13, 1, 24);
  for (let i = 0; i < 24; i++) {
    const face = group(base, 0, 0, 0, (i * TAU) / 24);
    box(face, bronze, 0, 2.54, 2.04, 0.058, 0.51, 0.058);
    box(face, brass, 0, 2.78, 2.04, 0.571, 0.06, 0.065);
  }
  globe(base, copper, 0, 2.33, 0, 1.62, 1.54, 1.62);
  round(base, bronze, 0, 2.56, 0, 1.604, .101, 1, 24);
  for (let i = 0; i < 6; i++) {
    const rib = group(base, 0, 0, 0, (i * TAU) / 6);
    for (let j = 0; j < 6; j++) {
      const a = ((j + 0.5) * Math.PI) / 12;
      box(rib, brass, 0, 2.34 + Math.cos(a) * 1.56, Math.sin(a) * 1.64, 0.07, 0.07, 0.43, -a);
    }
  }
  round(base, bronze, 0, 3.91, 0, 0.28, 0.22, 0.75);
  const scope = group(base, 0, 4.1, 0, -0.35);
  scope.rotation.z = -1.09;
  round(scope, bronze, 0, 0.68, 0, 0.26, 2.71, 1.43, 16);
  round(scope, ink, 0, 0, 0, 0.31, 0.81, 1.08, 16);
  for (const y of [-0.64, 0.39, 1.08, 2]) round(scope, brass, 0, y, 0, 0.37 + y * 0.048, 0.14, 1, 16);
  round(scope, ink, 0, 2.09, 0, 0.36, 0.055, 1, 16);
  round(scope, '#58dded', 0, 2.127, 0, 0.29, 0.03, 1, 16);
  for (const s of [-1, 1]) {
    flag(base, s * 1.66, 0.19, 1.72, 1.53, copper);
    box(base, brass, s * 0.54, 0.49, 2.08, 0.14, 0.47, 0.37);
  }
  for (let i = 0; i < 3; i++) box(base, ivory, 0, 0.28 - i * 0.095, 2.2 + i * 0.21, 1.02 + i * 0.14, 0.15, 0.28);
}

function cottage(parent, kit, works, x, z, scale, yaw, roof) {
  const { box, round } = kit;
  const house = group(parent, x, 0, z, yaw);
  house.scale.setScalar(scale);
  box(house, stone, 0, 0.15, 0, 1.84, 0.29, 1.62);
  box(house, chalk, 0, 0.88, 0, 1.72, 1.26, 1.5);
  box(house, timber, 0, 1.48, 0, 1.95, 0.11, 1.71);
  for (const side of [-1, 1]) {
    box(house, roof, 0, 1.76, side * 0.47, 2.08, 0.17, 1.19, side * 0.63);
    for (const x of [-0.78, 0.78]) box(house, timber, x, 0.89, side * 0.74, 0.093, 1.26, 0.093);
    box(house, ink, 0.51, 0.94, side * 0.76, 0.32, 0.41, 0.06);
    box(house, brass, 0.51, 0.94, side * 0.81, 0.046, 0.42, 0.063);
    box(house, timber, side * 0.82, 1.32, 0, 0.065, 0.094, 1.46);
  }
  round(house, stone, 0.59, 2.08, -0.18, 0.16, 0.79, 1, 6);
  round(house, shadow, 0.59, 2.45, -0.18, 0.21, 0.14, 1, 6);
  works.door(house, -0.27, 0.05, 0.78, 0.54, 1.02, timber);
  box(house, roof, 0, 2.12, 0, 2.15, 0.16, 0.19);
}

function buildMill(base, kit, works) {
  const { round, box } = kit;
  round(base, stone, 0, 0.24, 0, 1.52, 0.45, 0.95);
  round(base, ivory, 0, 1.87, 0, 1.31, 3.14, 0.68, 14);
  round(base, timber, 0, 3.35, 0, 1.14, 0.18, 1, 16);
  round(base, '#d06732', 0, 3.96, 0, 1.18, 1.13, 0.07, 14);
  round(base, brass, 0, 4.55, 0, 0.13, 0.32, 0.2, 8);
  round(base, '#a14e32', 0, 3.67, 0, .957, .072, .91, 14);
  round(base, brass, 0, 3.31, 0, 1.16, .084, 1, 16);
  for (let i = 0; i < 13; i++) {
    const post = group(base,0,.77,0,i * TAU / 13);
    box(post, timber, 0, 1.08, 1.102, .058, 2.94, .069, -.138);
  }
  works.door(base, 0, 0.16, 1.31, 0.61, 1.12, timber);
  for (const s of [-1, 1]) works.door(base, s * 0.55, 1.56, 0.97, 0.26, 0.49);
  box(base, timber, 0, 2.99, 0.76, 0.22, 0.19, 1.39);
}

function sails(parent, kit) {
  const { round, box } = kit;
  for (let i = 0; i < 4; i++) {
    const arm = group(parent);
    arm.rotation.z = (i * Math.PI) / 2;
    box(arm, timber, 0, 1.21, 0, 0.097, 2.5, 0.11);
    box(arm, '#fff5d6', 0.25, 1.54, 0, 0.49, 1.7, 0.064);
    for (let j = 0; j < 5; j++) box(arm, '#c49461', 0.24, 0.77 + j * 0.39, 0.039, 0.54, 0.054, 0.044);
    box(arm, tile, 0.26, 2.29, 0.067, 0.48, 0.17, 0.039);
  }
  round(parent, brass, 0, 0, 0, 0.235, 0.48, 1, 10, Math.PI / 2);
}

function ship(base, kit, works) {
  const { box, round, beam } = kit;
  const vec = (x, y, z) => new THREE.Vector3(x, y, z);
  // Tapered clinker hull and a raised quarterdeck.
  for (let i = -8; i <= 8; i++) {
    const width = 1.11 * (1 - 0.78 * (i / 8) ** 4);
    const bow = Math.pow(i / 8, 4);
    const height = 0.74 + bow * 0.37 + (i < -5 ? 0.24 : 0);
    box(base, '#553723', i * 0.33, height * 0.42, 0, 0.352, height, width * 1.54);
    box(base, timber, i * 0.33, height - 0.18, 0, 0.354, 0.41, width * 1.86);
    box(base, '#e1ae68', i * 0.33, height + 0.03, 0, 0.35, 0.12, width * 1.76);
    for (const s of [-1, 1]) {
      box(base, '#274670', i * 0.33, height - 0.09, s * width * 0.912, 0.355, 0.21, 0.08);
      box(base, brass, i * 0.33, height + 0.05, s * width * 0.91, 0.365, 0.097, 0.095);
      if (i % 2 === 0) box(base, shadow, i * 0.33, height - 0.29, s * width * 0.94, 0.12, 0.12, 0.049);
    }
  }
  for (const [x, height] of [
    [-0.91, 4.91],
    [1.08, 3.83],
  ]) {
    round(base, timber, x, height / 2 + 0.36, 0, 0.082, height, 0.68, 8);
    works.flag(base, x, height + 0.35, 0, 0.71, '#235daa');
    for (const s of [-1, 1]) {
      beam(base, shadow, vec(x, height + 0.18, 0), vec(x + s * 1.1, 1.03, 0.8 * s), 0.024);
    }
    round(base, timber, x, height - 0.22, 0, 0.32, 0.22, 1.24, 10);
    const rig = group(base, x, 0, 0, -0.54);
    const w = x < 0 ? 2.32 : 1.69;
    const top = height - 0.32;
    const bottom = 1.46;
    for (const y of [top, (top + bottom) / 2, bottom]) box(rig, timber, 0, y, 0, w + 0.17, 0.071, 0.076);
    for (let k = 0; k < 2; k++) {
      const h = (top - bottom) / 2;
      for (let i = 0; i < 6; i++) {
        const t = (i + 0.5) / 6;
        const curve = Math.sin(Math.PI * t) * 0.24;
        const y = bottom + (k + t) * h;
        const tint = i === 0 ? '#28579a' : ivory;
        box(rig, tint, 0, y, curve, w * (1 - 0.095 * t), h / 6 + 0.054, 0.064, 0.47 * Math.cos(Math.PI * t));
      }
    }
    if (x < 0) {
      const cy = (top + bottom) / 2 + .772;
      round(rig, azure, 0, cy, .277, .468, .051, 1, 12, Math.PI / 2);
      for (let i = 0; i < 4; i++)
        box(rig, i % 2 ? ivory : brass, 0, cy, .314, .078, i % 2 ? .52 : .74, .026, 0, 0, i * .785);
      round(rig, brass, 0, cy, .338, .127, .046, 1, 8, Math.PI / 2);
    }
  }
  beam(base, timber, vec(2.1, 0.8, 0), vec(3.86, 1.92, 0), 0.103);
  beam(base, shadow, vec(1.08, 4.13, 0), vec(3.77, 1.87, 0), 0.027);
}

function tree(parent, kit, random, x, y, z, scale, kind) {
  const { round, stoneBlock } = kit;
  const wood = group(parent, x, y, z, random() * TAU);
  wood.scale.setScalar(scale);
  round(wood, '#80563c', 0, 0.5, 0, 0.15, 1.08, 0.69, 6);
  if (kind === 'pine') {
    for (let i = 0; i < 3; i++) {
      round(wood, ['#245e48', '#317a4e', '#589446'][i], 0, 1.06 + i * 0.48, 0, 0.91 - i * 0.14, 1.37, 0.02, 8);
    }
  } else {
    const canopy = kind === 'gold' ? ['#c0802a', '#dd9d23', '#f3b940'] : ['#488d36', '#609f3b', '#93b93b'];
    stoneBlock(wood, canopy[0], 0, 1.18, 0, 1.03, 0.81, 0.9);
    stoneBlock(wood, canopy[1], -0.29, 1.78, -0.03, 0.82, 0.77, 0.88);
    stoneBlock(wood, canopy[2], 0.39, 1.68, 0.19, 0.64, 0.65, 0.7, 2);
  }
}

function meadow(parent, kit, random, land, positions, rx, rz) {
  const { stoneBlock, round, box } = kit;
  for (let i = 0; i < land.edge.length; i++) {
    const point = land.edge[i];
    if (point.x > rx * 0.33 && point.z > rz * 0.25) continue;
    const r = 0.59 + random() * 0.67;
    const tint = ['#9b937e', '#8a8574', '#938e80', '#b8a68a'][i % 4];
    stoneBlock(parent, tint, point.x * 1.03, -0.62, point.z * 1.03, r, r * (0.84 + random() * 0.46), r * 1.06, i);
    if (i % 3 === 1) stoneBlock(parent, '#dee5bf', point.x * 1.13, -1.12, point.z * 1.127, 0.35, 0.25, 0.43, i);
    if (point.z < 0 || Math.abs(point.x) > rx * 0.81) {
      const s = 0.58 + random() * 0.69;
      tree(
        parent,
        kit,
        random,
        point.x * 0.945,
        0,
        point.z * 0.945,
        s,
        i % 7 === 0 ? 'gold' : i % 3 ? 'pine' : 'oak'
      );
    }
    if (point.z > rz * 0.83 && i % 2 === 0)
      tree(
        parent,
        kit,
        random,
        point.x * 0.97,
        0,
        point.z * 0.97,
        0.55 + random() * 0.4,
        i % 5 === 0 ? 'gold' : 'pine'
      );
  }

  for (let i = 0; i < 380; i++) {
    const a = random() * TAU;
    const r = Math.sqrt(random()) * 0.95;
    const x = Math.cos(a) * rx * r,
      z = Math.sin(a) * rz * r;
    if ((z > rz * 0.28 && x > rx * 0.32) || Math.abs(x) < 1.55) continue;
    if (positions.some(p => Math.hypot(x - p.x, z - p.z) < p.r + 0.25)) continue;
    if (i % 6 === 0) stoneBlock(parent, '#7ba940', x, 0.06, z, 0.39, 0.085, 0.27, a);
    else if (i % 3 === 0) {
      const hue = ['#c4452f', '#fbd872', '#fbeccc', '#8172c5'][i % 4];
      for (let n = 0; n < 4; n++)
        round(parent, hue, x + random() * 0.29, 0.097, z + random() * 0.29, 0.064, 0.12, 1, 5);
    } else {
      box(parent, '#648e37', x, 0.066, z, 0.047, 0.166, 0.043, 0, a, 0.38);
      box(parent, '#a8ca4c', x + 0.077, 0.071, z, 0.052, 0.132, 0.04, 0, a, -0.32);
    }
  }
}

function promenade(parent, kit, random, start, end, width) {
  const { box } = kit;
  const dx = end.x - start.x,
    dz = end.z - start.z;
  const distance = Math.hypot(dx, dz);
  const angle = Math.atan2(dx, dz);
  const path = group(parent, (end.x + start.x) / 2, 0, (end.z + start.z) / 2, angle);
  box(path, '#bf9b62', 0, 0.018, 0, width + 0.19, 0.042, distance + 0.22);
  const count = Math.ceil(distance / 0.48);
  const step = distance / count;
  for (let i = 0; i < count; i++) {
    for (const side of [-1, 1]) {
      const z = (i + 0.5) * step - distance / 2;
      const hue = ['#e5c78b', '#edcf97', '#dfbb81', '#f2d7a3'][Math.floor(random() * 4)];
      box(path, hue, side * width * 0.25, 0.036 + random() * 0.006, z, width * 0.497, 0.061, step * 0.987);
      if (i % 2 === 0) box(path, '#dec497', side * (width * 0.5 + 0.048), 0.07, z, 0.111, 0.091, step * 1.9);
    }
  }
}

function plaza(parent, kit, x, z, r) {
  const { round, box } = kit;
  const court = group(parent, x, 0, z);
  for (const [index, shade] of [shadow, stone, chalk, '#9d7543', ivory].entries()) {
    round(court, shade, 0, 0.055 + index * 0.014, 0, r * (1 - index * 0.062), 0.092, 1, 32);
  }
  for (let i = 0; i < 32; i++) {
    const point = group(court, 0, 0, 0, (i * TAU) / 32);
    box(point, i % 2 ? stone : ivory, 0, 0.121, r * 0.88, 0.168 * r, 0.074, 0.17 * r);
    if (i % 4 === 0) {
      box(point, '#926932', 0, 0.173, r * 0.46, 0.101 * r, 0.036, r * 0.45);
      box(point, brass, 0, 0.194, r * 0.61, 0.15 * r, 0.034, 0.15 * r, 0, 0.785);
    }
  }
  round(court, '#365965', 0, 0.19, 0, r * 0.25, 0.068, 1, 16);
  round(court, brass, 0, 0.23, 0, r * 0.15, 0.035, 1, 12);
}

function makeFlag({ mast, tint, width, height }) {
  const geo = new THREE.PlaneGeometry(width, height, 7, 2);
  geo.translate(width / 2, -height / 2, 0);
  const mat = new THREE.MeshStandardMaterial({ color: tint, side: THREE.DoubleSide, roughness: 0.85 });
  const flag = new THREE.Mesh(geo, mat);
  mast.add(flag);
  return {
    geometry: geo,
    material: mat,
    wave(t) {
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const u = (i % 8) / 7;
        const row = Math.floor(i / 8);
        const ripple = Math.sin(u * 6.8 - t * 4 + row * 0.25);
        pos.setXYZ(
          i,
          width * u * (1 - (0.15 * row) / 2),
          height * (-row / 2 + 0.105 * u * ripple),
          height * u * ripple * 0.34
        );
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
}

const liveries = {
  vanguard: [azure, '#173c84', '#d3dce0', '#b13e2f', '#d7492b'],
  strategist: ['#139184', '#115851', '#a9d5d4', '#f4dc92', '#e3b651'],
  warden: ['#9c3829', '#812f24', '#d7ad6c', '#2a4967', '#123456'],
  striker: ['#874fab', '#563272', '#cfc5df', '#b8afe4', '#efe6ff'],
};

function captain(parent, kit) {
  const { box, round, globe } = kit;
  const person = group(parent);
  const body = group(person);
  const limbs = [];
  round(body, azure, 0, 0.74, 0, 0.356, 0.68, 0.72, 9);
  round(body, brass, 0, 0.61, 0, 0.357, 0.102, 0.94, 9);
  globe(body, '#d09a67', 0, 1.33, 0.035, 0.329, 0.335, 0.32);
  globe(body, '#283a52', 0, 1.35, 0.127, 0.308, 0.218, 0.284);
  for (const side of [-1, 1]) {
    box(body, '#fff6bc', side * 0.126, 1.361, 0.398, 0.059, 0.112, 0.042);
    globe(body, brass, side * 0.32, 1.015, 0, 0.156, 0.147, 0.176);
  }
  globe(body, '#d3dce0', 0, 1.555, 0, 0.39, 0.32, 0.396);
  round(body, '#c39142', 0, 1.466, 0, 0.421, 0.086, 1, 14);
  box(body, '#f1c669', 0, 1.425, 0.39, 0.069, 0.226, 0.067);
  globe(body, '#b13e2f', 0, 1.933, -0.079, 0.111, 0.195, 0.27);
  globe(body, '#d7492b', 0, 1.88, -0.323, 0.118, 0.12, 0.217);
  box(body, '#173c84', 0, 0.794, -0.334, 0.78, 0.99, 0.11, 0.26);
  box(body, '#efba58', 0, 0.315, -0.46, 0.784, 0.075, 0.13, 0.26);
  box(body, brass, 0, 0.8, -0.416, 0.22, 0.226, 0.06, 0.26, 0, 0.78);
  kit.bake(body);
  for (const side of [-1, 1]) {
    const leg = group(person, side * 0.154, 0.54, 0);
    box(leg, '#2f3844', 0, -0.213, 0, 0.2, 0.414, 0.206);
    box(leg, '#5f3c26', 0, -0.427, 0.049, 0.233, 0.212, 0.334);
    kit.bake(leg);
    const arm = group(body, side * 0.35, 0.96, 0);
    box(arm, azure, 0, -0.145, 0, 0.17, 0.38, 0.21);
    globe(arm, '#e6c38a', 0, -0.36, 0.01, 0.105);
    if (side === -1) {
      box(arm, timber, 0, -0.35, 0.17, 0.08, 0.08, 0.49);
      box(arm, brass, 0, -0.34, 0.33, 0.348, 0.086, 0.068);
      box(arm, '#dceaf0', 0, -0.261, 0.665, 0.123, 0.068, 0.624, -0.24);
    }
    kit.bake(arm);
    limbs.push({ side, leg, arm });
  }
  const paint = [];
  const originals = liveries.vanguard.map(value => new THREE.Color(value));
  const color = new THREE.Color();
  person.traverse(mesh => {
    if (!mesh.isInstancedMesh) return;
    for (let index = 0; index < mesh.count; index++) {
      mesh.getColorAt(index, color);
      const slot = originals.findIndex(
        value => Math.abs(value.r - color.r) + Math.abs(value.g - color.g) + Math.abs(value.b - color.b) < 0.0001
      );
      if (slot >= 0) paint.push({ mesh, index, slot });
    }
  });
  function uniform(role) {
    const palette = liveries[role] || liveries.vanguard;
    for (const { mesh, index, slot } of paint) {
      mesh.setColorAt(index, color.set(palette[slot]));
      mesh.instanceColor.needsUpdate = true;
    }
  }
  return {
    person,
    uniform,
    pose(time, walking) {
      const stride = walking ? Math.sin(time * 15) : 0;
      for (const { side, leg, arm } of limbs) {
        leg.rotation.x = side * stride * 0.69;
        arm.rotation.x = -side * stride * 0.58;
      }
      body.position.y = walking ? 0.076 * Math.abs(stride) : Math.sin(time * 2.8) * 0.025;
      body.rotation.z = walking ? stride * 0.044 : 0;
    },
  };
}

function guard(parent, kit, x, y, z, hue, yaw, scale = 1) {
  const { box, round, globe } = kit;
  const knight = group(parent, x, y, z, yaw);
  knight.scale.setScalar(scale);
  round(knight, hue, 0, 0.45, 0, 0.23, 0.49, 0.77, 7);
  for (const side of [-1, 1]) {
    box(knight, ink, side * 0.105, 0.138, 0, 0.138, 0.275, 0.15);
    globe(knight, brass, side * 0.18, 0.6, 0, 0.09);
  }
  globe(knight, ink, 0, 0.781, 0, 0.2, 0.216, 0.207);
  globe(knight, '#d4dad9', 0, 0.94, 0, 0.241, 0.164, 0.25);
  round(knight, brass, 0, 0.9, 0, 0.249, 0.058, 1, 10);
  globe(knight, hue, 0, 1.096, -0.05, 0.072, 0.118, 0.124);
  box(knight, timber, 0.31, 0.678, 0, 0.042, 1.36, 0.042);
  globe(knight, '#f4e0b3', 0.31, 1.42, 0, 0.09, 0.18, 0.091);
  round(knight, hue, -0.166, 0.518, 0.162, 0.233, 0.114, 1, 9, Math.PI / 2);
  round(knight, brass, -0.166, 0.518, 0.231, 0.106, 0.052, 1, 9, Math.PI / 2);
}

function routeGuide(parent) {
  const geometry = new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2);
  const paint = new THREE.MeshBasicMaterial({ color: '#fff3ad', toneMapped: false });
  const marks = new THREE.InstancedMesh(geometry, paint, 70);
  marks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  marks.frustumCulled = false;
  marks.count = 0;
  const ring = new THREE.Mesh(new THREE.RingGeometry(.522, .574, 42).rotateX(-Math.PI / 2), paint);
  ring.visible = false;
  const dot = new THREE.Object3D();
  parent.add(marks, ring);
  return {
    draw(start, path, time) {
      marks.count = 0;
      const target = path.at(-1);
      ring.visible = Boolean(target);
      if (!target) return;
      ring.position.set(target.x, .286, target.z);
      ring.scale.setScalar(.91 + .09 * Math.sin(time * 5));
      let x = start.x, z = start.z;
      let remaining = .44;
      for (const point of path) {
        const dx = point.x - x, dz = point.z - z;
        const span = Math.hypot(dx, dz);
        while (remaining < span && marks.count < marks.instanceMatrix.count) {
          dot.position.set(x + dx * remaining / span, .257, z + dz * remaining / span);
          dot.scale.setScalar(.072 + .023 * Math.sin(marks.count * 1.16 - time * 9));
          dot.updateMatrix();
          marks.setMatrixAt(marks.count++, dot.matrix);
          remaining += .47;
        }
        remaining -= span;
        x = point.x;
        z = point.z;
      }
      marks.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      marks.dispose();
      geometry.dispose();
      ring.geometry.dispose();
      paint.dispose();
    },
  };
}

function groundTexture(mesh, rx, rz, plots) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 768;
  const ctx = canvas.getContext('2d');
  const random = seededRandom(431);
  ctx.fillStyle = '#f5fbf1';
  ctx.fillRect(0, 0, 768, 768);
  for (let i = 0; i < 3400; i++) {
    const x = random() * 768,
      y = random() * 768,
      s = 1 + random() * 11;
    ctx.fillStyle = i % 3 ? '#7a8e5321' : '#ffffed5a';
    ctx.beginPath();
    ctx.ellipse(x, y, s * 0.61, s * 0.47, random() * Math.PI, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 150; i++) {
    const x = random() * 768;
    const y = random() * 768;
    const shade = ctx.createRadialGradient(x, y, 0, x, y, 55);
    shade.addColorStop(0, i % 3 ? '#43703a20' : '#faec8376');
    shade.addColorStop(1, '#61994700');
    ctx.fillStyle = shade;
    ctx.fillRect(x - 55, y - 55, 110, 110);
  }
  for (const place of plots) {
    const x = 384 + (place.x * 384) / rx,
      y = 384 - (place.z * 384) / rz;
    const r = (place.r * 503) / rx;
    const shade = ctx.createRadialGradient(x, y, 0, x, y, r);
    shade.addColorStop(0, '#31413dba');
    shade.addColorStop(0.65, '#44433261');
    shade.addColorStop(1, '#68725700');
    ctx.fillStyle = shade;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const uv = [];
  const positions = mesh.geometry.attributes.position;
  for (let i = 0; i < positions.count; i++)
    uv.push(0.5 + positions.getX(i) / (rx * 2), 0.5 + positions.getZ(i) / (rz * 2));
  mesh.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  mesh.material.map = map;
  return map;
}

function port(parent, kit, x, z, width, length) {
  const { box, round } = kit;
  const pier = group(parent, x, 0, z);
  const count = Math.ceil(length / 0.4);
  for (let i = 0; i < count; i++) {
    const f = ((i + 0.5) / count) * length;
    box(pier, i % 2 ? '#bd8852' : '#c59257', 0, 0.046, f, width, 0.18, length / count - 0.02);
    if (i % 4 === 0 || i === count - 1) {
      for (const s of [-1, 1]) {
        const u = s * (width * 0.5 - 0.075);
        round(pier, '#694830', u, -0.46, f, 0.127, 1.77, 1, 8);
        round(pier, '#f4cd89', u, 0.419, f, 0.128, 0.076, 1, 8);
        round(pier, '#bd945f', u, 0.262, f, 0.141, 0.087, 1, 8);
      }
    }
  }
  for (const s of [-1, 1]) box(pier, '#725339', s * width * 0.34, -0.15, length / 2, 0.27, 0.29, length + 0.12);
}

function farIslands(parent, kit, random, rx, rz) {
  const { stoneBlock, round, box } = kit;
  for (let i = 0; i < 26; i++) {
    const a = ((i + random() * 0.36) / 26) * TAU;
    const radius = 1.42 + random() * 0.33;
    const x = Math.cos(a) * rx * radius,
      z = Math.sin(a) * rz * radius;
    const s = 0.24 + random() ** 1.6 * 1.69;
    const outcrop = group(parent, x, -1.15, z, random() * Math.PI);
    outcrop.scale.setScalar(s);
    stoneBlock(outcrop, '#989380', 0, -0.12, 0, 1.96, 1.02, 1.41, 0.19);
    stoneBlock(outcrop, '#c0ac87', 0.91, 0.13, 0.87, 0.92, 0.72, 0.84, 1.38);
    if (i % 3 !== 0) {
      stoneBlock(outcrop, '#8eb855', -0.12, 0.57, 0.04, 1.33, 0.52, 1.08);
      for (let k = 0; k < 3; k++)
        tree(outcrop, kit, random, random() * 1.37 - 0.58, 0.79, random() - 0.53, 0.54 + random() * 0.39, 'pine');
    } else {
      round(outcrop, chalk, 0, 1.45, 0, 0.32, 1.75, 0.73, 9);
      round(outcrop, '#bf472f', 0, 1.45, 0, 0.288, 0.33, 0.95, 9);
      round(outcrop, ink, 0, 2.31, 0, 0.36, 0.17, 1, 10);
      box(outcrop, '#ffdc76', 0, 2.56, 0, 0.39, 0.45, 0.4);
      round(outcrop, tile, 0, 2.94, 0, 0.44, 0.37, 0.08, 9);
    }
  }
}

function streetLamp(parent, kit, x, z) {
  kit.round(parent, shadow, x, 0.172, z, 0.19, 0.35, 0.84, 8);
  kit.round(parent, ink, x, 0.805, z, 0.061, 1.43, 0.8, 6);
  kit.round(parent, brass, x, 1.36, z, 0.19, 0.095, 1, 6);
  kit.round(parent, '#ffdd7b', x, 1.55, z, 0.13, 0.35, 1.14, 6);
  kit.round(parent, ink, x, 1.79, z, 0.232, 0.2, 0.16, 6);
}

// Alternate town plans keep all five destinations in reach in portrait and landscape.
export function createHarborModel(scene, portrait) {
  const kit = workshop();
  const random = seededRandom(1719);
  const solids = group(scene);
  const pennants = [];
  const works = rampartTools(kit, pennants);
  const { box, round, stoneBlock } = kit;
  const scale = portrait ? 0.76 : 1;
  const rx = portrait ? 9.6 : 16.8;
  const rz = portrait ? 16.7 : 12.27;
  const east = portrait ? 5.75 : 10.8;
  const arenaZ = portrait ? -2 : -2.15;
  const south = portrait ? 8.4 : 6.73;
  const castleZ = portrait ? -9.84 : -6;
  const central = { x: 0, z: portrait ? 2.1 : 1.93 };
  const sailZ = portrait ? 10.73 : 8.88;
  const sailX = portrait ? 6.33 : 11.7;
  const sea = seaPlane(scene);
  const land = terrain(solids, rx, rz, random);
  const landmarks = [];
  function plot(id, x, z, r, top, doorX, doorZ, yaw, build) {
    const base = group(solids, x, 0, z, yaw);
    base.scale.setScalar(scale);
    build(base, kit, works);
    landmarks.push({ id, x, z, r: r * scale, top: top * scale, door: { x: doorX, z: doorZ } });
    return base;
  }
  const castle = plot('battle', 0, castleZ, 4.1, 7.1, 0, castleZ + 3.1 * scale, 0, buildCitadel);
  for (const side of [-1, 1]) {
    guard(castle, kit, side * 1.82, 0, 2.99, azure, -side * 0.25);
    for (let i = 0; i < 4; i++) {
      const hedge = side * (2.44 + i * 0.45);
      stoneBlock(castle, '#497f38', hedge, 0.31, 2.89, 0.39, 0.43, 0.37, i);
      for (let j = 0; j < 4; j++)
        kit.globe(
          castle,
          j % 2 ? '#fff3ad' : '#d9553a',
          hedge + random() * 0.44 - 0.23,
          0.54 + random() * 0.17,
          2.96,
          0.06
        );
    }
  }
  const arenaX = -east + 0.36;
  const stadium = plot(
    'tournaments',
    arenaX,
    arenaZ,
    3.37,
    3.67,
    arenaX + 1.86 * scale,
    arenaZ + 3.55 * scale,
    0.47,
    buildColosseum
  );
  for (const side of [-1, 1]) {
    guard(stadium, kit, side * 0.79, 0.4, 0.2, side < 0 ? '#b02a25' : azure, -side * 1.19, 1.1);
    for (let i = 0; i < 5; i++) {
      const a = (i + 1) * 0.4 * side;
      guard(stadium, kit, Math.sin(a) * 2.34, 0.72, -Math.cos(a) * 2.34, i % 2 ? tile : azure, -a, 0.52);
    }
  }
  plot(
    'spectate',
    east,
    arenaZ - 0.62,
    2.6,
    5.57,
    east - 1.65 * scale,
    arenaZ + 1.88 * scale,
    -0.59,
    buildObservatory
  );
  const mill = plot('rooms', -east, south, 2, 4.99, -east + 2.46 * scale, south + 0.78 * scale, 0.34, buildMill);
  landmarks.push({
    id: 'deploy',
    x: sailX,
    z: sailZ,
    r: 3.44 * scale,
    top: 4.82 * scale,
    door: { x: sailX - 3.86 * scale, z: sailZ - 0.56 },
  });
  const pier = landmarks[4].door;
  const junctions = [
    { x: 0, z: portrait ? -4.8 : -0.27 },
    { x: portrait ? -2.91 : -5.04, z: central.z },
    { x: portrait ? 2.86 : 5.03, z: central.z },
  ];
  for (const node of junctions) promenade(solids, kit, random, central, node, 1.52 * scale);
  for (const [i, place] of landmarks.entries()) {
    const junction = junctions[i < 3 ? i : i - 2];
    promenade(solids, kit, random, junction, place.door, (i === 0 ? 2.05 : 1.34) * scale);
    place.junction = junction;
  }
  plaza(solids, kit, central.x, central.z, 2.49 * scale);
  for (const side of [-1, 1]) {
    streetLamp(solids, kit, side * 2.17 * scale, central.z - 0.91);
    streetLamp(solids, kit, side * (portrait ? 2.2 : 4.02), central.z + 0.97);
    const houseX = portrait ? 4.4 : 5.61;
    const houseZ = portrait ? -7.06 : -3.72;
    cottage(solids, kit, works, side * houseX, houseZ, scale * 0.96, -side * 0.3, side === 1 ? tile : '#536b96');
    cottage(
      solids,
      kit,
      works,
      side * (houseX + 0.96 * scale),
      houseZ - 2.11 * scale,
      scale,
      -side * 0.28,
      side === 1 ? azure : tile
    );
    cottage(
      solids,
      kit,
      works,
      side * (houseX + 2.3 * scale),
      houseZ - 1.01 * scale,
      scale * 0.74,
      -side * 0.37,
      '#b95533'
    );
    tree(solids, kit, random, side * (houseX - 0.41), 0, houseZ + 1.67 * scale, scale * 0.91, 'oak');
    for (let n = 0; n < 4; n++) {
      const x = houseX - 0.81 + (n % 2) * 1.79;
      tree(
        solids,
        kit,
        random,
        side * x,
        0,
        houseZ - 3.33 - Math.floor(n / 2) * 1.56,
        0.87 + random() * 0.58,
        'pine'
      );
    }
  }
  for (const [u, v] of [
    [0.12, 0.76],
    [-0.2, 0.71],
    [-0.31, 0.76],
    [-0.39, 0.52],
    [-0.48, 0.64],
    [-0.22, 0.51],
    [0.72, -0.52],
    [0.65, -0.66],
    [0.12, -0.73],
    [-0.28, -0.68],
  ]) {
    if (portrait && v > 0 && u < 0) continue;
    tree(solids, kit, random, u * rx, 0, v * rz, 0.88 * scale + random() * 0.43, v > 0.3 ? 'oak' : 'pine');
  }
  for (let i = 0; i < 3; i++) {
    cottage(
      solids,
      kit,
      works,
      (-0.3 - i * 0.15) * rx,
      rz * 0.75 - (i === 2 ? 1.03 : 0),
      scale * 0.83,
      -0.61,
      [tile, '#568585', '#74422b'][i]
    );
  }
  const market = group(solids, -east * 0.53, 0, south - 0.4, 0.24);
  market.scale.setScalar(scale);
  for (let j = 0; j < 2; j++) {
    const stall = group(market, 1.69 * j, 0, 0);
    box(stall, timber, 0, 0.37, 0, 1.51, 0.73, 0.65);
    for (const side of [-1, 1]) box(stall, timber, side * 0.63, 0.94, 0, 0.085, 1.48, 0.085);
    for (let i = 0; i < 7; i++) {
      const cloth = i % 2 === 0 ? ivory : j ? '#358b85' : '#b84136';
      box(stall, cloth, (i - 3) * 0.221, 1.58, 0, 0.226, 0.105, 1.34, 0.16);
      box(stall, cloth, (i - 3) * 0.221, 1.381, 0.636, 0.224, 0.244, 0.063);
      kit.globe(stall, j ? '#a4bd41' : '#ed7930', (i - 3) * 0.182, 0.828, 0.25, 0.115);
    }
  }
  port(solids, kit, pier.x, pier.z - 3.6 * scale, 1.97 * scale, 4.85 * scale);
  for (let i = 0; i < 5; i++) {
    const x = pier.x - 0.63 * scale;
    const z = pier.z - (1.62 - i * 0.48) * scale;
    if (i % 2 === 0) round(solids, timber, x, 0.43, z, 0.295, 0.64, 0.94, 8);
    else box(solids, '#cc8547', x, 0.391, z, 0.49, 0.51, 0.48);
    round(solids, brass, x, 0.542, z, 0.3, 0.06, 1, 8);
  }
  guard(market, kit, 0.88, 0, 1.08, '#147569', -0.28, 1.03);
  guard(solids, kit, pier.x + 0.52, 0.165, pier.z - 1.19, azure, -0.36, 0.84);
  const beds = [];
  const garden = seededRandom(7941);
  for (const side of [-1, 1]) {
    const x = side * (portrait ? 2.03 : 2.61);
    for (let i = 0; i < 5; i++) {
      const z = central.z - (2.39 + i * .473) * scale;
      const shrub = group(solids, x, 0, z);
      shrub.scale.setScalar(scale);
      stoneBlock(shrub, i % 2 ? '#447f44' : '#538f4f', 0, .263, 0, .472, .368, .433, i);
      for (let k = 0; k < 5; k++) {
        kit.globe(shrub, k % 2 === 0 ? '#fff7ce' : side === 1 ? '#e78147' : '#e298a7',
          garden() * .51 - .261, .562 + garden() * .124, garden() * .56 - .27, .076);
      }
      beds.push({ x, z, r: .61 * scale });
    }
    if (!portrait) {
      const bedX = side * 9.52;
      const bedZ = side === 1 ? 2.3 : 1.962;
      for (let j = 0; j < 4; j++) {
        const x = bedX + side * j * .485;
        stoneBlock(solids, j % 2 ? '#508d3b' : '#478240', x, .243, bedZ, .442, .358, .341, j);
        for (let k = 0; k < 5; k++)
          kit.globe(solids, k % 2 ? '#ffda86' : '#ffffff', x + garden() * .384 - .21,
            .527 + garden() * .079, bedZ + garden() * .322 - .176, .063);
      }
      streetLamp(solids, kit, bedX - side * .856, bedZ);
      beds.push({ x: bedX + side * .63, z: bedZ, r: 1.17 });
    }
  }
  const grass = groundTexture(land.mesh, rx, rz, [...landmarks, ...beds]);
  const cloudClock = { value: 0 };
  land.mesh.material.onBeforeCompile = shader => {
    shader.uniforms.cloudTime = cloudClock;
    shader.fragmentShader = 'uniform float cloudTime;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec2 air = vMapUv*vec2(12.,9.) + vec2(cloudTime*.11,cloudTime*.039);
      float clouds = sin(air.x+sin(air.y))*.45 + sin(1.63*air.y+air.x*.47)*.55;
      diffuseColor.rgb *= mix(vec3(1.04,1.025,1.),vec3(.78,.85,.94),smoothstep(.06,.79,clouds));
    `);
  };
  const keel = group(scene, sailX, -1.04, sailZ, 0.08);
  keel.scale.setScalar(scale);
  // Narrow shore, whitecaps, and tree clusters frame the paths.
  meadow(solids, kit, random, land, landmarks, rx, rz);
  farIslands(solids, kit, random, rx, rz);
  for (let i = 0; i < 200; i++) {
    const edge = land.edge[Math.floor(random() * land.edge.length)];
    const radius = 1.13 + random() * 0.21;
    const x = edge.x * radius;
    const z = edge.z * radius;
    if (i % 4)
      box(solids, '#b9eee8', x, -1.139, z, random() * 0.67 + 0.09, 0.018, 0.065, 0, (random() - 0.5) * 0.3);
    else stoneBlock(solids, '#9a9282', x, -1.21, z, 0.39, 0.42, 0.38, i);
  }
  // Bake fixed geometry separately from animated props.
  kit.bake(solids);
  ship(keel, kit, works);
  kit.bake(keel);
  const wheel = group(mill, 0, 2.97, 1.45);
  sails(wheel, kit);
  kit.bake(wheel);
  const flags = pennants.map(makeFlag);
  const player = captain(scene, kit);
  player.person.scale.setScalar(portrait ? 0.93 : 1.08);
  player.person.position.set(central.x, 0.234, central.z);
  const guide = routeGuide(scene);
  const target = group(scene);
  round(target, '#faf0ba', 0, 0.19, 0, 0.29, 0.05, 1, 14);
  round(target, azure, 0, 0.235, 0, 0.19, 0.05, 1, 14);
  kit.bake(target);
  target.visible = false;

  const seagulls = Array.from({ length: 4 }, () => {
    const gull = group(scene);
    for (const s of [-1, 1]) {
      box(gull, '#fffef0', s * 0.228, 0, 0, 0.48, 0.068, 0.162, 0, s * 0.11, s * 0.31);
      box(gull, ink, s * 0.506, 0.05, -0.03, 0.183, 0.044, 0.098, 0, s * 0.4, -s * 0.19);
    }
    kit.bake(gull);
    return gull;
  });
  return {
    central,
    landmarks,
    player: player.person,
    uniform: player.uniform,
    target,
    animate(time, walking, waypoints = []) {
      guide.draw(player.person.position, waypoints, time);
      cloudClock.value = time;
      player.pose(time, walking);
      sea.material.uniforms.clock.value = time;
      wheel.rotation.z = 0.48 + time * 0.41;
      keel.position.y = -1.04 + 0.046 * Math.sin(time * 1.19);
      keel.rotation.x = Math.sin(time * 0.95) * 0.028;
      keel.rotation.z = Math.sin(time * 0.76) * 0.016;
      for (let i = 0; i < flags.length; i++) flags[i].wave(time + i * 0.11);
      seagulls.forEach((gull, i) => {
        const a = time * 0.084 + 0.135 * i - 0.71;
        gull.position.set(
          rx * 1.07 * Math.sin(a),
          3.4 + 0.6 * Math.cos(i + time),
          -rz * 0.92 * Math.cos(a) + Math.sin(3 * i) * 1.72
        );
        gull.rotation.y = -a + Math.PI / 2;
        gull.rotation.z = 0.25 * Math.cos(time * 2 + i);
      });
    },
    dispose() {
      kit.dispose();
      guide.dispose();
      grass.dispose();
      for (const mesh of [land.mesh, sea, ...flags]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      scene.clear();
    },
  };
}

// Keep the scenery outside the playable footprint.
export function createBattleCoast(parent, shape, openWater = false) {
  const kit = workshop();
  const { box, round, stoneBlock } = kit;
  const random = seededRandom(735);
  const halfX = shape.width / 2, halfZ = shape.height / 2;
  const sea = seaPlane(parent, shape);
  sea.position.y = -.74;
  const shore = group(parent);
  const hue = ['#7a756c', '#a59880', '#788180', '#af9e7c'];
  if (!openWater) {
    box(shore, '#425045', 0, -.43, 0, shape.width + .38, .631, shape.height + .38);
    box(shore, '#806448', 0, -.55, 0, shape.width + .81, .37, shape.height + .81);
  }
  for (let side = 0; side < 4; side++) {
    const lateral = side % 2 === 1;
    const length = lateral ? shape.height : shape.width;
    const bank = group(shore, 0, 0, 0, side * Math.PI / 2);
    const edge = lateral ? halfX : halfZ;
    const count = Math.ceil(length * 1.84);
    box(bank, '#96713f', 0, -.145, edge + .137, length + .33, .19, .223);
    box(bank, '#e6c681', 0, -.047, edge + .121, length + .242, .04, .111);
    for (let i = 0; i <= count; i++) {
      const u = i / count;
      const x = (u - .5) * length;
      const bend = Math.sin((u * 6 + side) * Math.PI) * .121;
      const r = .39 + random() * .32;
      const z = edge + .528 + bend;
      stoneBlock(bank, hue[i % 4], x, -.56, z, .584, r * .94, r, random());
      stoneBlock(bank, '#b9ac8d', x - .1, -.706, z + r * .84, .29, .228, .28, random());
      if (i % 4 === 2) {
        stoneBlock(bank, '#677466', x, -.753, z + 1.27, .17, .131, .23, random());
      }
      if (i % 7 < 5 || bend > .04) {
        stoneBlock(bank, i % 2 ? '#80a948' : '#7b9945', x, -.282, z, .54, .263, r * .87, i);
        if (i % 3 === 1 || bend > .09) {
          tree(bank, kit, random, x, -.103, z + .158, .151 + random() * .161,
            i % 8 === 1 ? 'gold' : i % 4 ? 'pine' : 'oak');
        }
      }
    }
    for (let index = 0; index <= length; index++) {
      const long = index % 5 === 0;
      box(bank, long ? ivory : '#725635', index - length / 2, -.026, edge + .116, long ? .076 : .031, .019, .126);
    }
  }
  for (const side of [-1,1]) {
    const cape = group(shore, side * (halfX + .44), -.36, -side * (halfZ + .41));
    stoneBlock(cape, '#b8a477', 0, -.052, 0, .82, .54, .735);
    stoneBlock(cape, '#71943d', 0, .265, .015, .561, .279, .58);
    round(cape, '#67543d', 0, .51, 0, .336, .191, .91, 8);
    round(cape, ivory, 0, .94, 0, .241, .844, .666, 8);
    round(cape, tile, 0, .999, 0, .217, .2, .94, 8);
    round(cape, ink, 0, 1.35, 0, .255, .095, 1, 8);
    round(cape, '#ffdc74', 0, 1.502, 0, .15, .215, 1, 8);
    round(cape, tile, 0, 1.725, 0, .249, .231, .067, 8);
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const island = group(shore, sign * (halfX + 2.3 + random() * 2.24), -.816, sign * halfZ * [-.8, -.38, .83][i], random());
      const size = [.68,.36,.51][i];
      stoneBlock(island, '#58686a', 0, .018, 0, size, .492, size * 1.1);
      stoneBlock(island, '#978974', -.22, .19, .14, size * .71, .38, .37);
      if (i === 0) {
        stoneBlock(island, '#869d44', -.137,.403,0,.43,.24,.46);
        tree(island, kit, random, -.131,.49,.06,.315,'pine');
        tree(island, kit, random, .083,.37,.19,.206,'pine');
      }
      for (let j = 0; j < 4; j++) {
        const angle = j * 1.8 + random();
        const r = size + .11 + random() * .38;
        stoneBlock(island, hue[j], Math.sin(angle) * r, -.034, Math.cos(angle) * r, .116, .183, .147, j);
      }
    }
  }
  kit.bake(shore);
  const pennants = [];
  const works = rampartTools(kit, pennants);
  const boats = [];
  for (const side of [-1,1]) {
    const boat = group(parent, side * (halfX + 3.18), sea.position.y, side * halfZ * .34, side * -.98);
    boat.scale.setScalar(.32);
    ship(boat, kit, works);
    kit.bake(boat);
    boats.push(boat);
  }
  const flags = pennants.map(makeFlag);
  return {
    animate(time) {
      sea.material.uniforms.clock.value = time;
      boats.forEach((boat,i)=>{
        boat.position.y = sea.position.y + .033 * Math.sin(time * 1.35 + i);
        boat.rotation.z = .036 * Math.cos(time + 2 * i);
        boat.rotation.x = .051 * Math.cos(time * .81 + i);
      });
      for (const flag of flags) flag.wave(time);
    },
    dispose() {
      kit.dispose();
      for (const mesh of [sea, ...flags]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
