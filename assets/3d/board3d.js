import * as THREE from './vendor/three.module.min.js';
import { createBattleCoast } from './harbor_models.js';
import { COLORS, GROUND, boardShape, frameMoves, neighborsOf, terrainOf, keyGarrisons, labelModes, cellProbe } from './board.js';
import { createCameraDirector, eliminatedPlayers, frameDefeats, frameMarches, isVisible, validCell } from './director3d.js';

const MODES = { auto: '自动导播', global: '全局', focus: '特写', free: '自由' };
const MODES_EN = { auto: 'Auto Director', global: 'Global', focus: 'Focus', free: 'Free' };
const TERRAIN = { p: '#95a998', o: '#526678', c: '#ad9980', h: '#958778' };
const INK = '#233347';
const GOLD = '#ffcc66';
const IVORY = '#fff3d2';
const clamp = THREE.MathUtils.clamp;
const factions = Object.fromEntries(Object.entries(COLORS).map(([player, color]) => [player, new THREE.Color(color)]));

function randomStream(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function surface(name) {
  const random = randomStream(734);
  const canvas = document.createElement('canvas');
  const size = name === 'sky' ? 1024 : 256;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const center = size / 2;
  const radial = (top, radius) => ctx.createRadialGradient(center, top, 0, center, top, radius);
  function fill(gradient, stops) {
    for (const [offset, color] of stops) gradient.addColorStop(offset, color);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }
  function stroke(points, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const [left, top] of points) ctx.lineTo(left, top);
    ctx.stroke();
  }
  if (name === 'daylight') {
    fill(ctx.createLinearGradient(0, 0, 0, size), [[0, '#eeeede'], [.45, '#fbf7ee'], [1, '#e7e0ce']]);
    fill(radial(center * .88, size * .75), [[0, '#ffffff00'], [.58, '#f4ead804'], [1, '#ab885a29']]);
  } else if (name === 'shadow') {
    ctx.filter = 'blur(9px)';
    ctx.fillStyle = '#4c3c22a1';
    ctx.fillRect(22, 22, size - 44, size - 44);
  } else if (name === 'sky') {
    fill(radial(size * .46, size * .72), [[0, '#335272'], [.46, '#14283e'], [.8, '#080f1c'], [1, '#030712']]);
    for (let index = 0; index < 1200; index++) {
      ctx.fillStyle = `rgba(175,215,255,${random() ** 4 * .62})`;
      ctx.fillRect(random() * size, random() * size, 1, 1.5);
    }
  } else if (name === 'halo') {
    fill(radial(center, center), [[0, '#fff'], [.17, '#ffffff98'], [.55, '#ffffff24'], [1, '#ffffff00']]);
  } else if (name === 'standard') {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#000';
    ctx.beginPath();
    for (const [left, top] of [[63, 75], [101, 116], [127, 53], [154, 116], [194, 75], [176, 175], [80, 175]]) ctx.lineTo(left, top);
    ctx.fill();
    ctx.fillRect(82, 186, 92, 12);
    ctx.fillRect(0, 0, size, 10);
    ctx.fillRect(0, size - 10, size, 10);
  } else if (name === 'beam') {
    fill(ctx.createLinearGradient(0, 0, 0, size), [[0, '#ffffff00'], [.72, '#ffffff42'], [1, '#ffffffc0']]);
  } else if (name === 'ribbon') {
    fill(ctx.createLinearGradient(0, 0, size, 0), [[0, '#ffffff00'], [.32, '#ffffff99'], [.5, '#ffffff'], [.68, '#ffffff99'], [1, '#ffffff00']]);
    ctx.globalCompositeOperation = 'destination-in';
    fill(ctx.createLinearGradient(0, 0, 0, size), [[0, '#ffffff00'], [.74, '#fff'], [1, '#ffffffe0']]);
  } else if (name === 'hazard') {
    ctx.fillStyle = '#cb0922aa';
    ctx.fillRect(0, 0, size, size);
    for (let offset = -size; offset < size; offset += 64) stroke([[offset, size], [offset + size, 0]], '#ff5945ed', 24);
    ctx.strokeStyle = '#a31327';
    ctx.lineWidth = 12;
    ctx.strokeRect(0, 0, size, size);
  } else {
    const pixels = ctx.createImageData(size, size);
    for (let top = 0; top < size; top++) {
      const grain = name === 'brass' ? random() * 68 - 40 : 0;
      for (let left = 0; left < size; left++) {
        const offset = (top * size + left) * 4;
        const noise = random() * (name === 'grass' ? 65 : 35);
        const value = 242 - noise + grain + 7 * Math.sin(top * .14) * Math.cos(left * .12);
        pixels.data[offset] = pixels.data[offset + 1] = pixels.data[offset + 2] = value;
        pixels.data[offset + 3] = 255;
      }
    }
    ctx.putImageData(pixels, 0, 0);
    if (name === 'masonry') {
      for (let row = 0; row < 8; row++) {
        for (let col = -1; col < 4; col++) {
          const left = col * 64 + row % 2 * 32;
          ctx.strokeStyle = '#313131';
          ctx.lineWidth = 3;
          ctx.strokeRect(left, row * 32, 64, 32);
          ctx.fillStyle = `rgba(0,0,0,${random() * .24})`;
          ctx.fillRect(left + 2, row * 32 + 2, 60, 28);
          ctx.fillStyle = '#ffffffbf';
          ctx.fillRect(left + 2, row * 32 + 2, 60, 2);
        }
      }
    } else if (name === 'runes') {
      ctx.translate(center, center);
      ctx.fillStyle = '#303030';
      ctx.fillRect(-center, -center, size, size);
      for (let index = 0; index < 16; index++) {
        ctx.rotate(Math.PI / 8);
        stroke([[-10, 86], [-10, 108], [0, 98], [10, index % 2 ? 108 : 83]], '#ffffff', 4);
        stroke([[-15, 73], [15, 73]], '#ffffff', 3);
        stroke([[-22, 116], [22, 116]], '#ffffff', 3);
      }
    } else if (name === 'rock') {
      for (let index = 0; index < 20; index++) {
        let left = random() * size;
        const top = random() * size;
        const path = Array.from({ length: 9 }, (_, step) => [left += random() * 40 - 16, top + step * 11]);
        stroke(path, '#33333380', random() * 3);
      }
    } else if (name === 'water') {
      for (let index = 0; index < 150; index++) {
        ctx.beginPath();
        ctx.ellipse(random() * size, random() * size, 5 + random() * 30, 4, .13, 0, Math.PI * 1.6);
        ctx.strokeStyle = index % 2 ? '#ffffffbe' : '#22222299';
        ctx.stroke();
      }
    } else if (name === 'grass') {
      for (let index = 0; index < 2200; index++) {
        const left = random() * size;
        const top = random() * size;
        stroke([[left, top], [left + 2, top - random() * 6]], index % 2 ? '#4747475e' : '#ffffff8c', 1);
      }
    }
  }
  return canvas;
}

function tileGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-.39, -.45);
  for (const [left, top] of [[.39, -.45], [.45, -.39], [.45, .39], [.39, .45],
    [-.39, .45], [-.45, .39], [-.45, -.39], [-.39, -.45]]) shape.lineTo(left, top);
  return new THREE.ExtrudeGeometry(shape, {
    depth: .22, bevelSize: .026, bevelSegments: 1, bevelThickness: .045,
  }).rotateX(-Math.PI / 2).translate(0, -.265, 0);
}

function cragGeometry() {
  const crag = new THREE.CylinderGeometry(.09, .5, 1, 6, 2).toNonIndexed();
  const vertices = crag.attributes.position;
  for (let index = 0; index < vertices.count; index++) {
    const left = vertices.getX(index);
    const front = vertices.getZ(index);
    const up = vertices.getY(index);
    const shift = Math.sin(51 * left + 19 * front);
    const radius = up === 0 ? 1.36 + .17 * shift : 1 + .16 * shift;
    vertices.setXYZ(index, left * radius + up * .14, up + .09 * shift, front * radius + up * .11);
  }
  crag.computeVertexNormals();
  return crag;
}

function squadSize(units) {
  return units < 3 ? 1 : units < 10 ? 2 : units < 24 ? 4 : 5;
}

function miniatureGeometry(capacity, distant = false) {
  const indices = [];
  const positions = [];
  const normals = [];
  const colors = [];
  const joints = [];
  const shape = new THREE.Object3D();
  const vertex = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  const box = new THREE.BoxGeometry();
  const drum = new THREE.CylinderGeometry(.5, .5, 1, 8);
  const cone = new THREE.ConeGeometry(.5, 1, 5);
  const body = new THREE.CylinderGeometry(.38, .5, 1, 6);
  const iron = '#192439';
  const steel = '#b5cbd9';
  const brass = '#ffbc51';
  function add(geometry, finish, left, up, front, wide, tall, deep, tilt = 0, joint = 0) {
    shape.position.set(left, up, front);
    shape.scale.set(wide, tall, deep);
    shape.rotation.x = tilt;
    shape.updateMatrix();
    normalMatrix.getNormalMatrix(shape.matrix);
    const color = new THREE.Color(finish ?? '#ffffff');
    const start = positions.length / 3;
    for (const index of geometry.index.array) indices.push(start + index);
    for (let index = 0; index < geometry.attributes.position.count; index++) {
      vertex.fromBufferAttribute(geometry.attributes.position, index).applyMatrix4(shape.matrix);
      positions.push(vertex.x, vertex.y, vertex.z);
      vertex.fromBufferAttribute(geometry.attributes.normal, index).applyNormalMatrix(normalMatrix);
      normals.push(vertex.x, vertex.y, vertex.z);
      colors.push(color.r, color.g, color.b, finish ? 0 : 1);
      joints.push(joint);
    }
  }
  if (distant) {
    add(box, iron, 0, .054, 0, .116, .108, .084);
    add(box, null, 0, .15, 0, .168, .175, .143);
    add(box, steel, 0, .275, 0, .153, .095, .153);
    add(box, brass, -.069, .159, .073, .14, .15, .04, 0, 2);
  } else {
    for (const side of [-1, 1]) add(box, iron, side * .035, .049, side * .02, .048, .098, .066, side * .18, side);
    add(body, null, 0, .14, 0, .169, .143, .14);
    add(box, null, 0, .137, -.08, .14, .165, .026, .39);
    add(box, brass, 0, .137, .004, .142, .02, .12);
    add(drum, iron, 0, .245, 0, .12, .078, .12);
    add(drum, brass, 0, .254, 0, .157, .016, .157);
    add(drum, steel, 0, .284, 0, .151, .049, .151);
    add(cone, steel, 0, .32, 0, .15, .038, .15);
    for (const side of [-1, 1]) {
      add(drum, brass, side * .077, .195, 0, .067, .039, .071);
      add(box, '#334861', side * .043, .242, .051, .026, .056, .031);
    }
    add(box, null, 0, .339, -.039, .038, .05, .085, .34);
    add(box, brass, 0, .246, .065, .019, .061, .019);
    add(drum, brass, -.069, .159, .069, .17, .033, .17, 1.47, 2);
    add(drum, null, -.069, .159, .086, .143, .012, .143, 1.47, 2);
    add(drum, brass, -.069, .159, .096, .055, .02, .055, 1.47, 2);
    add(box, steel, -.069, .159, .109, .017, .076, .012, 0, 2);
    add(box, brass, .094, .175, .031, .043, .048, .047, 0, 3);
  }
  add(box, null, 0, .337, -.014, .034, .043, .136, -.16);
  add(box, iron, .096, .199, .049, .017, .44, .017, .28, 3);
  add(cone, steel, .096, .44, .119, .067, .124, .067, .28, 3);
  for (const piece of [box, drum, body, cone]) piece.dispose();
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('finish', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setAttribute('joint', new THREE.Float32BufferAttribute(joints, 1));
  geometry.setAttribute('motion', new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage));
  return geometry;
}

function miniatureMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    vertexShader: `
      attribute vec4 finish;
      attribute float joint;
      attribute vec4 motion;
      varying vec4 paint;
      void main() {
        vec3 point = position;
        vec3 facing = normal;
        float stride = motion.y;
        float lunge = motion.z;
        float elite = motion.w;
        if (joint == 2.) point.xy += (point.xy - vec2(-.069, .159)) * elite * .32;
        if (joint == 0. && point.y > .31) point.y += elite * (point.y - .31) * 1.2;
        if (abs(joint) == 1.) {
          point.z += stride * joint * .054;
          point.y += max(0., -stride * joint) * .027;
        } else if (joint == 2.) {
          point.y += .022 * stride + .026 * lunge;
          point.z += .019 * stride + .052 * lunge;
        } else if (joint == 3.) {
          float angle = lunge * 1.03 - .08 * stride;
          mat2 swing = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
          vec2 grip = vec2(.175, .031);
          point.yz = grip + swing * (point.yz - grip) + vec2(.042, .18) * lunge;
          facing.yz = swing * facing.yz;
        }
        vec3 direction = normalize(mat3(instanceMatrix) * facing);
        float key = max(0., dot(direction, normalize(vec3(-.65, 1., .42))));
        float rim = max(0., dot(direction, normalize(vec3(.4, .55, -.9))));
        vec3 pigment = mix(finish.rgb, instanceColor * 1.27, finish.a);
        if (elite > 0. && finish.a == 0. && finish.b > .6) pigment = vec3(1., .64, .12);
        float foot = smoothstep(.0,.17,position.y);
        vec3 shade = (.31+.74*key+.39*rim) * mix(vec3(.46,.49,.59),vec3(1.),foot);
        paint = vec4(pigment * shade, motion.x);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(point, 1.);
      }`,
    fragmentShader: `
      varying vec4 paint;
      void main() {
        gl_FragColor = paint;
        #include <colorspace_fragment>
      }`,
  });
}

