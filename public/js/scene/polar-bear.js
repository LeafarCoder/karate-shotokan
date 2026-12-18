import { createBearWalk } from './polar-bear-walk.js';
import { softShadows } from './training-light.js';

// Sections along the spine, from the end of the jaw to the rump.
// Each station gives its distance, lower and upper contours and half-width.
const profile = [
  [-2.034, 1.08, 1.16, 0.045],
  [-1.99, 1.02, 1.23, 0.113],
  [-1.85, 0.99, 1.26, 0.136],
  [-1.76, 0.99, 1.305, 0.164],
  [-1.66, 0.983, 1.394, 0.196],
  [-1.53, 0.968, 1.452, 0.239],
  [-1.36, 0.936, 1.466, 0.252],
  [-1.15, 0.85, 1.462, 0.274],
  [-0.92, 0.687, 1.487, 0.33],
  [-0.705, 0.528, 1.514, 0.39],
  [-0.47, 0.456, 1.467, 0.427],
  [-0.16, 0.38, 1.42, 0.45],
  [0.147, 0.365, 1.425, 0.466],
  [0.463, 0.419, 1.47, 0.47],
  [0.715, 0.503, 1.48, 0.441],
  [0.933, 0.633, 1.43, 0.37],
  [1.08, 0.785, 1.293, 0.247],
  [1.15, 0.936, 1.137, 0.128],
  [1.16, 1.02, 1.04, 0.012],
];
const foreleg = [
  [-0.32, -0.05, 0.05, 0.05],
  [-0.187, -0.16, 0.16, 0.135],
  [0.05, -0.21, 0.227, 0.168],
  [0.333, -0.16, 0.217, 0.151],
  [0.52, -0.122, 0.155, 0.132],
  [0.746, -0.162, 0.094, 0.116],
  [0.838, -0.155, 0.07, 0.111],
  [0.894, -0.055, 0.03, 0.048],
];
const hindleg = [
  [-0.34, -0.06, 0.08, 0.04],
  [-0.171, -0.241, 0.204, 0.149],
  [0.049, -0.292, 0.25, 0.192],
  [0.296, -0.303, 0.193, 0.19],
  [0.48, -0.184, 0.157, 0.153],
  [0.68, -0.053, 0.196, 0.134],
  [0.806, -0.11, 0.132, 0.122],
  [0.89, -0.097, 0.082, 0.08],
];

