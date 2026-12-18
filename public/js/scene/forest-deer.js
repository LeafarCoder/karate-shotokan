import { glades } from './forest-layout.js';
import { softShadows } from './training-light.js';
import { detailGeometry } from './detail-geometry.js';

// Bind-space coat coordinates stay attached during grazing. One tiny mipmapped
// tile gives both flanks fine hair, a dark saddle and broken rows of pale spots.
function summerCoat(THREE, random) {
  const w = 256,
    h = 256,
    pixels = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const k = 4 * (y * w + x);
      const hair =
        13 * (random() - 0.5) + 4 * Math.sin(x * 0.53 + y * 1.72 + 3 * Math.sin(x * 0.04));
      const base = 181 + hair - 24 * Math.exp(-(((y - 109) / 4) ** 2));
      pixels.set([base, base, base, 255], k);
    }
  for (let row = 0; row < 4; row++) {
    for (let j = 0; j < 12; j++) {
      if (random() < 0.18) continue;
      const px = 16 + j * 14 + Math.floor(random() * 8),
        py = 101 - row * 6 + Math.round(Math.sin(j * 0.55) * 2 + random() * 2);
      const r = 1.1 + random() * 1.25;
      for (let dy = -3; dy <= 3; dy++)
        for (let dx = -4; dx <= 4; dx++) {
          const k = 4 * ((py + dy) * w + px + dx);
          const strength = 1 - THREE.MathUtils.smoothstep(Math.hypot(dx * 0.63, dy), 0.25 * r, r);
          for (let channel = 0; channel < 3; channel++)
            pixels[k + channel] += strength * (channel === 0 ? 37 : 63);
        }
    }
  }
  const map = new THREE.DataTexture(pixels, w, h);
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