function createCombatText(root, daylight) {
  const textures = new Map();
  const labels = Array.from({ length: 14 }, () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
    sprite.visible = false;
    root.add(sprite);
    return sprite;
  });
  function texture(text, color, delta) {
    const id = `${text}/${color}`;
    let map = textures.get(id);
    if (map) {
      textures.delete(id);
      textures.set(id, map);
      return map;
    }
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const font = `800 ${delta ? 90 : 62}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.font = font;
    canvas.width = Math.ceil(ctx.measureText(text).width) + (delta ? 44 : 92);
    canvas.height = 128;
    const width = canvas.width;
    if (!delta) {
      ctx.beginPath();
      for (const [left, top] of [[6,64], [35,10], [width-35,10], [width-6,64], [width-35,118], [35,118]]) ctx.lineTo(left, top);
      ctx.closePath();
      ctx.fillStyle = daylight ? '#12362ffb' : '#0b1425fa';
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = GOLD;
      ctx.stroke();
    }
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    if (delta) {
      ctx.lineWidth = 20;
      ctx.strokeStyle = daylight ? '#fffdf8' : '#101926';
      ctx.strokeText(text, width / 2, 70);
      ctx.lineWidth = 7;
      ctx.strokeStyle = color;
      ctx.strokeText(text, width / 2, 70);
    }
    ctx.fillStyle = delta ? (daylight ? color : '#fff7d7') : '#ffdf8a';
    ctx.fillText(text, width / 2, 70);
    map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    textures.set(id, map);
    if (textures.size > 64) {
      for (const [key, entry] of textures) {
        if (labels.some(label => label.userData.tile && label.material.map === entry)) continue;
        textures.delete(key);
        entry.dispose();
        break;
      }
    }
    return map;
  }
  function hide(label) {
    label.visible = false;
    label.userData.tile = null;
  }
  return {
    emit(tile, text, color, kind, delay) {
      const priority = { delta: 0, loss: 1, capture: 2, defeated: 3 }[kind];
      const existing = labels.find(label => label.userData.tile === tile && label.userData.kind === kind);
      const label = existing ?? labels.find(label => !label.userData.tile) ?? labels.reduce((oldest, candidate) => {
        const left = candidate.userData;
        const right = oldest.userData;
        return left.priority < right.priority || left.priority === right.priority && left.age > right.age ? candidate : oldest;
      });
      if (label.userData.tile && label.userData.priority > priority) return;
      label.userData = { tile, kind, priority, age: -delay, duration: kind === 'defeated' ? 1.88 : kind === 'delta' ? .72 : 1.06 };
      label.renderOrder = 12 + priority;
      label.material.map = texture(text, color, priority < 2);
    },
    animate(elapsed, view, enabled, important) {
      const { yaw, pitch, zoom } = view;
      for (const label of labels) {
        const state = label.userData;
        const { tile, duration, kind } = state;
        if (!tile) continue;
        state.age += elapsed;
        if (state.age >= duration || tile.fog) {
          hide(label);
          continue;
        }
        label.visible = enabled && state.age > 0 &&
          (!important || state.priority >= 2 || kind === 'loss' && tile.important && !tile.landmark);
        if (!label.visible) continue;
        const progress = state.age / duration;
        const rise = 1 - (1 - progress) ** 3;
        const loss = kind === 'loss';
        const delta = kind === 'delta';
        const size = (kind === 'defeated' ? .49 : loss ? .41 : delta ? .29 : .37) * clamp(2.2 / zoom, .68, 1.64)
          * (1 + .18 * Math.sin(Math.min(1, progress * 4) * Math.PI));
        const offset = loss ? -.56 - rise * .34 : 0;
        const lift = (loss ? .51 : delta ? .32 : kind === 'defeated' ? 1.66 : tile.landmark ? 1.37 : .82) + rise * .54;
        const depth = Math.sin(pitch) * lift;
        label.position.copy(tile.model.position);
        label.position.x += offset * Math.cos(yaw) - depth * Math.sin(yaw);
        label.position.z -= offset * Math.sin(yaw) + depth * Math.cos(yaw);
        label.position.y += lift * Math.cos(pitch);
        label.scale.set(size * label.material.map.image.width / 128, size, 1);
        label.material.opacity = Math.min(1, progress * 18, (1 - progress) * (delta ? 7 : 4));
      }
    },
    labels,
    clear() { labels.forEach(hide); },
    dispose() {
      labels.forEach(label => label.material.dispose());
      textures.forEach(map => map.dispose());
    },
  };
}

function createBadges(root, capacity, daylight) {
  const neutral = new THREE.Color('#a99b84');
  const columns = Math.ceil(Math.sqrt(capacity / 2));
  const rows = Math.ceil(capacity / columns);
  const canvas = document.createElement('canvas');
  canvas.width = columns * 96;
  canvas.height = rows * 48;
  const ctx = canvas.getContext('2d');
  const atlas = new THREE.CanvasTexture(canvas);
  atlas.generateMipmaps = false;
  atlas.minFilter = THREE.LinearFilter;
  const geometry = new THREE.PlaneGeometry();
  const offsets = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 2), 2).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('offset', offsets);
  const weight = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('importance', weight);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      atlas: { value: atlas },
      cell: { value: new THREE.Vector2(1 / columns, 1 / rows) },
      paper: { value: new THREE.Color(daylight ? '#fffef8' : '#0b1a29') },
      ink: { value: new THREE.Color(daylight ? '#122219' : '#fffdf4') },
    },
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: `
      attribute vec2 offset;
      attribute float importance;
      varying float level;
      uniform vec2 cell;
      varying vec2 sampleUV;
      varying vec3 accent;
      void main() {
        sampleUV = (offset + uv) * cell;
        level = importance;
        accent = instanceColor;
        vec4 center = modelViewMatrix * instanceMatrix[3];
        center.xy += position.xy * vec2(instanceMatrix[0].x, instanceMatrix[1].y);
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: `
      uniform sampler2D atlas;
      varying float level;
      uniform vec3 paper;
      uniform vec3 ink;
      varying vec2 sampleUV;
      varying vec3 accent;
      void main() {
        vec4 mask = texture2D(atlas, sampleUV);
        vec3 edge = level > 1.5 ? vec3(1.,.74,.23) : mix(accent,vec3(1.,.92,.74),.26);
        vec3 border = level > .5 ? edge : paper;
        vec3 pigment = mask.r * border + mask.g * paper + mask.b * ink;
        float opacity = level > .5 ? .96 : .28;
        gl_FragColor = vec4(pigment, mask.a * mix(opacity, 1., mask.b));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, new THREE.Color());
  mesh.frustumCulled = false;
  mesh.renderOrder = 16;
  root.add(mesh);
  const cache = new Map();
  function allocate(text) {
    let slot = cache.size;
    if (slot === capacity) {
      for (const [value, entry] of cache) {
        if (entry.users) continue;
        slot = entry.slot;
        cache.delete(value);
        break;
      }
    }
    const col = slot % columns;
    const row = Math.floor(slot / columns);
    ctx.setTransform(.5, 0, 0, .5, col * 96, row * 48);
    ctx.clearRect(0, 0, 192, 96);
    const single = text === '1';
    ctx.font = `bold ${single ? 63 : Math.min(70, 218 / text.length)}px "DejaVu Sans", sans-serif`;
    const metrics = ctx.measureText(text);
    const width = Math.min(175, metrics.width + (single ? 26 : 37));
    ctx.beginPath();
    ctx.roundRect(96 - width / 2, single ? 11 : 8, width, single ? 74 : 80, 25);
    ctx.fillStyle = '#0f0';
    ctx.fill();
    ctx.strokeStyle = '#f00';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#00f';
    ctx.fillText(text, 96, 48 + (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2);
    atlas.needsUpdate = true;
    return { slot, col, row: rows - row - 1, width: (width + 10) / 192, users: 0 };
  }
  return {
    mesh,
    set(tile, units) {
      if (tile.badgeUnits === units) return;
      if (tile.badgeEntry) tile.badgeEntry.users--;
      tile.badgeUnits = units;
      if (!units) {
        tile.badgeEntry = null;
        return;
      }
      const entry = cache.get(units) ?? allocate(String(units));
      entry.users++;
      cache.delete(units);
      cache.set(units, entry);
      tile.badgeEntry = entry;
    },
    add({ badge, badgeEntry, owner, terrain, important }) {
      badge.updateMatrix();
      weight.setX(mesh.count, terrain === 'h' ? 2 : important || !owner ? 1 : 0);
      mesh.setMatrixAt(mesh.count, badge.matrix);
      offsets.setXY(mesh.count, badgeEntry.col, badgeEntry.row);
      mesh.setColorAt(mesh.count++, factions[owner] ?? neutral);
    },
    dispose() {
      mesh.dispose();
      geometry.dispose();
      material.dispose();
      atlas.dispose();
      cache.clear();
    },
  };
}

function createTable(scene, game, daylight, island) {
  const { width, height } = game;
  const shape = boardShape(game);
  const palette = daylight ? GROUND : { ...GROUND, ...TERRAIN };
  const fogTint = new THREE.Color(GROUND.u);
  const ivory = new THREE.Color(IVORY);
  const root = new THREE.Group();
  scene.add(root);
  const resources = new Set();
  function own(value) {
    resources.add(value);
    return value;
  }
  const cube = own(new THREE.BoxGeometry());
  const block = own(tileGeometry());
  if (island) block.scale(1.027, 1, 1.027);
  const rock = own(new THREE.ConeGeometry(.5, 1, 6));
  const crag = own(cragGeometry());
  const pebble = own(new THREE.DodecahedronGeometry(.5));
  const cupola = own(new THREE.SphereGeometry(.5, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2));
  const roof = own(new THREE.ConeGeometry(.7, 1, 4).rotateY(Math.PI / 4));
  const tower = own(new THREE.CylinderGeometry(.3, .5, 1, 8));
  const gem = own(new THREE.OctahedronGeometry(.5));
  const ring = own(new THREE.RingGeometry(.955, 1, 64).rotateX(-Math.PI / 2));
  const fineRing = own(new THREE.RingGeometry(.989, 1, 96).rotateX(-Math.PI / 2));
  const disk = own(new THREE.CircleGeometry(.5, 12).rotateX(-Math.PI / 2));
  const pillar = own(new THREE.CylinderGeometry(.5, .5, 1, 8));
  const shaft = own(new THREE.CylinderGeometry(.78, .34, 1, 16, 1, true));
  const flag = own(new THREE.PlaneGeometry(1, 1, 8, 1).translate(.5, 0, 0));
  const wall = own(new THREE.PlaneGeometry());
  const plane = own(new THREE.PlaneGeometry().rotateX(-Math.PI / 2));
  const maps = new Map();
  function texture(name) {
    if (!maps.has(name)) {
      const map = own(new THREE.CanvasTexture(surface(name)));
      map.colorSpace = THREE.SRGBColorSpace;
      if (name !== 'beam' && name !== 'daylight') map.wrapT = THREE.RepeatWrapping;
      if (name !== 'daylight') map.wrapS = THREE.RepeatWrapping;
      maps.set(name, map);
    }
    return maps.get(name);
  }
  scene.background = island ? null : texture(daylight ? 'daylight' : 'sky');
  const materials = new Map();
  function solid(color, name = color === GOLD ? 'brass' : '') {
    const key = color + name;
    if (!materials.has(key)) {
      const matte = daylight && (name === 'grass' || name === 'rock' || name === 'masonry');
      const material = own(matte ? new THREE.MeshLambertMaterial({ color, flatShading: true }) : new THREE.MeshStandardMaterial({
        color, flatShading: true, roughness: name === 'water' ? .25 : name === 'brass' ? .44 : .87,
        metalness: name === 'brass' ? .58 : .04,
      }));
      if (name) {
        material.map = texture(name);
        if (!matte) {
          material.bumpMap = material.map;
          material.bumpScale = name === 'grass' ? .012 : .035;
        }
      }
      materials.set(key, material);
    }
    return materials.get(key);
  }
  function glow(color, opacity, map = null) {
    return own(new THREE.MeshBasicMaterial({
      color, map, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false, forceSinglePass: true,
    }));
  }
  const light = glow('#ffe298', .88);
  const windowLight = own(new THREE.MeshBasicMaterial({ color: '#ffdf83', toneMapped: false }));
  const timber = solid('#754530');
  const moss = solid('#91ad57', 'grass');
  const glowBeacon = glow('#ffce77', .55, texture('beam'));
  const mist = glow('#a5c9de', .18);
  if (daylight) glowBeacon.blending = THREE.NormalBlending;
  const lanterns = new Map();
  function lantern(parent, color, up, scale, opacity) {
    if (!lanterns.has(color)) {
      lanterns.set(color, own(new THREE.SpriteMaterial({
        color, map: texture('halo'), opacity, transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, toneMapped: false,
      })));
    }
    const sprite = new THREE.Sprite(lanterns.get(color));
    sprite.position.y = up;
    sprite.scale.set(scale, scale * .82, 1);
    parent.add(sprite);
  }
  const locked = glow('#ffab22', .95);
  const flash = new THREE.PointLight(GOLD, 0, 3.5);
  root.add(flash);
  function part(parent, shape, finish, left, up, front, wide, tall = wide, deep = wide) {
    const mesh = new THREE.Mesh(shape, finish.isMaterial ? finish : solid(finish));
    mesh.position.set(left, up, front);
    mesh.scale.set(wide, tall, deep);
    parent.add(mesh);
    return mesh;
  }

  function batchTrim(parent) {
    const groups = new Map();
    for (const piece of parent.children) {
      if (!piece.isMesh || piece.isInstancedMesh) continue;
      const key = `${piece.geometry.id}/${piece.material.id}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(piece);
    }
    for (const pieces of groups.values()) {
      if (pieces.length === 1) continue;
      const { geometry, material } = pieces[0];
      const mesh = own(new THREE.InstancedMesh(geometry, material, pieces.length));
      pieces.forEach((piece, index) => {
        piece.updateMatrix();
        mesh.setMatrixAt(index, piece.matrix);
        piece.removeFromParent();
      });
      parent.add(mesh);
    }
  }

  const random = randomStream(1931);
  function particles(count, color, size, opacity) {
    const geometry = own(new THREE.BufferGeometry());
    const coords = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    geometry.setAttribute('position', coords);
    const dust = new THREE.Points(geometry, own(new THREE.PointsMaterial({
      color, map: texture('halo'), transparent: true, opacity, size, blending: THREE.AdditiveBlending,
      depthWrite: false, toneMapped: false,
    })));
    dust.frustumCulled = false;
    return dust;
  }
  const dust = particles(daylight ? 110 : 480, '#ffc782', .095, daylight ? .4 : .78);
  const motes = Array.from({ length: 480 }, () => [random(), random(), random()]);
  root.add(dust);
  const slate = solid(daylight ? '#43665c' : '#263446', 'rock');
  const brass = solid('#d8a456', 'brass');
  const underglow = glow(daylight ? '#ffd880' : '#5cbbff', .68);
  const tileTransform = new THREE.Object3D();
  const extent = Math.max(width, height);
  const coastline = island ? own(createBattleCoast(root, shape, false)) : null;
  if (!island) {
    const sideWalls = own(cube.clone());
    sideWalls.clearGroups();
    sideWalls.setIndex(Array.from(cube.index.array).filter(index => cube.attributes.normal.getY(index) === 0));
    for (const [extra, elevation, depth, finish, trim] of [
      [.54, -.87, .24, slate], [.64, -.73, .045, underglow], [.81, -.66, .09, brass],
      [.9, -.48, .29, slate], [.96, -.312, .05, brass, .04], [.88, -.205, .17, daylight ? '#174e41' : INK, .44],
    ]) {
      part(root, sideWalls, finish, 0, elevation, 0, width + extra, depth, height + extra);
      if (!trim) continue;
      const top = elevation + depth / 2;
      for (const sign of [-1, 1]) {
        part(root, plane, finish, 0, top, sign * (height + extra - trim) / 2, width + extra, 1, trim);
        part(root, plane, finish, sign * (width + extra - trim) / 2, top, 0, trim, 1, height + extra - trim * 2);
      }
    }
    const backing = daylight ? own(new THREE.MeshBasicMaterial({ color: '#b0a278' })) : brass;
    part(root, cube, backing, 0, -.137, 0, width + .13, .09, height + .13);
    if (daylight) {
      const shade = own(new THREE.MeshBasicMaterial({ map: texture('shadow'), transparent: true, depthWrite: false, toneMapped: false }));
      part(root, plane, shade, .38, -1, .17, (width + 1.2) * 1.21, 1, (height + 1.2) * 1.21);
    } else {
      part(root, plane, glow('#409ce3', .72, texture('halo')), 0, -1.1, 0, extent * 2.9);
      for (const radius of [.86, .91, 1.2]) {
        part(root, fineRing, glow('#4f9ad0', .11), 0, -1.6, 0, extent * radius);
      }
    }
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        const left = side * (width / 2 + .2);
        const front = end * (height / 2 + .2);
        part(root, cube, brass, left, -.25, front, .48, .39, .48);
        part(root, pillar, INK, left, -.042, front, .32, .04, .32);
        part(root, gem, light, left, 0, front, .22, .14, .22);
      }
    }
    const marks = own(new THREE.InstancedMesh(cube, solid('#ceab75'), 2 * (width + height)));
    root.add(marks);
    let mark = 0;
    for (const sign of [-1, 1]) {
      for (let col = 0; col < width; col++) {
        tileTransform.position.set(col - (width - 1) / 2, -.12, sign * (height / 2 + .14));
        tileTransform.scale.set(.05, .02, col % 5 === 0 ? .2 : .1);
        tileTransform.updateMatrix();
        marks.setMatrixAt(mark++, tileTransform.matrix);
      }
      for (let row = 0; row < height; row++) {
        tileTransform.position.set(sign * (width / 2 + .14), -.12, row - (height - 1) / 2);
        tileTransform.scale.set(row % 5 === 0 ? .2 : .1, .02, .05);
        tileTransform.updateMatrix();
        marks.setMatrixAt(mark++, tileTransform.matrix);
      }
    }
  }

  const groundFinish = solid('#ffffff', 'grass');
  groundFinish.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 groundPoint;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      groundPoint = position;
    `);
    shader.fragmentShader = 'varying vec3 groundPoint;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float edge = max(abs(groundPoint.x),abs(groundPoint.z));
      float rim = smoothstep(.386,.46,edge);
      float top = smoothstep(-.04,.0,groundPoint.y);
      diffuseColor.rgb *= mix(vec3(.43,.42,.53),vec3(.97,.99,1.) + rim*.15,top);
    `);
  };
  const ground = own(new THREE.InstancedMesh(block, groundFinish, width * height));
  ground.receiveShadow = true;
  ground.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const edges = own(new THREE.InstancedMesh(plane, glow('#ffffff', .32), width * height * 4));
  root.add(ground, edges);
  ground.frustumCulled = edges.frustumCulled = false;
  batchTrim(root);
  const contactShade = own(new THREE.InstancedMesh(plane, own(new THREE.MeshBasicMaterial({
    map: texture('halo'), color: '#141b29', opacity: .72, transparent: true, depthWrite: false, toneMapped: false,
  })), width * height));
  contactShade.frustumCulled = false;
  contactShade.renderOrder = -1;
  root.add(contactShade);
  const transit = [];
  const transitLimit = game.frames.reduce((n, frame) => Math.max(n, frame.in_transit?.length || 0), 32);
  const badges = createBadges(root, width * height + transitLimit, daylight && !island);
  const tiles = Array.from({ length: width * height }, (_, index) => {
    const col = index % width;
    const row = Math.floor(index / width);
    const model = new THREE.Group();
    const px = col - (width - 1) / 2;
    const pz = row - (height - 1) / 2;
    model.position.set(px, 0, pz);
    const badge = new THREE.Object3D();
    badge.visible = false;
    root.add(model);
    return { index, col, row, model, badge, elevation: 0, target: 0, hit: 0, base: new THREE.Color() };
  });
  for (const tile of tiles) {
    tile.neighbors = neighborsOf(game, tile.row, tile.col).map(i => tiles[i]);
  }
  const initialHQs = new Set();
  game.frames[0]?.cells.forEach(([type], index) => {
    if (type === 'h') initialHQs.add(index);
  });

  const batches = new Map();
  let rebuild = true;
  function batchBuildings() {
    for (const batch of batches.values()) batch.pieces.length = 0;
    for (const tile of tiles) {
      for (const piece of tile.structure?.children ?? []) {
        const { material } = piece;
        const colored = !material.transparent && !material.isMeshBasicMaterial;
        const key = `${piece.geometry.id}/${colored ? material.map?.uuid ?? 'plain' : material.id}`;
        if (!batches.has(key)) {
          const finish = colored ? own(material.clone()) : material;
          if (colored) finish.color.setScalar(1);
          batches.set(key, { pieces: [], finish, colored });
        }
        const batch = batches.get(key);
        piece.updateMatrix();
        piece.userData = { batch, slot: batch.pieces.length };
        batch.pieces.push(piece);
      }
    }
    for (const batch of batches.values()) {
      const { pieces, mesh } = batch;
      if (!mesh || mesh.instanceMatrix.count < pieces.length) {
        if (mesh) {
          root.remove(mesh);
          resources.delete(mesh);
          mesh.dispose();
        }
        const { geometry } = pieces[0];
        batch.mesh = own(new THREE.InstancedMesh(geometry, batch.finish, Math.ceil(pieces.length * 1.25)));
        batch.mesh.setColorAt(0, tint.set('#ffffff'));
        batch.mesh.frustumCulled = false;
        batch.mesh.castShadow = batch.mesh.receiveShadow = !batch.finish.transparent;
        root.add(batch.mesh);
      }
      batch.mesh.count = pieces.length;
    }
    rebuild = false;
    for (const tile of tiles) if (tile.structure) changed.add(tile);
  }

  function updateBuilding(tile) {
    if (!tile.structure) return;
    tile.model.updateMatrix();
    for (const piece of tile.structure.children) {
      const { batch, slot } = piece.userData;
      tileTransform.matrix.multiplyMatrices(tile.model.matrix, piece.matrix);
      if (!tile.model.visible) tileTransform.matrix.makeScale(0, 0, 0);
      batch.mesh.setMatrixAt(slot, tileTransform.matrix);
      batch.mesh.instanceMatrix.needsUpdate = true;
      batch.mesh.setColorAt(slot, tint.copy(batch.colored ? piece.material.color : white).multiplyScalar(1 + 4 * tile.hit));
      batch.mesh.instanceColor.needsUpdate = true;
    }
  }

  function pick(ray) {
    const [groundHit] = ray.intersectObject(ground);
    let nearest = groundHit?.distance ?? Infinity;
    let index = groundHit?.instanceId;
    for (const { mesh, pieces } of batches.values()) {
      if (!mesh?.count) continue;
      const [hit] = ray.intersectObject(mesh);
      if (hit && hit.distance < nearest) {
        nearest = hit.distance;
        index = pieces[hit.instanceId].parent.userData.index;
      }
    }
    return tiles[index];
  }

  function raiseBanner(tile, accent, left, top, front, royal) {
    part(tile.structure, pillar, brass, left, top - .21, front, .031, .8, .031);
    part(tile.structure, gem, windowLight, left, top + .206, front, .084, .13, .084);
    const key = `banner/${accent}/${royal}`;
    if (!materials.has(key)) {
      const cloth = own(new THREE.MeshBasicMaterial({ color: accent, toneMapped: false, side: THREE.DoubleSide }));
      if (royal) {
        cloth.map = texture('standard');
        cloth.onBeforeCompile = shader => {
          shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>',
            'diffuseColor.rgb = mix(vec3(1., .8, .29), diffuseColor.rgb, texture2D(map, vMapUv).r);');
        };
      }
      materials.set(key, cloth);
    }
    tile.banner = part(tile.model, flag, materials.get(key), left, top, front, .4, royal ? .29 : .175, .25);
    tile.banner.userData.height = top;
  }

  function terrainModel(tile, terrain, owner, fog, ruins) {
    const { model } = tile;
    model.clear();
    if (tile.structure) rebuild = true;
    tile.structure = tile.pulse = tile.banner = tile.beam = null;
    if (fog && (terrain === 'u' || terrain === 'p')) {
      part(model, block, mist, 0, .21, 0, .98, 1.2, .98);
      return;
    }
    if (terrain === 'p' || !Object.hasOwn(GROUND, terrain)) return;
    rebuild = true;
    const structure = tile.structure = new THREE.Group();
    structure.userData.index = tile.index;
    const accent = COLORS[owner] ?? '#517395';
    const stone = solid(ruins ? '#8a8279' : daylight ? '#fff4d8' : '#f2dcbc', 'masonry');
    if (terrain === 'o') {
      const noise = randomStream(7109 + tile.index * 223);
      const elevation = .84 + noise() * .27;
      for (const [left, front, size] of [[-.212, -.107, .69], [.116, -.106, 1.05], [-.09, .2, .43], [.27, .2, .32]]) {
        const tall = elevation * size * (.81 + noise() * .38);
        const wide = .32 + size * .32;
        const tilt = (noise() - .5) * .29;
        const yaw = noise() * Math.PI;
        for (const [level, color] of [[1, '#4f5f69'], [.78, '#899498'], [.29, '#f6f6ee']]) {
          if (level < .5 && tall < .76) continue;
          const up = tall * (.91 - level / 2) + (1 - level) * .16;
          const peak = part(structure, crag, solid(color, 'rock'), left - Math.sin(tilt) * up, up * Math.cos(tilt),
            front, wide * level * 1.12, tall * level, wide * level * .92);
          peak.rotation.order = 'ZYX';
          peak.rotation.z = tilt;
          peak.rotation.y = yaw + level * .61;
        }
      }
      for (let index = 0; index < 8; index++) {
        const angle = index * Math.PI / 4 + noise() * .3;
        const size = .1 + noise() * .16;
        part(structure, pebble, slate, Math.sin(angle) * .38, .045, Math.cos(angle) * .38, size, size * .85, size).rotation.y = angle;
      }
      for (const [x, z] of [[-.29,.234], [.32,.133]]) {
        const tall = .218 + noise() * .298;
        part(structure, rock, '#275f4a', x, .085 + tall * .41, z, .215, tall * .82, .215);
        part(structure, rock, '#568844', x, .085 + tall * .755, z, .157, tall * .68, .157);
      }
    } else if (terrain === 'h' || terrain === 'c') {
      const palace = terrain === 'h';
      const top = palace ? .81 : ruins ? .24 : .49;
      part(structure, cube, slate, 0, .065, 0, .86, .13, .8);
      part(structure, cube, stone, 0, .224, 0, .72, .24, .66);
      part(structure, cube, brass, 0, .347, 0, .74, .032, .68);
      part(structure, cube, stone, 0, top / 2 + .12, 0, .39, top - .06, .38);
      part(structure, cube, brass, 0, top + .08, 0, .44, .055, .42);
      if (palace) {
        part(structure, cube, accent, 0, .68, 0, .42, .19, .42);
        part(structure, cube, brass, 0, .56, 0, .46, .043, .46);
        part(structure, roof, accent, 0, top + .21, 0, .56, .28, .55);
      } else if (!ruins) {
        part(structure, cupola, accent, 0, top + .09, 0, .54, .56, .54);
        part(structure, gem, brass, 0, top + .39, 0, .095, .16, .095);
      }
      for (const side of [-1, 1]) {
        part(structure, cube, INK, 0, .2, side * .34, .17, .23, .028);
        if (!ruins) {
          part(structure, cube, windowLight, 0, .22, side * .357, .095, .14, .013);
          part(structure, cube, windowLight, 0, top - .1, side * .211, .062, .12, .023);
          if (!palace) part(structure, roof, accent, side * .26, .49, 0, .24, .23, .41);
        }
        for (const offset of [-.16, 0, .16]) {
          part(structure, cube, stone, offset, .39, side * .29, .08, .09, .09);
          part(structure, cube, stone, side * .32, .39, offset, .08, .09, .09);
        }
        for (const end of [-1, 1]) {
          const tall = ruins && side === end ? .19 : palace ? .61 : .36;
          const left = side * .305;
          const front = end * .28;
          part(structure, pillar, stone, left, tall / 2 + .1, front, .214, tall, .214);
          part(structure, pillar, brass, left, tall + .096, front, .24, .06, .24);
          if (!ruins) {
            part(structure, palace ? rock : roof, accent, left, tall + .24, front, .28, .29, .28);
            part(structure, cube, windowLight, left, tall, front + end * .1, .036, .085, .015);
            part(structure, cube, windowLight, left + side * .1, tall, front, .015, .085, .036);
          } else {
            part(structure, cube, slate, left * .64, .41, front * .6, .18, .15, .12).rotation.z = .62 * side;
          }
        }
      }
      if (owner && !ruins) {
        raiseBanner(tile, accent, palace ? -.34 : -.25, top + (palace ? .73 : .47), -.24, palace);
      }
      if (palace) {
        part(structure, pillar, GOLD, 0, 1.16, 0, .41, .13, .41);
        part(structure, pillar, windowLight, 0, 1.22, 0, .46, .035, .46);
        part(structure, gem, accent, 0, 1.31, 0, .23, .39, .23);
        for (let index = 0; index < 6; index++) {
          const angle = index * Math.PI / 3;
          part(structure, rock, windowLight, Math.cos(angle) * .181, 1.35, Math.sin(angle) * .181, .145, .31, .145);
        }
        tile.pulse = part(model, ring, light, 0, 1.21, 0, .24);
        tile.beam = part(model, shaft, glowBeacon, 0, 2.27, 0, .28, 2.23, .28);
        lantern(model, '#ffad37', 1.32, 1.04, .44);
      }
    }
  }
  const ribbon = own(new THREE.PlaneGeometry(1, 1, 1, 12).rotateX(-Math.PI / 2).translate(0, 0, .5));
  const strip = ribbon.attributes.position;
  for (let index = 0; index < strip.count; index++) {
    const depth = strip.getZ(index);
    strip.setXY(index, strip.getX(index) * Math.sqrt(depth), .09 * Math.sin(depth * Math.PI));
  }
  const crescent = own(new THREE.RingGeometry(.83, 1, 24, 1, -.4, 2.85));
  const blade = crescent.attributes.position;
  for (let index = 0; index <= 24; index++) {
    const taper = (1 - .17 * Math.sin(index * Math.PI / 24)) / .83;
    blade.setXY(index, blade.getX(index) * taper, blade.getY(index) * taper);
  }
  const combatText = createCombatText(root, daylight);
  const projected = new THREE.Vector3();
  const labelBoxes = [];
  const badgeOffsets = [[0, 0], [0, -.09], [0, .09], [-.12, 0], [.12, 0], [0, -.18], [0, .18]];
  const textOffsets = [[0, 0], [0, .2], [0, .4], [-.25, .23], [.25, .23]];
  function placeLabel(camera, sprite, width, text, force = false) {
    projected.copy(sprite.position).applyMatrix4(camera.matrixWorldInverse);
    if (projected.z >= -camera.near) return false;
    const scaleX = -camera.projectionMatrix.elements[0] / projected.z;
    const scaleY = -camera.projectionMatrix.elements[5] / projected.z;
    const left = projected.x * scaleX;
    const top = projected.y * scaleY;
    const halfWidth = sprite.scale.x * width * scaleX * .5;
    const halfHeight = sprite.scale.y * scaleY * .5;
    const maxLeft = .985 - halfWidth;
    const maxTop = .985 - halfHeight;
    if (maxLeft < 0 || maxTop < 0 || Math.abs(left) > 1 + halfWidth || Math.abs(top) > 1 + halfHeight) return false;
    let centerX = clamp(left, -maxLeft, maxLeft);
    let centerY = clamp(top, -maxTop, maxTop);
    let placed = false;
    for (const [side, lift] of text ? textOffsets : badgeOffsets) {
      const candidateX = clamp(left + side * scaleX, -maxLeft, maxLeft);
      const candidateY = clamp(top + lift * scaleY, -maxTop, maxTop);
      if (labelBoxes.some(box => Math.abs(candidateX - box.centerX) < halfWidth + box.halfWidth
        && Math.abs(candidateY - box.centerY) < halfHeight + box.halfHeight)) continue;
      centerX = candidateX;
      centerY = candidateY;
      placed = true;
      break;
    }
    if (!placed && !force) return false;
    const basis = camera.matrixWorld.elements;
    const shiftX = (centerX - left) / scaleX;
    const shiftY = (centerY - top) / scaleY;
    sprite.position.x += shiftX * basis[0] + shiftY * basis[4];
    sprite.position.y += shiftX * basis[1] + shiftY * basis[5];
    sprite.position.z += shiftX * basis[2] + shiftY * basis[6];
    const box = sprite.userData;
    box.centerX = centerX;
    box.centerY = centerY;
    box.halfWidth = halfWidth;
    box.halfHeight = halfHeight;
    labelBoxes.push(box);
    return true;
  }
  function layoutLabels(camera) {
    labelBoxes.length = 0;
    const { mesh } = badges;
    mesh.count = 0;
    function addLabel(tile) {
      const { badge, badgeEntry } = tile;
      if (!placeLabel(camera, badge, badgeEntry.width, false)) {
        badge.scale.multiplyScalar(.8);
        if (!placeLabel(camera, badge, badgeEntry.width, false)) {
          badge.scale.multiplyScalar(.79);
          if (!placeLabel(camera, badge, badgeEntry.width, false, true)) return;
        }
      }
      badges.add(tile);
    }
    for (const tile of tiles) if (tile.badge.visible && tile.important) addLabel(tile);
    for (const item of transit) if (item.badge.visible) addLabel(item);
    for (const tile of tiles) if (tile.badge.visible && !tile.important) addLabel(tile);
    mesh.visible = mesh.count > 0;
    if (mesh.visible) {
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      mesh.geometry.attributes.importance.needsUpdate = mesh.geometry.attributes.offset.needsUpdate = true;
    }
    for (let priority = 3; priority >= 0; priority--) {
      for (const label of combatText.labels) {
        if (label.visible && label.userData.priority === priority) label.visible = placeLabel(camera, label, 1, true);
      }
    }
  }
  const transform = new THREE.Object3D();
  const dynamicMeshes = [];
  function instances(geometry, material, capacity, fades = false) {
    if (fades) {
      const colors = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4).fill(1), 4);
      geometry.setAttribute('color', colors.setUsage(THREE.DynamicDrawUsage));
      material.vertexColors = true;
      if (daylight) material.blending = THREE.NormalBlending;
    }
    const mesh = own(new THREE.InstancedMesh(geometry, material, capacity));
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, tint.set('#ffffff'));
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    dynamicMeshes.push(mesh);
    root.add(mesh);
    return mesh;
  }
  function stamp(mesh, color, opacity = 1) {
    transform.updateMatrix();
    mesh.setMatrixAt(mesh.count, transform.matrix);
    mesh.geometry.attributes.color?.setW(mesh.count, opacity);
    mesh.setColorAt(mesh.count++, color);
  }
  const tint = new THREE.Color();
  const white = new THREE.Color('#ffffff');
  const gold = new THREE.Color(GOLD);
  const ember = new THREE.Color('#f36822');
  const capacity = tiles.length * 5 + 48 * 4 + 64;
  const detailedTroops = own(miniatureGeometry(capacity));
  const distantTroops = own(miniatureGeometry(capacity, true));
  const troops = instances(detailedTroops, own(miniatureMaterial()), capacity);
  const chains = instances(ring, locked, tiles.length * 12);
  const shadows = instances(plane, own(new THREE.MeshBasicMaterial({ map: texture('halo'), transparent: true, opacity: .84, depthWrite: false })), capacity);
  // All camera distances use the same terrain and garrison models.
  const ribbons = instances(ribbon, glow('#ffffff', .98, texture('ribbon')), 48, true);
  const pennants = instances(flag, glow('#ffffff', 1), 64);
  if (daylight) pennants.material.blending = THREE.NormalBlending;
  const poles = instances(pillar, brass, 64);
  const slashes = instances(crescent, glow('#ffffff', .92), 64);
  const impacts = instances(gem, glow('#ffffff', .92), 32 * 16 + 16 * 30);
  if (daylight) impacts.material.blending = THREE.NormalBlending;
  const waves = instances(own(ring.clone()), glow('#ffffff', .96), tiles.length * 2 + 64 + 32 + 32, true);
  const seats = Object.keys(factions).length;
  const arcSteps = 24;
  const trail = instances(own(gem.clone()), glow('#ffffff', 1), (48 + seats) * 8, true);
  const columns = instances(own(shaft.clone()), glow('#ffffff', .93, texture('beam')), 16, true);
  const domes = instances(own(new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2)),
    glow('#ffb049', .58, texture('beam')), tiles.length, true);
  const rubble = instances(cube, slate, tiles.length * 12);
  const arrow = new THREE.Shape();
  arrow.moveTo(-.166,.083);
  arrow.lineTo(0,-.128);
  arrow.lineTo(.166,.083);
  arrow.lineTo(.166,.167);
  arrow.lineTo(0,-.009);
  arrow.lineTo(-.166,.167);
  arrow.closePath();
  const chevrons = instances(own(new THREE.ShapeGeometry(arrow).rotateX(-Math.PI/2)),
    own(new THREE.MeshBasicMaterial({toneMapped:false, side:THREE.DoubleSide})), tiles.length * 2);
  const arc = instances(own(new THREE.CylinderGeometry(.5, .5, 1, 6).rotateX(Math.PI / 2)),
    glow('#ffffff', .95), arcSteps * seats, true);
  const indigo = new THREE.Color('#bb8aff');
  const outline = new THREE.Color('#102a3e');
  let orders = [];
  let orderAge = 0;
  const ripples = [];
  const charges = [];
  const clashes = [];
  const casualties = [];
  const pools = [ripples, charges, clashes, casualties];
  function reserve(pool, limit, duration, delay = 0) {
    let event = pool.find(item => item.age >= item.duration);
    if (!event) {
      if (pool.length < limit) {
        event = { color: new THREE.Color() };
        pool.push(event);
      } else {
        event = pool.reduce((oldest, item) => item.age > oldest.age ? item : oldest);
      }
    }
    event.duration = duration;
    event.age = -delay;
    return event;
  }
  let shake = 0;
  function burst(tile, color, major, delay = 0, capture = false, defeat = false) {
    const event = reserve(ripples, 16, major ? 1.35 : .74, delay);
    event.tile = tile;
    event.color.set(color);
    event.major = major;
    event.capture = capture;
    event.defeat = defeat;
    event.flashed = false;
  }
  function circle(left, up, front, radius, color, strength) {
    transform.position.set(left, up, front);
    transform.rotation.set(0, 0, 0);
    transform.scale.setScalar(radius);
    stamp(waves, color, Math.min(1, strength));
  }
  // Only animate a recorded jump between its two known endpoints. The crossed cells are never occupied.
  function transferArc(from, to, color, zoom) {
    const start = from.model.position;
    const end = to.model.position;
    const progress = clamp(orderAge / contact, 0, 1);
    const fade = 1 - THREE.MathUtils.smoothstep(orderAge, .53, 1.12);
    if (!fade) return;
    for (const point of [start, end]) {
      circle(point.x, point.y + .075, point.z, .304 + progress * .151, indigo, .93 * fade);
      circle(point.x, point.y + .095, point.z, .294 + progress * .161, white, .6 * fade);
    }
    const yaw = Math.atan2(end.x - start.x, end.z - start.z);
    const span = Math.hypot(end.x - start.x, end.z - start.z);
    const lift = Math.min(1.85, 1.1 + span * .127);
    const step = span / arcSteps;
    for (let i = 0; i < arcSteps; i++) {
      const t = (i + .5) / arcSteps;
      const rise = (end.y - start.y + lift * 4 * (1 - 2 * t)) / arcSteps;
      const shine = Math.exp(-Math.abs(t - progress) * 10);
      const width = .034 + .049 * shine + .046 / zoom;
      transform.position.lerpVectors(start, end, t);
      transform.position.y += .18 + lift * 4 * t * (1 - t);
      transform.rotation.set(-Math.atan2(rise, step), yaw, 0, 'YXZ');
      transform.scale.set(width, width, Math.hypot(rise, step) * 1.08);
      stamp(arc, tint.copy(indigo).lerp(white, shine), fade * (.7 + .3 * shine));
      if (i % 3 === 1) {
        transform.scale.setScalar(.104 + shine * .108);
        stamp(trail, tint.copy(color).lerp(white, .46 + shine * .54), fade);
      }
    }
  }

  function drawOrders(elapsed, labels, zoom) {
    orderAge += elapsed;
    for (const { from, to, color, transfer } of orders) {
      if (transfer) {
        transferArc(from, to, color, zoom);
        continue;
      }
      if (labels === 'none') continue;
      const a = from.model.position, b = to.model.position;
      transform.position.lerpVectors(a, b, .52);
      transform.position.y = Math.max(a.y, b.y) + .075;
      transform.rotation.set(0, Math.atan2(b.x - a.x, b.z - a.z), 0);
      transform.scale.setScalar(1.36);
      stamp(chevrons, outline);
      transform.position.y += .012;
      transform.scale.setScalar(1);
      stamp(chevrons, ivory);
    }
  }

  function sparksAt(left, up, front, progress, radius, color, count) {
    for (let index = 0; index < count; index++) {
      const [angle, speed, jump] = motes[index];
      const yaw = angle * Math.PI * 2;
      const radial = (1 - (1 - progress) ** 2) * (.45 + speed) * radius;
      transform.position.set(left + Math.sin(yaw) * radial, up + progress * (jump * 2.3 + 1.4 - progress * 4) * radius,
        front + Math.cos(yaw) * radial);
      transform.rotation.set(.55 + progress * 2.4, yaw, 0, 'YXZ');
      const size = .055 * (1 - progress);
      transform.scale.set(size, size * (2.5 + speed * 3), size);
      stamp(impacts, index % 3 === 0 ? white : index % 3 === 1 ? ember : color);
    }
  }
  function soldier(left, up, front, yaw, tilt, size, color, fade = 1, bounce = 0, hit = 0, stride = 0, lunge = 0, roll = 0, elite = false) {
    transform.position.set(left + .054 * size, up + .011, front - .031 * size);
    transform.rotation.set(0, yaw, 0, 'YXZ');
    transform.scale.set(size * .54 * fade, 1, size * .45 * fade);
    stamp(shadows, tint.setScalar(.017));
    transform.position.set(left, up + .009 + bounce, front);
    transform.rotation.x = tilt;
    transform.rotation.z = roll;
    transform.scale.setScalar(size);
    troops.geometry.attributes.motion.setXYZW(troops.count, fade, stride, lunge, Number(elite));
    stamp(troops, tint.copy(color).lerp(white, hit));
  }
  const ranks = [[-.16, .045], [.16, .045], [-.16, -.26], [.16, -.26], [0, -.1]];
  const wallsGuard = [[0, .32], [.32, 0], [-.32, 0], [0, -.32], [.15, .32]];
  function garrison(tile, time, overhead) {
    if (!tile.count || tile.arriving > 0) return;
    const { terrain, facing, elevation, model } = tile;
    const castle = terrain === 'h' || terrain === 'c';
    const raised = castle ? .437 : 0;
    const scale = castle ? .69 : tile.landmark ? .8 : tile.count === 1 ? .99 : .88;
    const yaw = facing ?? 0;
    const color = tile.cascade?.age < 0 ? tile.cascade.previous : factions[tile.owner] ?? ivory;
    const count = overhead && !tile.important ? Math.min(2, tile.count) : tile.count;
    for (let index = 0; index < count; index++) {
      let left, front;
      if (castle) {
        [left, front] = wallsGuard[index];
      } else {
        const [side, depth] = ranks[index];
        const spread = tile.count === 1 ? 0 : side;
        const offset = tile.count < 4 ? -.11 : depth;
        left = spread * Math.cos(yaw) + offset * Math.sin(yaw);
        front = offset * Math.cos(yaw) - spread * Math.sin(yaw);
      }
      const phase = Math.sin(time * 3 + tile.index * 1.13 + index * .7);
      const orientation = facing ?? (tile.landmark ? Math.atan2(left, front) : 0);
      soldier(model.position.x + left + tile.hit * .045, elevation + raised, model.position.z + front,
        orientation, .045 * phase, scale * (1 + .023 * phase), color, 1, 0, tile.hit, 0, 0, 0, tile.count === 5);
    }
  }
  const contact = .27;
  function charge(from, tile, move, old, loss, captured) {
    const { player, units, pending, arrival, marchId } = move;
    if (!(units > 0)) return;
    const battle = !pending && old && old[1] !== player && old[2] > 0;
    const dx = tile.model.position.x - from.model.position.x;
    const dz = tile.model.position.z - from.model.position.z;
    const yaw = Math.atan2(dx, dz);
    const span = Math.hypot(dx, dz);
    let startDistance = from.landmark ? .34 : 0;
    if (arrival) {
      const prior = charges.find(event => event.pending && event.marchId === marchId);
      startDistance = prior?.travel ?? .48;
      if (prior) prior.age = prior.duration;
    }
    if (!move.transfer) {
      const squad = reserve(charges, 48, .81);
      Object.assign(squad, {
        tile, from, yaw, span, battle, captured, pending, marchId, startDistance,
        travel: startDistance, count: Math.min(4, squadSize(units)),
      });
      squad.color.set(COLORS[player] ?? IVORY);
    }
    if (captured) tile.arriving = .56;
    if (!battle) return;
    const clash = reserve(clashes, 32, .45, contact);
    Object.assign(clash, { tile, yaw });
    clash.color.set(COLORS[player] ?? IVORY);
    if (!loss) return;
    combatText.emit(tile, `−${loss}`, daylight ? '#aa321d' : '#ff6035', 'loss', contact);
    const fallen = Math.min(4, squadSize(loss));
    for (let index = 0; index < fallen; index++) {
      const casualty = reserve(casualties, 64, .84, contact + index * .028);
      Object.assign(casualty, { tile, yaw, index, fallen, captured });
      casualty.color.set(COLORS[old[1]] ?? '#8c7eac');
    }
  }
  function runCharge(event, showTroops) {
    const { tile, from, yaw, age, count, color, captured, battle, pending } = event;
    const along = Math.sin(yaw);
    const across = Math.cos(yaw);
    const progress = THREE.MathUtils.smoothstep(age, 0, .52);
    const start = from.model.position;
    const fade = clamp((event.duration - age) / .19, 0, 1);
    const stop = pending ? .52 : tile.landmark ? .42 : battle && !captured ? .32 : 0;
    const travel = THREE.MathUtils.lerp(event.startDistance, event.span - stop, progress);
    event.travel = travel;
    const floor = THREE.MathUtils.lerp(from.elevation, tile.elevation, THREE.MathUtils.smoothstep(travel / event.span, .39, .61));
    const lateral = .02 * Math.sin(Math.PI * progress);
    const leadX = start.x + along * travel + across * lateral;
    const leadZ = start.z + across * travel - along * lateral;
    const rise = floor - from.elevation;
    transform.position.set(start.x, from.elevation + .1, start.z);
    transform.rotation.set(-Math.atan2(rise, travel), Math.atan2(leadX - start.x, leadZ - start.z), 0, 'YXZ');
    transform.scale.set(.48 * fade, 1, Math.hypot(travel, rise));
    stamp(ribbons, tint.copy(color).lerp(white, .17), fade);
    if (battle && age <= contact + .08) {
      const arc = Math.min(1, age / (contact + .08));
      for (let index = 0; index < 8; index++) {
        const phase = arc - index * .043;
        if (phase <= 0) break;
        const distance = event.startDistance + phase * (event.span - event.startDistance);
        const height = THREE.MathUtils.lerp(from.elevation, tile.elevation, distance / event.span) + .35 + Math.sin(phase * Math.PI) * .72;
        transform.position.set(start.x + distance * along, height, start.z + distance * across);
        transform.rotation.set(-Math.atan(Math.PI * .72 * Math.cos(phase * Math.PI)), yaw, 0, 'YXZ');
        const size = .108 - index * .011;
        transform.scale.set(size, size, size * 2.3);
        stamp(trail, index ? color : gold, 1 - index / 8);
      }
    }
    if (count > 1 || !showTroops) {
      transform.position.set(leadX, floor + .34, leadZ);
      transform.rotation.set(0, yaw, 0);
      transform.scale.set(.032 * fade, .64 * fade, .032 * fade);
      stamp(poles, white);
      transform.position.y += .21 * fade;
      transform.rotation.y += Math.PI * .5;
      transform.scale.set(.32 * fade, .19 * fade, .17 * fade);
      stamp(pennants, color);
    }
    if (!showTroops) return;
    const sprint = clamp((.52 - age) * 8, 0, 1);
    const thrust = battle ? THREE.MathUtils.smoothstep(age, .21, contact + .02) * (1 - THREE.MathUtils.smoothstep(age, .42, .63)) : 0;
    for (let index = 0; index < count; index++) {
      const lane = index === 0 || index === 3 ? 0 : index === 1 ? -.214 : .214;
      const phase = age * 26 + index * 1.65;
      const stride = Math.sin(phase) * sprint;
      const offset = thrust * .09 - (index === 0 ? 0 : index === 3 ? .37 : .195);
      const left = leadX + offset * along + lane * across;
      const front = leadZ + offset * across - lane * along;
      const step = .012 * stride * stride;
      const surface = THREE.MathUtils.lerp(from.elevation, tile.elevation, THREE.MathUtils.smoothstep((travel + offset) / event.span, .39, .61));
      soldier(left, surface, front, yaw, .24 * sprint + .14 * thrust, 1.15, color, fade, step, 0, stride, thrust, stride * .05);
    }
  }
  function strike(event, view) {
    const { tile, yaw, age, duration, color } = event;
    const progress = age / duration;
    const offset = tile.landmark ? .47 : .19;
    const left = tile.model.position.x - Math.sin(yaw) * offset;
    const front = tile.model.position.z - Math.cos(yaw) * offset;
    const up = tile.elevation + .34;
    circle(left, tile.elevation + .09, front, .14 + .72 * Math.sqrt(progress), gold, 1 - progress);
    const swing = 1.2 - progress * 4.2;
    for (let layer = 0; layer < 2; layer++) {
      transform.position.set(left, up, front);
      transform.rotation.set(-view.pitch + .34, view.yaw, swing + layer * .43, 'YXZ');
      const radius = .52 + .22 * progress + layer * .1;
      transform.scale.set(radius, radius * .69, radius);
      stamp(slashes, tint.copy(layer ? color : white).lerp(gold, .21).multiplyScalar((1 - progress) * 2.2));
    }
    sparksAt(left, up, front, progress, .78, gold, 16);
  }
  function fall(event) {
    const { tile, yaw, index, fallen, color, age } = event;
    const progress = clamp(age / .4, 0, 1);
    const kick = 1 - (1 - progress) ** 3;
    const lane = (index - (fallen - 1) / 2) * (tile.landmark ? .208 : .244);
    const advance = tile.landmark ? -.33 + kick * .21 : -.14 + kick * .49;
    const side = Math.sign(lane || 1);
    const spread = lane + side * kick * .09;
    const left = tile.model.position.x + Math.sin(yaw) * advance + Math.cos(yaw) * spread;
    const front = tile.model.position.z + Math.cos(yaw) * advance - Math.sin(yaw) * spread;
    const up = tile.elevation + (tile.landmark ? .44 : 0);
    const airborne = Math.sin(progress * Math.PI);
    const bounce = airborne * (.31 + index * .034) + progress * .077;
    const fade = THREE.MathUtils.smoothstep(event.duration - age, 0, .31);
    const tumble = -Math.PI * .5 * kick - .45 * airborne;
    soldier(left, up, front, yaw + Math.PI + lane + side * kick * .7, tumble, tile.landmark ? .84 : .99,
      color, fade, bounce, tile.hit, 0, 0, side * (.78 * airborne + .15 * progress));
    if (age > .4 && age < .64) {
      const phase = (age - .4) / .24;
      circle(left, up + .028, front, .08 + phase * .21, gold, 1 - phase);
    }
  }
  function at(pos) {
    return tiles[pos[0] * width + pos[1]];
  }
  let lastTick;
  let previous;
  const changed = new Set();
  const animated = new Set();
  function clearDebris(tile) {
    tile.debris?.removeFromParent();
    tile.debris = null;
  }
  function topple(tile, player) {
    clearDebris(tile);
    if (!tile.beam || tile.terrain !== 'h' || tile.owner !== player) terrainModel(tile, 'h', player, false, false);
    const debris = tile.debris = new THREE.Group();
    root.add(debris);
    const castle = tile.structure;
    const beam = tile.beam;
    debris.add(castle, beam);
    const halves = [new THREE.Group(), new THREE.Group()];
    for (const piece of [...castle.children]) {
      if (piece.position.y < 1.15) continue;
      piece.position.y -= 1.26;
      halves[Number(piece.position.x > 0)].add(piece);
    }
    debris.add(...halves);
    debris.userData = { age: -contact, castle, halves, beam };
    tile.raw = null;
    burst(tile, COLORS[player] ?? GOLD, true, contact, false, true);
    const isZh = document.documentElement.lang === 'zh';
    combatText.emit(tile, isZh ? `${player} 出局` : `${player} KO`, COLORS[player] ?? GOLD, 'defeated', contact + .1);
  }
  function collapseCastle(tile, elapsed) {
    const debris = tile.debris;
    const state = debris.userData;
    state.age += elapsed;
    const progress = clamp(state.age / .98, 0, 1);
    debris.position.copy(tile.model.position);
    const extinguish = 1 - THREE.MathUtils.smoothstep(progress, 0, .36);
    state.beam.scale.set(.28 * extinguish, 2.23 * extinguish, .28 * extinguish);
    state.beam.position.y = 1.16 + 1.11 * extinguish;
    state.beam.visible = extinguish > 0;
    const sink = THREE.MathUtils.smoothstep(progress, .14, .94);
    state.castle.scale.y = 1 - sink;
    state.castle.rotation.z = .35 * sink + tile.model.rotation.z;
    state.castle.visible = sink < 1;
    if (progress > 0 && progress < 1) {
      const blast = Math.sqrt(progress);
      transform.position.copy(debris.position);
      transform.rotation.set(0, 0, 0);
      transform.scale.set(2.5 * blast, 1.97 * blast, 2.5 * blast);
      stamp(domes, white, (1 - progress) ** 2);
      for (let index = 0; index < 12; index++) {
        const [angle, speed, jump] = motes[index + 40];
        const yaw = angle * 2 * Math.PI;
        const radial = (.64 + speed * 1.4) * blast;
        transform.position.copy(debris.position);
        transform.position.x += radial * Math.sin(yaw);
        transform.position.z += radial * Math.cos(yaw);
        transform.position.y += (1 - progress) * (.56 + 4.7 * jump * progress);
        transform.rotation.set(progress * 7, yaw + progress * 4, yaw);
        transform.scale.setScalar((.08 + .16 * speed) * (1 - sink));
        stamp(rubble, index % 3 ? ivory : gold);
      }
    }
    for (let index = 0; index < state.halves.length; index++) {
      const half = state.halves[index];
      const side = index ? 1 : -1;
      half.position.set(side * progress * 1.59, 1.26 + progress * (2.32 - progress * 3.68), progress * .7);
      half.rotation.set(progress * 4, 0, -side * progress * 7);
      half.scale.setScalar((1 + Math.sin(progress * Math.PI) * .21) * Math.min(1, (1 - progress) * 4));
    }
    if (progress === 1) clearDebris(tile);
  }
  function playMoves(moves, before, frame, infer) {
    const destinations = new Set(moves.map(move => at(move.to)));
    const origins = new Set(moves.map(move => at(move.from)));
    if (infer) {
      for (const tile of tiles) {
        const old = before.cells[tile.index];
        if (tile.fog || !isVisible(old) || destinations.has(tile) || tile.cascade || origins.has(tile)) continue;
        const captured = tile.owner && tile.owner !== old[1];
        const delta = tile.units - old[2];
        if (!captured && !delta) continue;
        const candidates = tile.neighbors.filter(other => {
          const previous = before.cells[other.index];
          if (other.fog || other.cascade || origins.has(other) || destinations.has(other) || !isVisible(previous)
            || !previous[1] || previous[1] !== other.owner || previous[2] < 2 || previous[2] <= other.units) return false;
          if (captured) return previous[1] === tile.owner;
          if (previous[2] - other.units !== Math.abs(delta)) return false;
          if (delta > 0) return previous[1] === tile.owner;
          return previous[1] !== tile.owner && other.units === 1 && tile.units !== 1;
        });
        if (candidates.length === 1) {
          const [source] = candidates;
          origins.add(source);
          destinations.add(tile);
          if (!captured && delta > 0) combatText.emit(tile, `+${delta}`, daylight ? '#075943' : '#48a575', 'delta', contact);
          moves.push({ from: [source.row, source.col], to: [tile.row, tile.col], player: source.owner,
            units: before.cells[source.index][2] - source.units });
        }
      }
    }
    const resolved = new Set();
    for (const move of moves) {
      const tile = at(move.to);
      const from = at(move.from);
      const old = before.cells[tile.index];
      const defender = isVisible(old) ? old : null;
      const captured = !move.pending && defender && defender[1] !== move.player && tile.owner === move.player;
      const hostile = !move.pending && defender && defender[1] !== move.player && !resolved.has(tile);
      const loss = hostile ? Math.max(0, defender[2] - (defender[1] === tile.owner ? tile.units : 0)) : 0;
      if (hostile) resolved.add(tile);
      charge(from, tile, move, defender, loss, captured);
    }
  }
  function draw(frame, index, opts) {
    const advance = previous && index === previous.index + 1 && frame.tick > lastTick;
    const repeat = previous?.index === index && lastTick === frame.tick;
    const animate = advance && frame.tick === lastTick + 1 && !opts.reduced && !opts.instant;
    const reset = !animate && !repeat || opts.reduced || opts.instant;
    if (reset) {
      for (const pool of pools) for (const event of pool) event.age = event.duration;
      combatText.clear();
      shake = 0;
    }
    const before = game.frames[index - 1];
    const eliminated = eliminatedPlayers(frame);
    const capitals = new Map();
    if (animate && before) {
      for (const player of frameDefeats(before, frame)) {
        const capital = tiles.find(tile => {
          const cell = before.cells[tile.index];
          return cell[0] === 'h' && cell[1] === player && isVisible(frame.cells[tile.index]);
        });
        if (capital) capitals.set(player, capital);
      }
    }
    const recorded = opts.moves ?? opts.move ?? opts.action;
    const actions = frameMoves(game, frame, recorded);
    if (!repeat || reset) orderAge = 0;
    orders = actions.map(move => ({
      from: at(move.from), to: at(move.to), color: factions[move.player] ?? ivory, transfer: move.transfer,
    }));
    const priority = keyGarrisons(game, frame, actions);
    const locks = new Set();
    for (const item of frame.locked_cells ?? []) {
      const pos = item.pos ?? item;
      if ((item.remaining_ticks ?? item[2] ?? 1) > 0 && validCell(game, pos)) locks.add(at(pos));
    }
    contactShade.count = 0;
    let highlights = 0;
    const moves = frameMarches(game, before, frame, recorded);
    const incoming = new Set(moves.filter(move => !move.pending).map(move => at(move.to)));
    for (const item of transit) badges.set(item, 0);
    transit.length = 0;
    for (const march of frame.in_transit ?? []) {
      const from = march.from ?? march.from_pos;
      const to = march.to ?? march.to_pos;
      if (!validCell(game, from) || !validCell(game, to) || !(march.units > 0)) continue;
      const a = at(from), b = at(to);
      if (!isVisible(frame.cells[a.index]) || !isVisible(frame.cells[b.index])) continue;
      if (transit.length >= transitLimit) break;
      const item = { badge: new THREE.Object3D(), owner:march.player_id, important:true, a, b };
      badges.set(item, '›' + march.units);
      transit.push(item);
    }
    for (const tile of tiles) {
      const { row, col, index: cellIdx, model } = tile;
      const cell = frame.cells[cellIdx];
      const fog = !isVisible(cell);
      const terrain = terrainOf(cell[0]);
      const owner = fog ? null : cell[1];
      const units = fog ? 0 : cell[2];
      const color = COLORS[owner];
      const key = terrain !== 'p';
      if (reset || fog) {
        tile.arriving = tile.pop = tile.hit = tile.capture = 0;
        model.rotation.z = 0;
        clearDebris(tile);
      }
      if (tile.cascade && (reset || tile.owner !== owner)) {
        tile.cascade = null;
        ground.setColorAt(cellIdx, tile.base);
        ground.instanceColor.needsUpdate = true;
      }
      tile.fog = fog;
      if (!units && tile.badgeEntry) badges.set(tile, 0);
      tile.units = units;
      tile.landmark = key;
      tile.important = priority.has(cellIdx);
      tile.count = units >= 1 ? squadSize(units) : 0;
      const enemy = tile.count && tile.neighbors.find(other => {
        const neighbor = frame.cells[other.index];
        return isVisible(neighbor) && neighbor[1] && neighbor[1] !== owner;
      });
      tile.facing = enemy ? Math.atan2(enemy.model.position.x - model.position.x, enemy.model.position.z - model.position.z) : null;
      if (terrain === 'h') initialHQs.add(cellIdx);
      const ruins = initialHQs.has(cellIdx) && (terrain === 'c' || terrain === 'h' && eliminated.has(owner));
      const target = fog ? .17 : .025 + (owner ? .063 : 0) + Math.min(.21, Math.log2(1 + units) * .028);
      if (reset || tile.target !== target) {
        tile.target = target;
        if (reset) tile.elevation = target;
        changed.add(tile);
      }
      const old = before?.cells[cellIdx];
      if (animate && !fog && isVisible(old)) {
        const capital = capitals.get(old[1]);
        if (capital === tile) {
          topple(tile, old[1]);
        } else if (capital && owner && owner !== old[1]) {
          const distance = Math.hypot(capital.col - col, capital.row - row);
          tile.cascade = { age: -contact - Math.min(.75, distance * 1.2 / extent), previous: factions[old[1]] ?? ivory };
        } else if (owner && owner !== old[1]) {
          burst(tile, color ?? IVORY, false, contact, true);
          if (key) tile.capture = contact + 1.1;
          if (key || old[1]) {
            const isZh = document.documentElement.lang === 'zh';
            const capTxt = isZh ? '攻占' : 'Captured';
            combatText.emit(tile, capTxt, color ?? GOLD, 'capture', contact + .17);
          } else if (units > 1) {
            combatText.emit(tile, `+${units}`, daylight ? '#075943' : '#48a575', 'delta', contact);
          }
        }
        const delta = units - old[2];
        if (delta > 0 || owner !== old[1]) tile.pop = .48;
        if (owner && owner === old[1] && delta > 0 && (incoming.has(tile) || delta >= 10)) {
          combatText.emit(tile, `+${delta}`, daylight ? '#075943' : '#48a575', 'delta', incoming.has(tile) ? contact : 0);
        }
      }
      if (tile.raw !== cell[0] || tile.owner !== owner || tile.ruins !== ruins) {
        if (tile.raw !== cell[0] || key) {
          terrainModel(tile, ruins ? 'c' : terrain, owner, fog, ruins);
          if (tile.pulse || tile.banner) animated.add(tile);
          else animated.delete(tile);
        }
        tile.raw = cell[0];
        tile.owner = owner;
        tile.terrain = terrain;
        tile.ruins = ruins;
        tint.set(color ?? palette[terrain] ?? GROUND.p);
        if (fog) tint.lerp(fogTint, .72);
        if (island && owner) tint.lerp(ivory, .035);
        if (!fog) tint.multiplyScalar(.92 + (cellIdx * 913 % 29) / 160);
        tile.base.copy(tint);
        ground.setColorAt(cellIdx, tile.cascade?.previous ?? tile.base);
        ground.instanceColor.needsUpdate = true;
      }
      if (!fog && key) {
        const diameter = 1.74;
        tileTransform.position.set(model.position.x + .046, target + .009, model.position.z - .028);
        tileTransform.scale.set(diameter, 1, diameter);
        tileTransform.updateMatrix();
        contactShade.setMatrixAt(contactShade.count++, tileTransform.matrix);
      }
      if (owner && incoming.has(tile)) {
        for (const side of [-1, 1]) {
          for (const flat of [true, false]) {
            tileTransform.position.set(model.position.x + (flat ? 0 : side * .422), target + .013,
              model.position.z + (flat ? side * .422 : 0));
            tileTransform.scale.set(flat ? .76 : .03, 1, flat ? .03 : .76);
            tileTransform.updateMatrix();
            edges.setMatrixAt(highlights, tileTransform.matrix);
            edges.setColorAt(highlights++, tint.set(color).lerp(ivory, .27));
          }
        }
      }
      tile.locked = !fog && locks.has(tile);
    }
    contactShade.instanceMatrix.needsUpdate = true;
    edges.count = highlights;
    if (highlights) {
      edges.instanceMatrix.needsUpdate = true;
      edges.instanceColor.needsUpdate = true;
    }
    if (animate) playMoves(moves, before, frame, !moves.length && !frame.in_transit?.length && !before.in_transit?.length);
    previous = { index };
    lastTick = frame.tick;
  }
  const frustum = new THREE.Frustum();
  const projection = new THREE.Matrix4();
  const tileBounds = new THREE.Sphere(new THREE.Vector3(), 1.2);
  function animate(time, elapsed, view, { labels, showBadges, showTroops, showCombatText }, camera) {
    coastline?.animate(time);
    const { yaw } = view;
    const overhead = island && view.pitch > 1.05 && view.zoom <= 1.38;
    troops.geometry = view.zoom < 1.55 ? distantTroops : detailedTroops;
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const mesh of dynamicMeshes) mesh.count = 0;
    for (const tile of tiles) {
      if (tile.hit) {
        tile.hit = 0;
        tile.model.rotation.z = 0;
        changed.add(tile);
      }
    }
    for (const pool of pools) {
      for (const event of pool) {
        if (event.tile.fog || event.from?.fog) event.age = event.duration;
        event.age += elapsed;
        if (event.age < 0 || event.age >= event.duration) continue;
        if (pool === clashes) {
          const { tile, age, duration } = event;
          tile.hit = (1 - age / duration) * (.66 + .33 * Math.cos(age * 59));
          tile.model.rotation.z = Math.sin(age * 66) * tile.hit * .15;
          changed.add(tile);
        }
      }
    }
    if (rebuild) {
      batchBuildings();
      this.shadowsDirty = true;
    }
    if (changed.size) ground.instanceMatrix.needsUpdate = true;
    for (const tile of changed) {
      tile.elevation = THREE.MathUtils.damp(tile.elevation, tile.target, 14, elapsed);
      if (Math.abs(tile.elevation - tile.target) < .001) {
        tile.elevation = tile.target;
        changed.delete(tile);
      }
      tile.model.position.y = tile.elevation;
      updateBuilding(tile);
      tileTransform.position.copy(tile.model.position);
      tileTransform.scale.set(1, 1 + tile.elevation * 3, 1);
      tileTransform.updateMatrix();
      ground.setMatrixAt(tile.index, tileTransform.matrix);
    }
    for (const item of transit) {
      item.badge.visible = showBadges && labels !== 'none';
      item.badge.scale.set(.92, .46, 1);
      item.badge.position.lerpVectors(item.a.model.position, item.b.model.position, .5);
      item.badge.position.y += .68;
    }
    for (const tile of tiles) {
      if (tile.locked) {
        for (let link = 0; link < 12; link++) {
          const angle = link * Math.PI / 6 + time * 2;
          transform.position.set(tile.model.position.x + .4 * Math.sin(angle), tile.elevation + .24, tile.model.position.z + .4 * Math.cos(angle));
          transform.rotation.set(link % 2 ? 1.2 : .18, angle, 0, 'YXZ');
          transform.scale.set(.143, 1, .059);
          stamp(chains, white);
        }
      }
      if (tile.debris) collapseCastle(tile, elapsed);
      if (tile.cascade) {
        tile.cascade.age += elapsed;
        if (tile.cascade.age >= 0) {
          const progress = Math.min(1, tile.cascade.age / .4);
          const color = tint.copy(tile.cascade.previous).lerp(tile.base, Math.min(1, progress * 3));
          ground.setColorAt(tile.index, color.multiplyScalar(1 + Math.sin(progress * Math.PI) * .8));
          ground.instanceColor.needsUpdate = true;
          circle(tile.model.position.x, tile.elevation + .042, tile.model.position.z, .14 + progress * .59, tile.base, (1 - progress) * 4);
          if (progress === 1) tile.cascade = null;
        }
      }
      tile.arriving = Math.max(0, tile.arriving - elapsed);
      tile.pop = Math.max(0, tile.pop - elapsed);
      tileBounds.center.copy(tile.model.position);
      if (!frustum.intersectsSphere(tileBounds)) {
        tile.badge.visible = false;
        continue;
      }
      if (showTroops) garrison(tile, time, overhead);
      tile.badge.visible = showBadges && tile.units >= 1 && (labels === 'all' || labels === 'key' && tile.important);
      if (!tile.badge.visible) continue;
      const progress = 1 - tile.pop / .48;
      const pop = 1 + .16 * Math.sin(progress * Math.PI * 2) * (1 - progress) ** 2;
      const size = (tile.units === 1 && !tile.important ? .78 : .98) * pop * clamp(2.02 / view.zoom, .48, 1)
        * (overhead ? (camera.aspect < 1.04 ? 1.26 : 1.14) : 1);
      badges.set(tile, tile.units);
      tile.badge.scale.set(size, size * .5, 1);
      tile.badge.position.copy(tile.model.position);
      tile.badge.position.y += showTroops ? .1 : .18;
      const shift = tile.landmark ? .401 : showTroops ? .285 : 0;
      tile.badge.position.x += shift * Math.sin(yaw);
      tile.badge.position.z += shift * Math.cos(yaw);
    }
    const wave = Math.sin(time * 2.4);
    glowBeacon.opacity = (daylight ? .28 : .41) + .09 * wave;
    underglow.opacity = .67 + .14 * wave;
    const cloth = flag.attributes.position;
    for (let vertex = 0; vertex < cloth.count; vertex++) {
      const offset = cloth.getX(vertex);
      cloth.setZ(vertex, Math.sin(offset * 7 - time * 5) * offset * .31);
    }
    cloth.needsUpdate = true;
    const air = dust.geometry.attributes.position;
    for (let index = 0; index < air.count; index++) {
      const [left, up, front] = motes[index];
      air.setXYZ(index, (left - .5) * width * 1.8 + .4 * Math.sin(time * .33 + index),
        (up + time * .038) % 1 * 6, (front - .5) * height * 1.8);
    }
    air.needsUpdate = true;
    for (const tile of animated) {
      tile.capture = Math.max(0, tile.capture - elapsed);
      const progress = Math.max(0, 1 - tile.capture / 1.1);
      const pulse = Math.sin(Math.PI * progress) * (1 - progress);
      if (tile.banner) {
        const raised = THREE.MathUtils.smootherstep(progress, 0, .55);
        tile.banner.position.y = tile.banner.userData.height - .25 * (1 - raised);
        tile.banner.scale.x = (tile.terrain === 'h' ? .51 : .32) * raised;
        tile.banner.rotation.set(-.63, -.21 + .14 * wave + pulse * .33, 0, 'YXZ');
      }
      if (tile.pulse) {
        tile.pulse.scale.setScalar(.34 + .04 * wave);
      }
    }
    for (const event of ripples) {
      if (event.age < 0 || event.age >= event.duration) continue;
      const { tile, color, major } = event;
      const { x: left, z: front } = tile.model.position;
      const progress = event.age / event.duration;
      const radius = major ? 2.8 : .92;
      if (major && !event.flashed) {
        shake = event.defeat ? .13 : .052;
        flash.color.copy(color);
        flash.position.set(left, 1.15, front);
        event.flashed = true;
      }
      circle(left, tile.elevation + .16, front, .14 + Math.sqrt(progress) * radius, color, 1 - progress);
      if (event.capture || event.defeat) {
        const lift = THREE.MathUtils.smoothstep(progress, 0, .32);
        const fade = 1 - THREE.MathUtils.smoothstep(progress, .35, 1);
        const height = (event.defeat ? 5.4 : tile.landmark ? 2.8 : 1.25) * lift;
        transform.position.set(left, tile.elevation + height / 2, front);
        transform.rotation.set(0, 0, 0);
        transform.scale.set(.93, height, .93);
        stamp(columns, color, fade);
        if (event.capture && tile.landmark && !tile.banner) {
          transform.position.set(left - .3, tile.elevation + .95 * lift, front);
          transform.scale.set(.034 * fade, 1.9 * lift, .034 * fade);
          stamp(poles, white);
          transform.position.y += .78 * lift;
          transform.rotation.y = yaw;
          transform.scale.set(.59 * lift * fade, .32 * fade, .25 * fade);
          stamp(pennants, color);
        }
      }
      sparksAt(left, tile.elevation + .24, front, progress, radius, color, major ? 30 : 12);
    }
    drawOrders(elapsed, labels, view.zoom);
    for (const event of charges) if (event.age < event.duration) runCharge(event, showTroops);
    for (const event of clashes) if (event.age >= 0 && event.age < event.duration) strike(event, view);
    if (showTroops) {
      for (const event of casualties) if ((event.captured || event.age >= 0) && event.age < event.duration) fall(event);
    }
    for (const mesh of dynamicMeshes) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      if (mesh.geometry.attributes.color) mesh.geometry.attributes.color.needsUpdate = true;
    }
    if (troops.count) troops.geometry.attributes.motion.needsUpdate = true;
    combatText.animate(elapsed, view, showCombatText && labels !== 'none', labels === 'key');
    shake *= Math.exp(-elapsed * 5.7);
    flash.intensity = shake * 78;
    return shake;
  }
  return {
    draw, animate, pick, layoutLabels, shadowsDirty: true,
    projectCell(camera, row, col, lift) {
      const point = tiles[row * width + col].model.position.clone();
      point.y += lift;
      point.project(camera);
      return [(1 + point.x) / 2, (1 - point.y) / 2];
    },
    dispose() {
      scene.remove(root);
      scene.background = null;
      root.clear();
      badges.dispose();
      combatText.dispose();
      resources.forEach(resource => resource.dispose());
      resources.clear();
    },
  };
}