function coatGeometry(THREE, sections, limb = false) {
  const vertices = [],
    colors = [],
    indices = [],
    sides = limb ? 18 : 32;
  const last = (sections.length - 1) * 4;
  for (let i = 0; i <= last; i++) {
    const j = Math.floor(i / 4),
      u = i / 4 - j;
    const at = (k) => sections[Math.max(0, Math.min(sections.length - 1, j + k))];
    const [axis, low, high, radius] = at(0).map((b, k) => {
      const a = at(-1)[k],
        c = at(1)[k],
        d = at(2)[k];
      return b + u * 0.5 * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * b - a - 3 * c + d)));
    });
    for (let n = 0; n < sides; n++) {
      const angle = (n * 2 * Math.PI) / sides;
      const t = Math.cos(angle),
        z = radius * Math.sin(angle) * (1 - 0.065 * t);
      const h = (low + high + t * (high - low)) * 0.5;
      if (limb) vertices.push(h, -axis, z);
      else vertices.push(axis, h, z);
      const grey = limb ? 0.902 - 0.116 * axis + (0.049 * Math.abs(z)) / radius : 0.93 + 0.07 * t;
      colors.push(grey, grey * 0.961, grey * (limb ? 0.846 : 0.83 + 0.06 * t));
      if (i < last) {
        const a = i * sides + n,
          b = i * sides + ((n + 1) % sides);
        indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
  }
  for (let n = 1; n < sides - 1; n++) {
    const r = last * sides;
    indices.push(0, n + 1, n, r, r + n, r + n + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

// Tapered guard hairs follow the surface and catch side light along the outline.
// Keep this independent of the random sequence used for the walking route.
function guardHairs(THREE, surface) {
  const p = surface.attributes.position,
    n = surface.attributes.normal,
    index = surface.index;
  const v = [],
    colors = [],
    normals = [];
  let seed = 437;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i),
      b = index.getX(i + 1),
      c = index.getX(i + 2);
    for (let h = 0; h < 4; h++) {
      const u = Math.sqrt(random()),
        w = random() * u;
      const interpolate = (attr, k) =>
        attr.array[3 * a + k] * (1 - u) +
        attr.array[3 * b + k] * (u - w) +
        attr.array[3 * c + k] * w;
      const [x, y, z] = [0, 1, 2].map((k) => interpolate(p, k));
      const [nx, ny, nz] = [0, 1, 2].map((k) => interpolate(n, k));
      const len = (x < -1.32 ? 0.009 : 0.027) * (0.48 + random());
      const shade = 0.81 + 0.17 * random();
      v.push(
        x - 0.003,
        y - 0.004,
        z - 0.003,
        x + 0.003,
        y + 0.004,
        z + 0.003,
        x + (nx + 0.44) * len,
        y + (ny - 0.7) * len,
        z + nz * len,
      );
      for (let j = 0; j < 3; j++) {
        normals.push(nx, ny, nz);
        const tone = shade * (j === 2 ? 1.14 : 0.96);
        colors.push(tone, 0.962 * tone, 0.855 * tone);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  for (const [name, data] of [
    ['position', v],
    ['color', colors],
    ['normal', normals],
  ])
    geo.setAttribute(name, new THREE.Float32BufferAttribute(data, 3));
  return geo;
}

// A two-bone skin lets the neck turn continuously into the shoulders.
function attachCoat(THREE, bear, geometry, material, name) {
  const mesh = new THREE.SkinnedMesh(geometry, material);
  const base = new THREE.Bone(),
    head = new THREE.Bone();
  head.position.set(-1.02, 1.19, 0);
  mesh.add(base);
  base.add(head);
  const p = geometry.attributes.position;
  const ids = [],
    weights = [];
  for (let i = 0; i < p.count; i++) {
    const weight = THREE.MathUtils.smoothstep(-p.getX(i), 0.78, 1.344);
    ids.push(0, 1, 0, 0);
    weights.push(1 - weight, weight, 0, 0);
  }
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ids, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  mesh.bind(new THREE.Skeleton([base, head]));
  mesh.name = name;
  mesh.frustumCulled = false;
  bear.add(mesh);
  return head;
}

export function createPolarBear({ THREE, envGroup, std, heightAt, random = Math.random }) {
  const bear = new THREE.Group();
  bear.name = 'polar-bear';
  envGroup.add(bear);
  const coat = std({ vertexColors: true, roughness: 1, skinning: true });
  const body = coatGeometry(THREE, profile);
  const head = attachCoat(THREE, bear, body, coat, 'bear-body');
  head.name = 'bear-head';
  const strands = attachCoat(THREE, bear, guardHairs(THREE, body), coat, 'bear-guard-hairs');
  const fur = std({ color: 0xe6dcc9, roughness: 1 });
  const shadow = std({ color: 0x766857, roughness: 1 });
  const black = std({ color: 0x151519, roughness: 0.48 });
  const sphere = new THREE.SphereGeometry(1, 16, 12);
  function part(parent, name, material, position, scale) {
    const mesh = new THREE.Mesh(sphere, material);
    mesh.name = name;
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    parent.add(mesh);
    return mesh;
  }
  part(head, 'bear-nose', black, [-1, -0.018, 0], [0.068, 0.056, 0.091]);
  part(head, 'bear-lip', black, [-0.888, -0.119, 0], [0.122, 0.008, 0.127]);
  for (const sign of [-1, 1]) {
    part(head, 'bear-ear', fur, [-0.352, 0.225, 0.169 * sign], [0.061, 0.093, 0.081]).rotation.x =
      sign * 0.4;
    part(head, 'bear-inner-ear', shadow, [-0.399, 0.239, 0.181 * sign], [0.013, 0.058, 0.054]);
    part(head, 'bear-eye-rim', shadow, [-0.678, 0.073, 0.151 * sign], [0.05, 0.031, 0.023]);
    part(head, 'bear-eye', black, [-0.689, 0.073, 0.155 * sign], [0.026, 0.022, 0.021]);
    part(head, 'bear-catchlight', fur, [-0.709, 0.081, 0.166 * sign], [0.006, 0.006, 0.006]);
    part(head, 'bear-nostril', black, [-1.049, -0.021, 0.046 * sign], [0.018, 0.02, 0.021]);
  }
  part(bear, 'bear-tail', fur, [1.12, 0.977, 0], [0.103, 0.149, 0.09]);
  const legs = [];
  // Broad pads narrow into the wrists. Shallow grooves separate the toes.
  const pawShape = coatGeometry(THREE, [
    [-0.265, -0.056, -0.014, 0.042],
    [-0.235, -0.08, 0.021, 0.104],
    [-0.168, -0.09, 0.075, 0.132],
    [-0.07, -0.09, 0.131, 0.143],
    [0.024, -0.089, 0.135, 0.134],
    [0.095, -0.078, 0.068, 0.106],
    [0.128, -0.032, 0.013, 0.041],
  ]);
  const pawSurface = pawShape.attributes.position;
  for (let i = 0; i < pawSurface.count; i++) {
    const x = pawSurface.getX(i),
      y = pawSurface.getY(i),
      z = pawSurface.getZ(i);
    const tip = THREE.MathUtils.smoothstep(-x, 0.135, 0.24);
    const groove = Math.pow(Math.abs(Math.sin(z * 61)), 10) * tip;
    pawSurface.setXYZ(i, x + 0.019 * groove, y - 0.014 * groove, z);
    const tint = 0.73 + 0.16 * THREE.MathUtils.smoothstep(y, -0.09, 0.1) - 0.13 * groove;
    pawShape.attributes.color.setXYZ(i, tint, tint * 0.95, tint * 0.83);
  }
  pawShape.computeVertexNormals();
  const limbFur = std({ vertexColors: true, roughness: 1 });
  for (const front of [true, false]) {
    const legShape = coatGeometry(THREE, front ? foreleg : hindleg, true);
    for (const sign of [-1, 1]) {
      // Blend the upper limb normals into the flank as the coat thickens
      // over the shoulder and hip. Keep the wrist free to turn at contact.
      const geometry = legShape.clone();
      const p = geometry.attributes.position,
        n = geometry.attributes.normal;
      const normal = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i),
          z = p.getZ(i);
        const blend = THREE.MathUtils.smoothstep(y, -0.52, 0.04);
        const chest = new THREE.Vector3(
          (front ? -0.11 : 0.16) + p.getX(i) * 0.67,
          y * 1.3,
          sign * 0.77 + z,
        ).normalize();
        normal.fromBufferAttribute(n, i).lerp(chest, blend).normalize();
        n.setXYZ(i, normal.x, normal.y, normal.z);
      }
      const pivot = new THREE.Group();
      pivot.name = 'bear-leg';
      pivot.position.set(front ? -0.655 : 0.675, 0.94, sign * (front ? 0.269 : 0.285));
      bear.add(pivot);
      pivot.add(new THREE.Mesh(geometry, limbFur));
      const paw = new THREE.Group();
      paw.name = 'bear-paw';
      pivot.add(paw);
      paw.add(new THREE.Mesh(pawShape, limbFur));
      legs.push({ pivot, paw, offset: (front ? 0 : Math.PI * 0.61) + (sign < 0 ? Math.PI : 0) });
    }
  }
  const shade = softShadows(THREE, 5);
  shade.name = 'bear-shadows';
  envGroup.add(shade);
  const patch = new THREE.Object3D();
  const walk = createBearWalk({ bear, heightAt, random });
  let time = 0;
  function update(dt) {
    time += dt;
    const { travelled, motion } = walk(dt);
    const yaw = bear.rotation.y;
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw);
    const ground = (x, z) =>
      heightAt(bear.position.x + x * cos + z * sin, bear.position.z - x * sin + z * cos);
    function contact(i, x, z, width, depth) {
      patch.position.set(
        bear.position.x + x * cos + z * sin,
        ground(x, z) + 0.034,
        bear.position.z - x * sin + z * cos,
      );
      patch.rotation.y = yaw;
      patch.rotation.z = Math.atan(ground(x + 0.5, z) - ground(x - 0.5, z));
      patch.rotation.x = Math.atan(ground(x, z - 0.5) - ground(x, z + 0.5));
      patch.rotation.order = 'YXZ';
      patch.scale.set(width, 1, depth);
      patch.updateMatrix();
      shade.setMatrixAt(i, patch.matrix);
    }
    contact(0, 0, 0, 4.2, 1.94);
    legs.forEach(({ pivot, paw, offset }, i) => {
      const stride = travelled * 4.4 + offset;
      pivot.rotation.z = Math.sin(stride) * 0.3 * motion;
      const lift = 0.105 * motion * Math.max(0, -Math.cos(stride));
      const x = pivot.position.x + Math.sin(pivot.rotation.z) * 0.84,
        z = pivot.position.z;
      const y = ground(x, z) - bear.position.y + 0.09 + lift;
      const length = (pivot.position.y - y) / Math.cos(pivot.rotation.z);
      pivot.scale.y = length / 0.85;
      paw.position.set(0, -0.85, 0);
      paw.rotation.z = -pivot.rotation.z;
      contact(i + 1, x - 0.06, z, 1.02 - lift * 4, 0.76 - lift * 3);
    });
    shade.instanceMatrix.needsUpdate = true;
    const look =
      THREE.MathUtils.smoothstep(time, 0, 1.6) * (1 - THREE.MathUtils.smoothstep(time, 3.8, 6.6));
    head.rotation.y = -0.69 * look + 0.092 * Math.sin(time * 0.49);
    head.rotation.z =
      0.026 * look + 0.028 * Math.sin(time * 0.95) + 0.025 * Math.cos(travelled * 8.8) * motion;
    strands.quaternion.copy(head.quaternion);
  }
  update(0);
  return update;
}