// Each animal is one skinned draw. Cross sections describe the rib cage,
// haunch, throat, muzzle and joints. Local forward is +X.
function deerModel(THREE, stag, map) {
  const batch = detailGeometry(THREE),
    bones = [],
    indices = [],
    weights = [];
  const tawny = stag ? 0x995733 : 0xb67948,
    cream = 0xf0dcbb,
    umber = 0x663e29,
    coal = 0x211c1a;
  function joint(name, x = 0, y = 0, z = 0, parent) {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    if (parent) parent.add(b);
    bones.push(b);
    return b;
  }
  const body = joint('rib-cage');
  const neck = joint('neck', 0.348, 0.865, 0, body);
  const pitch = 0.95,
    length = 0.64;
  const head = joint('head', length * Math.cos(pitch), length * Math.sin(pitch), 0, neck);
  const skull = new THREE.Vector3().addVectors(neck.position, head.position);
  const ears = [],
    legs = [];
  function part(geometry, color, bone, blend) {
    batch.add(geometry, color);
    for (let i = 0; i < geometry.attributes.position.count; i++) {
      const [a, b = a, w = 0] = blend ? blend(i) : [bone];
      indices.push(bones.indexOf(a), bones.indexOf(b), 0, 0);
      weights.push(1 - w, w, 0, 0);
    }
  }
  const paint = [];
  function profile(rings, n, bone, { vertical = false, tilt = 0, origin, blend } = {}) {
    const geo = new THREE.BufferGeometry(),
      p = [],
      faces = [];
    const start = indices.length / 4;
    for (let i = 0; i < rings.length; i++) {
      const [x, y, z, depth, width, color] = rings[i];
      for (let j = 0; j < n; j++) {
        const angle = (2 * Math.PI * j) / n,
          c = Math.cos(angle);
        p.push(
          x + (vertical ? depth * c : 0),
          y + (vertical ? 0 : depth * c),
          z + width * Math.sin(angle),
        );
        paint[start + i * n + j] = typeof color === 'function' ? color(c, j) : color;
        if (!i) continue;
        const a = (i - 1) * n + j,
          b = (i - 1) * n + ((j + 1) % n);
        faces.push(a, b, a + n, b, b + n, a + n);
      }
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    geo.setIndex(faces);
    if (tilt) geo.rotateZ(tilt);
    if (origin) geo.translate(origin.x, origin.y, origin.z);
    geo.computeVertexNormals();
    part(geo, 0xffffff, bone, blend ? (i) => blend(Math.floor(i / n)) : null);
  }
  const coat = (c) => (c < -0.8 ? cream : c < -0.54 ? 0xd39b69 : c > 0.86 ? 0x80472a : tawny);
  profile(
    [
      [-0.608, 0.88, 0, 0.005, 0.006, cream],
      [-0.568, 0.863, 0, 0.131, 0.118, cream],
      [-0.506, 0.861, 0, 0.182, 0.164, (c) => (c > 0.65 ? umber : c > 0.1 ? cream : tawny)],
      [-0.386, 0.858, 0, 0.219, 0.184, coat],
      [-0.242, 0.845, 0, 0.193, 0.162, coat],
      [-0.112, 0.816, 0, 0.196, 0.168, coat],
      [0.075, 0.813, 0, 0.214, 0.193, coat],
      [0.236, 0.82, 0, 0.236, 0.186, coat],
      [0.345, 0.822, 0, 0.24, 0.164, coat],
      [0.426, 0.83, 0, 0.202, 0.135, coat],
      [0.502, 0.845, 0, 0.126, 0.092, tawny],
      [0.539, 0.853, 0, 0.012, 0.012, tawny],
    ],
    16,
    body,
  );
  const throat = (c) => (c < -0.68 ? 0xd6ac80 : c > 0.49 ? umber : stag ? 0x855032 : tawny);
  profile(
    [
      [-0.08, 0, 0, 0.121, 0.11, tawny],
      [0.062, 0, 0, 0.16, 0.134, tawny],
      [0.19, 0.007, 0, 0.141, 0.117, throat],
      [0.343, 0.02, 0, 0.116, 0.095, throat],
      [0.5, 0.018, 0, 0.092, 0.078, throat],
      [0.61, 0.013, 0, 0.089, 0.073, throat],
      [0.677, 0.008, 0, 0.055, 0.05, throat],
    ],
    12,
    neck,
    {
      origin: neck.position,
      tilt: pitch,
      blend: (i) => [body, neck, [0, 0.33, 0.79, 1, 1, 1, 1][i]],
    },
  );
  profile(
    [
      [-0.089, 0, 0, 0.007, 0.006, umber],
      [-0.043, 0.006, 0, 0.086, 0.074, umber],
      [0.036, 0, 0, 0.116, 0.095, tawny],
      [0.107, 0.001, 0, 0.11, 0.087, (c) => (c < -0.66 ? cream : tawny)],
      [0.168, 0.003, 0, 0.073, 0.065, (c) => (c < -0.43 ? cream : 0x9b5b36)],
      [0.247, -0.004, 0, 0.052, 0.054, (c) => (c < -0.43 ? cream : 0x8c512c)],
      [0.288, -0.005, 0, 0.045, 0.045, 0x684330],
      [0.303, 0.003, 0, 0.031, 0.042, coal],
      [0.317, 0.007, 0, 0.009, 0.019, coal],
    ],
    12,
    head,
    { origin: skull },
  );
  function oval(bone, origin, x, y, z, w, h, d, color, angle = 0) {
    part(
      new THREE.SphereGeometry(1, 8, 6)
        .scale(w, h, d)
        .rotateZ(angle)
        .translate(origin.x + x, origin.y + y, origin.z + z),
      color,
      bone,
    );
  }
  const tail = joint('tail', -0.528, 0.993, 0, body);
  oval(tail, tail.position, -0.047, -0.057, 0, 0.109, 0.04, 0.046, cream, 0.86);
  oval(tail, tail.position, -0.061, -0.044, 0, 0.098, 0.029, 0.035, umber, 0.86);
  for (const side of [-1, 1]) {
    oval(head, skull, 0.121, 0.011, 0.078 * side, 0.036, 0.019, 0.012, 0xd4a87a, 0.24);
    oval(head, skull, 0.117, 0.018, 0.087 * side, 0.025, 0.017, 0.012, coal, 0.19);
    oval(head, skull, 0.124, 0.025, 0.099 * side, 0.003, 0.003, 0.002, 0xf3e7d0);
    oval(head, skull, 0.263, -0.029, 0.041 * side, 0.044, 0.004, 0.008, umber);
    const ear = joint('ear', -0.012, 0.067, side * 0.057, head);
    ears.push(ear);
    const earBase = new THREE.Vector3().addVectors(skull, ear.position);
    profile(
      [
        [0, 0, 0, 0.012, 0.022, umber],
        [0.068, 0, 0, 0.027, 0.049, (c) => (c < -0.7 ? cream : tawny)],
        [0.134, 0, 0, 0.024, 0.044, (c) => (c < -0.7 ? cream : umber)],
        [0.209, 0, 0, 0.002, 0.003, coal],
      ],
      8,
      ear,
      { origin: earBase, tilt: 1.88 },
    );
    if (stag) {
      const tine = (a, b, r1, r2) => {
        const from = new THREE.Vector3(...a),
          to = new THREE.Vector3(...b);
        const direction = to.clone().sub(from);
        const mid = from.add(to).multiplyScalar(0.5);
        const q = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          direction.clone().normalize(),
        );
        part(
          new THREE.CylinderGeometry(r2, r1, direction.length(), 6)
            .applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q))
            .translate(mid.x - 0.055, mid.y - 0.084, mid.z)
            .rotateZ(0.285)
            .translate(skull.x + 0.055, skull.y + 0.084, skull.z),
          r2 < 0.006 ? 0xc2a57a : 0x92704b,
          head,
        );
      };
      const a = [0.055, 0.084, 0.049 * side],
        b = [0.006, 0.207, 0.118 * side],
        c = [-0.125, 0.331, 0.197 * side],
        d = [-0.21, 0.465, 0.229 * side];
      tine(a, b, 0.023, 0.019);
      tine(b, c, 0.021, 0.016);
      tine(c, d, 0.017, 0.011);
      tine(d, [-0.271, 0.609, 0.253 * side], 0.012, 0.002);
      tine(b, [0.096, 0.339, 0.133 * side], 0.014, 0.002);
      tine(c, [-0.102, 0.494, 0.179 * side], 0.013, 0.002);
      tine(d, [-0.143, 0.58, 0.21 * side], 0.011, 0.002);
    }
    for (const front of [true, false]) {
      const z = side * 0.105;
      const upper = joint('upper-leg', 0, 0, 0, body),
        knee = joint('knee', 0, 0, 0, body),
        foot = joint('hoof', 0, 0, 0, body);
      legs.push({ front, side, upper, knee, foot });
      const rows = front
        ? [
            [0.313, 0.984, 0.046, 0.039],
            [0.337, 0.87, 0.115, 0.071],
            [0.338, 0.718, 0.097, 0.063],
            [0.309, 0.605, 0.057, 0.044],
            [0.344, 0.475, 0.034, 0.029],
            [0.363, 0.375, 0.036, 0.03],
            [0.366, 0.316, 0.025, 0.022],
            [0.371, 0.156, 0.019, 0.018],
            [0.369, 0.097, 0.026, 0.022],
            [0.392, 0.053, 0.025, 0.023],
          ]
        : [
            [-0.391, 0.992, 0.068, 0.04],
            [-0.404, 0.86, 0.148, 0.083],
            [-0.4, 0.719, 0.134, 0.078],
            [-0.341, 0.594, 0.095, 0.064],
            [-0.398, 0.483, 0.064, 0.043],
            [-0.478, 0.347, 0.045, 0.034],
            [-0.472, 0.299, 0.028, 0.021],
            [-0.451, 0.154, 0.019, 0.018],
            [-0.453, 0.103, 0.025, 0.023],
            [-0.432, 0.053, 0.024, 0.023],
          ];
      profile(
        rows.map(([x, y, d, w], i) => [x, y, z, d, w, i < 4 ? tawny : i < 6 ? 0x95623c : 0x61442d]),
        8,
        upper,
        {
          vertical: true,
          blend: (i) => {
            if (i < 4) return [body, upper, [0, 0.14, 0.53, 1][i]];
            if (i < 6) return [upper, knee, i === 4 ? 0.5 : 1];
            return [knee, foot, [0.16, 0.78, 1, 1][i - 6]];
          },
        },
      );
      const x = front ? 0.41 : -0.416;
      profile(
        [
          [x - 0.012, 0.075, z, 0.018, 0.018, umber],
          [x, 0.043, z, 0.044, 0.028, coal],
          [x + 0.009, 0.004, z, 0.051, 0.029, coal],
          [x + 0.009, 0, z, 0.003, 0.003, coal],
        ],
        8,
        foot,
        { vertical: true },
      );
    }
  }
  const geo = batch.finish(),
    color = new THREE.Color();
  paint.forEach((v, i) => {
    color.set(v);
    geo.attributes.color.setXYZ(i, color.r, color.g, color.b);
  });
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  // Blend the upper limb normals into the flank where their surfaces meet.
  const { position, normal, uv } = geo.attributes;
  const n = new THREE.Vector3(),
    flank = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    uv.setXY(i, (x + 0.61) / 1.44, y / 2.56);
    const influence =
      THREE.MathUtils.smoothstep(y, 0.65, 0.78) * (1 - THREE.MathUtils.smoothstep(y, 0.99, 1.08));
    if (influence && Math.abs(z) > 0.055) {
      flank.set(x * 0.23, (y - 0.84) * 0.84, z * 1.67).normalize();
      n.fromBufferAttribute(normal, i)
        .lerp(flank, 0.86 * influence)
        .normalize();
      normal.setXYZ(i, n.x, n.y, n.z);
    }
  }
  const material = new THREE.MeshStandardMaterial({
    skinning: true,
    vertexColors: true,
    roughness: 1,
    map,
  });
  material.color.setScalar(1.407);
  const mesh = new THREE.SkinnedMesh(geo, material);
  mesh.name = stag ? 'sika-stag' : 'sika-doe';
  mesh.add(body);
  mesh.bind(new THREE.Skeleton(bones));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.92, 0), 1.63);
  mesh.frustumCulled = true;
  return { mesh, neck, head, tail, ears, legs };
}