function createHud(container, setMode, seek, lang = 'en') {
  const labels = lang === 'zh' ? MODES : MODES_EN;
  const hud = document.createElement('div');
  hud.className = 'board3d-hud';
  hud.innerHTML = `
    <div class="board3d-shot">
      <span></span>
      <meter min="0" max="100" value="0" aria-label="${lang === 'zh' ? '交战强度' : 'Action intensity'}"></meter>
    </div>
    <div class="board3d-modes" role="group" aria-label="${lang === 'zh' ? '导播镜头' : 'Camera modes'}">
      ${Object.entries(labels).map(([id, label]) => `<button type="button" data-mode="${id}">${label}</button>`).join('')}
    </div>
    <select aria-label="${lang === 'zh' ? '跳转至高光镜头' : 'Jump to highlight'}"></select>`;
  container.append(hud);
  const label = hud.querySelector('span');
  const meter = hud.querySelector('meter');
  const select = hud.querySelector('select');
  const buttons = hud.querySelectorAll('button');
  for (const button of buttons) button.onclick = () => setMode(button.dataset.mode);
  select.onchange = () => {
    const index = Number(select.value);
    select.selectedIndex = 0;
    setMode('auto');
    seek(index);
  };
  let previousCuts;
  return {
    update(state, cuts) {
      const coords = state.zoom >= 1.5 ? ` (${state.focusCell.join(',')})` : '';
      label.textContent = state.label + coords;
      meter.value = state.intensity;
      for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.mode === state.mode));
      select.hidden = !seek || !cuts.length;
      if (previousCuts !== cuts && !select.hidden) {
        const options = cuts.map(cut => new Option(`T${cut.startTick} · ${cut.label}`, cut.startIdx));
        const title = new Option(lang === 'zh' ? `高光 · ${cuts.length}` : `Highlights · ${cuts.length}`, '');
        title.disabled = true;
        select.replaceChildren(title, ...options);
        select.selectedIndex = 0;
        previousCuts = cuts;
      }
    },
    dispose() {
      for (const button of buttons) button.onclick = null;
      select.onchange = null;
      previousCuts = null;
      hud.remove();
    },
  };
}