function animateDeer(THREE, animal, index, random, shade) {
  const { mesh, neck, head, tail, ears, legs } = animal;
  const [cx, cz] = glades[index],
    scale = index ? 0.88 : 1;
  mesh.scale.setScalar(scale);
  const patch = new THREE.Object3D();
  const smooth = (t) => THREE.MathUtils.smoothstep(t, 0, 1);
  let phase = index ? 'graze' : 'look',
    duration = index ? 4.7 : 2.1,
    elapsed = 0;
  let time = 0,
    angle = index ? 1.39 : -1.64,
    stride = 0,
    speed = 0.45;
  const reach = 1.65;
  // A slow meander changes the next circuit and the slope of each bend.
  const depthSlope = () => 0.74 * Math.cos(angle) + 0.144 * Math.cos(angle * 1.6);
  const radius = () => Math.hypot(reach * Math.sin(angle), depthSlope());
  const next = { graze: 'raise', raise: 'look', look: 'walk', walk: 'lower', lower: 'graze' };
  function transition() {
    phase = next[phase];
    elapsed = 0;
    duration = {
      walk: 2.1 + 3.1 * random(),
      graze: 4 + random() * 5,
      look: 1.75 + random() * 3,
      raise: 1.04,
      lower: 1.32,
    }[phase];
    if (phase === 'walk') speed = 0.36 + 0.24 * random();
  }
  function step(dt) {
    const u = (elapsed + 0.5 * dt) / duration;
    if (phase === 'walk') {
      const v = speed * smooth(u * 5) * smooth((1 - u) * 5);
      const distance = v * dt;
      angle += distance / radius();
      stride += distance / (0.79 * scale);
    }
    elapsed += dt;
    time += dt;
  }
  return (delta) => {
    while (delta > 0) {
      const dt = Math.min(delta, duration - elapsed, 0.08);
      step(dt);
      delta -= dt;
      if (elapsed >= duration - 1e-8) transition();
    }
    const t = time + index * 2.39,
      u = elapsed / duration;
    const graze =
      phase === 'graze' ? 1 : phase === 'raise' ? 1 - smooth(u) : phase === 'lower' ? smooth(u) : 0;
    const walk = phase === 'walk' ? smooth(u * 5) * smooth((1 - u) * 5) : 0;
    const yaw = Math.atan2(-depthSlope(), -reach * Math.sin(angle));
    mesh.position.set(
      cx + reach * Math.cos(angle),
      0,
      cz + 0.74 * Math.sin(angle) + 0.09 * Math.sin(angle * 1.6),
    );
    mesh.rotation.y = yaw;
    // The neck swings from the chest. Counter-rotate the skull so the nose
    // just skims the grass and the ears stay alert above a raised head.
    neck.rotation.z =
      -1.944 * graze +
      (0.027 * Math.sin(2.2 * t) + 0.019 * Math.sin(5.1 * t)) * (1 - 0.45 * graze) +
      walk * 0.034 * Math.cos(stride * Math.PI * 4);
    head.rotation.order = 'ZYX';
    head.rotation.z = -0.367 + 0.061 * Math.sin(1.13 * t) - 0.75 * graze - neck.rotation.z;
    head.rotation.y = (0.29 * Math.sin(t * 0.81) - 0.14 * Math.sin(t * 1.72)) * (1 - 0.72 * graze);
    head.rotation.x = 0.038 * Math.sin(t * 1.41);
    for (let i = 0; i < 2; i++)
      ears[i].rotation.x =
        (i === 0 ? -1 : 1) *
        (0.77 + 0.24 * Math.sin(t * 1.76 + i) + 0.39 * Math.max(0, Math.sin(t * 4.6 + i)) ** 14);
    tail.rotation.z = -0.48 * Math.max(0, Math.sin(t * 1.63)) ** 16;
    const curvature = (reach * 0.74) / radius() ** 3;
    for (const { front, side, knee, upper, foot } of legs) {
      const cycle = (stride + (front ? 0.24 : 0) + (side > 0 ? 0.5 : 0)) % 1;
      const lift = cycle < 0.63 ? 0 : Math.sin((Math.PI * (cycle - 0.63)) / 0.37);
      const offset =
        cycle < 0.63 ? 0.249 - cycle * 0.79 : -0.249 + 0.498 * smooth((cycle - 0.63) / 0.37);
      const x =
        walk * offset +
        side * (front ? 0.076 : -0.046) * (1 - walk) +
        graze * (front ? 0.064 : -0.029);
      // Offset inside and outside strides on bends as each hoof plants.
      const turn = walk * offset * Math.min(1.05, curvature);
      const spread = (front ? 0.37 : -0.43) * Math.sin(turn);
      foot.position.set(x - side * 0.105 * Math.sin(turn), walk * lift * 0.106, spread);
      knee.position.set(
        x * 0.57 + walk * lift * (front ? 0.094 : -0.06),
        walk * lift * 0.064,
        0.63 * spread,
      );
      upper.position.set(x * 0.26 + walk * lift * 0.029, walk * lift * 0.027, 0.26 * spread);
    }
    patch.position.copy(mesh.position);
    patch.position.y = 0.012;
    patch.rotation.y = yaw;
    patch.scale.set(2.7 * scale, 1, 1.21 * scale);
    patch.updateMatrix();
    shade.setMatrixAt(index, patch.matrix);
  };
}

export function forestDeer(THREE, group, rng) {
  const shade = softShadows(THREE, glades.length);
  shade.name = 'deer-shadows';
  shade.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(shade);
  const map = summerCoat(THREE, rng(488));
  const motions = glades.map((_, i) => {
    const animal = deerModel(THREE, i === 0, map);
    group.add(animal.mesh);
    return animateDeer(THREE, animal, i, rng(238 + i), shade);
  });
  function update(dt) {
    for (const animate of motions) animate(dt);
    shade.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return update;
}