export function createBoard3D(container, options = {}) {
  const { manualClock = false, preserveDrawingBuffer = false, pixelRatio = 2 } = options;
  const theme = options.theme ?? (new URLSearchParams(location.search).get('theme') === 'cinema' ? 'cinema' : 'light');
  if (theme !== 'light' && theme !== 'cinema') throw new RangeError('Unknown board theme');
  const daylight = theme === 'light';
  const layers = {
    labels: Object.hasOwn(labelModes, options.labels) ? options.labels : 'all',
    showBadges: options.showBadges !== false,
    showTroops: options.showTroops !== false,
    showCombatText: options.showCombatText !== false,
  };
  const renderer = new THREE.WebGLRenderer({ alpha: Boolean(options.island), antialias: true, preserveDrawingBuffer, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = daylight ? 1.08 : 1.01;
  const canvas = renderer.domElement;
  canvas.removeAttribute('data-engine');
  canvas.className = 'board3d-canvas';
  const initZh = (options.lang || document.documentElement.lang) === 'zh';
  canvas.setAttribute(
    'aria-label',
    initZh
      ? '三维棋盘。点击格子特写，拖动旋转，右键拖动平移，滚轮缩放'
      : '3D tactical board. Click a tile to focus, drag to orbit, right-drag to pan, scroll to zoom.',
  );
  container.classList.add('board3d');
  container.classList.toggle('board3d-cinema', !daylight);
  container.classList.toggle('board3d-with-hud', options.showHud !== false);
  container.append(canvas);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(daylight ? '#eaece4' : '#172c47', .011);
  const camera = new THREE.PerspectiveCamera(34, 1, .05, 500);
  const sun = new THREE.DirectionalLight(daylight ? '#fff0d2' : '#ffdfa8', daylight ? 2.68 : 2.48);
  sun.castShadow = true;
  const shadowResolution = Math.min(renderer.capabilities.maxTextureSize, matchMedia('(pointer: coarse)').matches ? 1024 : 2048);
  sun.shadow.mapSize.set(shadowResolution, shadowResolution);
  sun.shadow.normalBias = .02;
  sun.shadow.bias = -0.00015;
  const edge = new THREE.DirectionalLight(daylight ? '#cee9f5' : '#82caff', daylight ? 1.24 : 2.3);
  edge.position.set(3.4, 2.1, -7.2);
  const fill = new THREE.DirectionalLight('#c2e3ff', .4);
  fill.position.set(6, 3.2, 4);
  const sky = daylight ? new THREE.HemisphereLight('#e0f0ff', '#e6c496', 1.39)
    : new THREE.HemisphereLight('#bedcff', '#705d59', 1.14);
  scene.add(sky, sun, edge, fill);
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hud = options.showHud !== false ? createHud(container, setCameraMode, options.onSeekFrame, options.lang || 'en') : null;
  const listener = new AbortController();
  const eventOpts = { signal: listener.signal };
  const target = { left: 0, front: 0, yaw: 0, pitch: 1.19, zoom: 1, fov: 34 };
  const view = { ...target };
  const goal = { ...target };
  const velocity = { left: 0, front: 0, yaw: 0, pitch: 0, zoom: 0, fov: 0 };
  const lookAt = new THREE.Vector3();
  let game, table, director, state, shot;
  let mode = 'auto';
  let frameIndex = -1;
  let raf = 0;
  let idleTimer = 0;
  let activeUntil = 0;
  let renderCost = 0;
  let lastTime = 0;
  let onscreen = true;
  let disposed = false;
  let distance = 1;
  let freeScale = 1;
  let clock = 0;
  let shotStart = 0;
  let override = null;
  let shake = 0;
  let verticalLimit = 1;

  function fittedDistance(pitch, yaw, fov, centerHeight, centerX = 0, centerZ = 0, limit = 1) {
    const tangent = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const shape = boardShape(game);
    const horizontal = (shape.width + .66) / 2;
    const vertical = (shape.height + .66) / 2;
    const sinYaw = Math.sin(yaw), cosYaw = Math.cos(yaw);
    const sinPitch = Math.sin(pitch), cosPitch = Math.cos(pitch);
    let fit = 0;
    for (let corner = 0; corner < 8; corner++) {
      const left = (corner & 1 ? horizontal : -horizontal) - centerX;
      const front = (corner & 2 ? vertical : -vertical) - centerZ;
      const height = (corner & 4 ? 1.55 : -1.16) - centerHeight;
      const right = left * cosYaw - front * sinYaw;
      const along = left * sinYaw + front * cosYaw;
      const up = height * cosPitch - along * sinPitch;
      const depth = height * sinPitch + along * cosPitch;
      fit = Math.max(fit, depth + Math.max(Math.abs(right) / camera.aspect, Math.abs(up) / limit) / tangent);
    }
    return fit * 1.025;
  }

  function fitDistance() {
    distance = fittedDistance(1.19, .08, 34, 0);
    camera.far = Math.max(500, distance * 3);
  }

  function cameraGoal() {
    if (override) return override;
    if (mode === 'free' || mode === 'global') return target;
    const age = clock - shotStart;
    Object.assign(goal, target);
    switch (shot.shotType) {
      case 'establishing':
        goal.yaw += .24 * (1 - Math.exp(-age * .24));
        goal.left = Math.sin(goal.yaw) * game.height * .055;
        goal.front = Math.cos(goal.yaw) * game.height * .055;
        break;
      case 'focus':
        goal.yaw += .46 * Math.sin(age * .156);
        break;
      case 'elimination_hero':
        goal.yaw += .202 * Math.sin(age * .286);
        break;
      case 'siege_push':
        goal.zoom *= 1 + .22 * (1 - Math.exp(-age));
        goal.pitch -= .08 * (1 - Math.exp(-age));
        break;
      case 'low_clash':
        goal.yaw += .196 * Math.sin(age * .399);
        break;
    }
    return goal;
  }

  function snapCamera(pose) {
    Object.assign(view, pose);
    for (const key in velocity) velocity[key] = 0;
  }

  function glideCamera(elapsed) {
    const pose = cameraGoal();
    const rate = mode === 'free' ? 30 : shot.shotType === 'elimination_hero' ? 10 : 7.8;
    const decay = Math.exp(-rate * elapsed);
    for (const key in view) {
      let delta = pose[key] - view[key];
      if (key === 'yaw') delta = Math.atan2(Math.sin(delta), Math.cos(delta));
      const shift = (velocity[key] - rate * delta) * elapsed;
      view[key] += delta * (1 - decay) + shift * decay;
      velocity[key] = (velocity[key] - rate * shift) * decay;
    }
  }

  function updateState(next) {
    const framing = director.cameraShot(next);
    if (framing.id !== shot?.id || next.mode !== mode || framing.focusCell[0] !== shot?.focusCell[0]
      || framing.focusCell[1] !== shot?.focusCell[1]) shotStart = clock;
    shot = framing;
    state = next;
    if (mode !== next.mode) options.onCameraChange?.(next.mode);
    mode = next.mode;
    if (mode !== 'free') {
      const close = shot.zoom >= 1.5;
      const margin = close && mode === 'auto' ? 1.35 : .5;
      const limitX = Math.max(0, game.width / 2 - margin);
      const limitZ = Math.max(0, game.height / 2 - margin);
      const [row, col] = shot.focusCell;
      const x = col - (game.width - 1) / 2;
      const z = row - (game.height - 1) / 2;
      target.left = close ? clamp(x, -limitX, limitX) : 0;
      target.front = close ? clamp(z, -limitZ, limitZ) : game.height * .044;
      target.zoom = close ? Math.min(shot.zoom, Math.max(1.4, Math.max(game.width, game.height) / 3)) : shot.zoom;
      target.pitch = shot.pitch;
      target.yaw = shot.yawOffset;
      target.fov = shot.fov;
      if (options.island && mode === 'global') {
        // Keep the two flanks equally readable when the board sits on the coastal map.
        target.pitch = 1.13;
        target.yaw = 0;
        target.front = game.height * .04;
        target.zoom = .958;
      }
    }
    hud?.update(next, director.getHighlightCuts());
    schedule();
  }
  function setCameraMode(next) {
    probe?.clear();
    if (next === 'director') next = 'auto';
    if (next === 'free') {
      Object.assign(target, view);
      const radius = camera.position.distanceTo(lookAt);
      freeScale = radius > 0 ? radius * view.zoom / distance : 1;
      snapCamera(target);
    }
    override = null;
    if (director) updateState(director.setMode(next));
    else if (Object.hasOwn(MODES, next)) mode = next;
  }
  function focusCell(row, col) {
    override = null;
    updateState(director.focusCell(row, col));
  }
  function shareView() {
    if (mode === 'focus') return { camera: mode, cell: state.focusCell.join(',') };
    if (mode !== 'free') return { camera: mode };
    const yaw = Math.atan2(Math.sin(view.yaw), Math.cos(view.yaw));
    const pose = [view.left, view.front, yaw, view.pitch, view.zoom, view.fov, freeScale];
    return { camera: mode, pose: pose.map(n => Number(n.toFixed(6))).join(',') };
  }

  function restoreView(params) {
    if (mode === 'focus' && /^\d+,\d+$/.test(params.get('cell'))) {
      const cell = params.get('cell').split(',').map(Number);
      if (cell.length === 2 && validCell(game, cell)) focusCell(...cell);
    }
    if (mode !== 'free' || !params.get('pose')) return;
    const values = params.get('pose').split(',').map(Number);
    if (values.length !== 7 || !values.every(Number.isFinite)) return;
    const [left, front, yaw, pitch, zoom, fov, scale] = values;
    if (Math.abs(left) > game.width / 2 || Math.abs(front) > game.height / 2 ||
        Math.abs(yaw) > 3.142 || pitch < .35 || pitch > 1.5 || zoom < .65 || zoom > 10 ||
        fov < 28 || fov > 42 || scale < .25 || scale > 4) return;
    freeScale = scale;
    Object.assign(target, { left, front, yaw, pitch, zoom, fov });
    snapCamera(target);
    schedule();
  }

  function setCameraPose({ instant = false, ...pose }) {
    const next = { ...(override ?? view) };
    for (const key of Object.keys(view)) {
      if (pose[key] == null) continue;
      if (!Number.isFinite(pose[key])) throw new RangeError(`Invalid camera ${key}`);
      next[key] = pose[key];
    }
    next.pitch = clamp(next.pitch, .06, Math.PI / 2 - .005);
    next.fov = clamp(next.fov, 28, 42);
    next.zoom = clamp(next.zoom, .5, 14);
    override = next;
    if (instant) snapCamera(override);
    schedule();
  }
  function clearCameraOverride() {
    override = null;
    schedule();
  }
  function setOptions(next) {
    if (Object.hasOwn(labelModes, next.labels)) layers.labels = next.labels;
    for (const key of ['showBadges', 'showTroops', 'showCombatText']) {
      if (next[key] !== undefined) layers[key] = Boolean(next[key]);
    }
    schedule();
  }
  function setGame(next) {
    if (disposed || next === game) return;
    probe?.clear();
    table?.dispose();
    game = next;
    clock = shotStart = shake = 0;
    freeScale = 1;
    override = null;
    const radius = Math.hypot(game.width, game.height) / 2 + 2;
    sun.position.set(-.66, 1, .32).multiplyScalar(radius * 2);
    Object.assign(sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, far: radius * 5 });
    sun.shadow.camera.updateProjectionMatrix();
    table = createTable(scene, game, daylight, options.island);
    director = createCameraDirector(game);
    frameIndex = -1;
    updateState(director.setMode(mode));
    resize();
  }
  function renderFrame(frame, index, opts = {}) {
    if (disposed || !frame || !table) return;
    if (index === frameIndex + 1 && frameIndex >= 0) activeUntil = performance.now() + 1650;
    table.draw(frame, index, { ...opts, reduced: !manualClock && motion.matches });
    updateState(director.update(index));
    if (frameIndex !== index) probe?.clear();
    if (frameIndex === -1 || opts.instant) {
      shotStart = clock;
      snapCamera(cameraGoal());
    }
    frameIndex = index;
    schedule();
  }
  function resize() {
    if (disposed) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) {
      pause();
      return;
    }
    camera.aspect = width / height;
    verticalLimit = hud ? Math.max(.68, 1 - 88 / height) : 1;
    const ratio = Math.min(pixelRatio, window.devicePixelRatio || 1);
    if (canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio)) {
      renderer.setDrawingBufferSize(width, height, ratio);
    }
    if (game) fitDistance();
    schedule();
  }
  function pause() {
    cancelAnimationFrame(raf);
    clearTimeout(idleTimer);
    raf = idleTimer = lastTime = 0;
  }
  function schedule(interactive = true) {
    if (manualClock || disposed || document.hidden || !onscreen || frameIndex < 0) return;
    if (interactive) {
      clearTimeout(idleTimer);
      idleTimer = 0;
      activeUntil = Math.max(activeUntil, performance.now() + 760);
    }
    if (!raf && !idleTimer && canvas.clientWidth) raf = requestAnimationFrame(paint);
  }
  function paint(now) {
    raf = 0;
    if (disposed || document.hidden || !onscreen || !canvas.clientWidth || frameIndex < 0) return;
    const elapsed = lastTime ? clamp((now - lastTime) / 1000, 0, .18) : 0;
    lastTime = now;
    const start = performance.now();
    step(elapsed);
    if (motion.matches) return;
    const cost = performance.now() - start;
    renderCost = .88 * renderCost + .12 * Math.min(80, cost);
    const active = now < activeUntil || pointers.size;
    const moving = mode === 'focus' || mode === 'auto' && shot.zoom > 1;
    const period = active ? (renderCost > 14 ? 33 : 16) : moving ? 50 : 100;
    const wait = period - cost - 12;
    if (wait > 5) {
      idleTimer = setTimeout(() => {
        idleTimer = 0;
        schedule(false);
      }, wait);
    } else schedule(false);
  }
  function step(dtSeconds = 1 / 30) {
    if (disposed || frameIndex < 0) return;
    if (!Number.isFinite(dtSeconds) || dtSeconds < 0) throw new RangeError('Invalid frame duration');
    const reduced = !manualClock && motion.matches;
    const elapsed = reduced ? 0 : dtSeconds;
    clock += elapsed;
    if (reduced) snapCamera(cameraGoal());
    else glideCamera(elapsed);
    const wobble = override || reduced || mode !== 'auto' ? 0 : shake;
    lookAt.set(view.left + Math.sin(clock * 47) * wobble, .18 + .42 * clamp((view.zoom - 1) / 2, 0, 1)
      + Math.sin(clock * 62) * wobble, view.front);
    let radius = distance / view.zoom;
    if (!override && mode === 'free') radius *= freeScale;
    else if (!override && view.zoom < 1.6) {
      const wide = fittedDistance(view.pitch, view.yaw, view.fov, lookAt.y, view.left, view.front, verticalLimit);
      radius = THREE.MathUtils.lerp(wide, distance, THREE.MathUtils.smoothstep(view.zoom, 1, 1.6)) / view.zoom;
    }
    const focusMix = THREE.MathUtils.smoothstep(view.zoom, 1.3, 3.3);
    // Keep the focal tile crisp and separate distant ranks with cool atmospheric perspective.
    scene.fog.density = ((daylight ? .15 : .26) + focusMix * .29) / distance;
    camera.position.setFromSphericalCoords(radius, Math.PI / 2 - view.pitch, view.yaw).add(lookAt);
    camera.lookAt(lookAt);
    camera.fov = view.fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    shake = table.animate(clock, elapsed, view, layers, camera);
    if (table.shadowsDirty) {
      renderer.shadowMap.needsUpdate = true;
      table.shadowsDirty = false;
    }
    table.layoutLabels(camera);
    renderer.render(scene, camera);
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  const intersection = new IntersectionObserver(([entry]) => {
    onscreen = entry.isIntersecting;
    if (onscreen) schedule();
    else pause();
  });
  intersection.observe(canvas);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
    else schedule();
  }, eventOpts);
  motion.addEventListener('change', schedule, eventOpts);
  const pointers = new Map();
  const ray = new THREE.Raycaster();
  const cursor = new THREE.Vector2();
  const panStart = new THREE.Vector3();
  const panEnd = new THREE.Vector3();
  const panPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.12);
  function pointerRay(left, top) {
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(cursor.set(
      (left - rect.left) / rect.width * 2 - 1,
      1 - (top - rect.top) / rect.height * 2,
    ), camera);
    return ray;
  }
  const probe = manualClock ? null : cellProbe(canvas, (left, top) => {
    if (!table || game.fog_redacted || frameIndex < 0) return;
    const tile = table.pick(pointerRay(left, top));
    if (tile) return { cell: game.frames[frameIndex].cells[tile.index], width: game.width, index: tile.index };
  }, listener.signal);
  function free() {
    if (mode !== 'free' || override) setCameraMode('free');
    schedule();
  }
  function zoom(factor) {
    free();
    target.zoom = clamp(target.zoom * factor, .65, Math.max(2, Math.min(10, distance / 3.5)));
  }
  function pan(pointer, dx, dy) {
    const start = pointerRay(pointer.left, pointer.top).ray.intersectPlane(panPlane, panStart);
    const end = pointerRay(pointer.left + dx, pointer.top + dy).ray.intersectPlane(panPlane, panEnd);
    if (!start || !end) return;
    target.left = clamp(target.left + start.x - end.x, -game.width / 2, game.width / 2);
    target.front = clamp(target.front + start.z - end.z, -game.height / 2, game.height / 2);
  }
  canvas.addEventListener('contextmenu', event => event.preventDefault(), eventOpts);
  canvas.addEventListener('pointerdown', event => {
    if (frameIndex < 0) return;
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, {
      left: event.clientX, top: event.clientY, dragged: false,
      pan: event.button !== 0 || event.shiftKey,
    });
  }, eventOpts);
  canvas.addEventListener('pointermove', event => {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    const dx = event.clientX - pointer.left;
    const dy = event.clientY - pointer.top;
    if (!pointer.dragged && Math.hypot(dx, dy) < 4) return;
    free();
    pointer.dragged = true;
    if (pointers.size > 1) {
      const other = [...pointers.values()].find(value => value !== pointer);
      other.dragged = true;
      const before = Math.hypot(pointer.left - other.left, pointer.top - other.top);
      if (before) zoom(Math.hypot(event.clientX - other.left, event.clientY - other.top) / before);
      pan(pointer, dx / 2, dy / 2);
    } else if (pointer.pan) {
      pan(pointer, dx, dy);
    } else {
      target.yaw -= dx * .009;
      target.pitch = clamp(target.pitch + dy * .007, .35, 1.5);
    }
    pointer.left = event.clientX;
    pointer.top = event.clientY;
  }, eventOpts);
  canvas.addEventListener('pointerup', event => {
    const pointer = pointers.get(event.pointerId);
    pointers.delete(event.pointerId);
    if (!pointer || pointer.pan || pointer.dragged || probe?.consumed()) return;
    const tile = table.pick(pointerRay(event.clientX, event.clientY));
    if (tile) focusCell(tile.row, tile.col);
  }, eventOpts);
  canvas.addEventListener('lostpointercapture', event => pointers.delete(event.pointerId), eventOpts);
  canvas.addEventListener('wheel', event => {
    if (frameIndex < 0) return;
    event.preventDefault();
    zoom(Math.exp(-event.deltaY * .0016));
  }, { ...eventOpts, passive: false });
  return {
    setGame, renderFrame, setCameraMode, focusCell, resize, step, setCameraPose, clearCameraOverride, setOptions,
    shareView, restoreView,
    projectCell: (row, col, lift = 0) => table.projectCell(camera, row, col, lift),
    getDirectorState: () => ({ ...state }),
    getHighlightCuts: () => director?.getHighlightCuts() ?? [],
    dispose() {
      if (disposed) return;
      disposed = true;
      pause();
      resizeObserver.disconnect();
      intersection.disconnect();
      listener.abort();
      pointers.clear();
      table?.dispose();
      scene.clear();
      sun.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      hud?.dispose();
      container.classList.remove('board3d', 'board3d-with-hud', 'board3d-cinema');
      game = table = director = state = shot = null;
    },
  };
}
