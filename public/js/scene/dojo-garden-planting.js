import { dojoRandom } from './dojo-surfaces.js';

// Leaves and undergrowth have real silhouettes, drawn in a handful of shared batches.
export function createGardenPlanting({ THREE, group, std, surfaces }) {
  const random = dojoRandom(1978);
  const branches = [],
    maples = [],
    greens = [],
    bamboo = [],
    nodes = [],
    ferns = [],
    moss = [];
  const up = new THREE.Vector3(0, 1, 0),
    dummy = new THREE.Object3D();
  function branch(a, b, radius, items = branches) {
    const from = new THREE.Vector3(...a),
      to = new THREE.Vector3(...b),
      direction = to.clone().sub(from);
    items.push({
      p: from.add(to).multiplyScalar(0.5).toArray(),
      s: [radius, direction.length(), radius],
      q: new THREE.Quaternion().setFromUnitVectors(up, direction.normalize()),
    });
  }
  function batch(name, geometry, material, items) {
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    mesh.name = name;
    items.forEach((item, index) => {
      dummy.position.set(...item.p);
      dummy.scale.set(...item.s);
      if (item.q) dummy.quaternion.copy(item.q);
      else dummy.rotation.set(...(item.r || [0, 0, 0]));
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      if (item.color !== undefined) mesh.setColorAt(index, new THREE.Color(item.color));
    });
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }
  function mapleLeaf(lobes) {
    const points = [0, 0, 0];
    // Keep fine lobes on the near maple. Distant leaves cover only a few pixels.
    const outline = [];
    for (let i = 0; i < lobes * 2; i++) {
      const a = -Math.PI * 0.9 + (i * Math.PI * 1.8) / (lobes * 2 - 1);
      const radius = i % 2 ? 0.48 : 1;
      outline.push([Math.sin(a) * radius, Math.cos(a) * radius + 0.42, i % 2 ? 0 : 0.05]);
    }
    const vertices = [];
    for (let i = 0; i < outline.length - 1; i++)
      vertices.push(...points, ...outline[i], ...outline[i + 1]);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.computeVertexNormals();
    return geometry;
  }
  function pointedLeaf() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [0, 0, 0, -0.2, 0.45, 0, 0, 1, 0.05, 0, 0, 0, 0, 1, 0.05, 0.2, 0.45, 0],
        3,
      ),
    );
    geometry.computeVertexNormals();
    return geometry;
  }
  function fern() {
    const vertices = [];
    for (let frond = 0; frond < 7; frond++) {
      const a = (frond * Math.PI * 2) / 7,
        dx = Math.cos(a),
        dz = Math.sin(a);
      for (let i = 1; i < 8; i++) {
        const t = i / 8,
          reach = t * 0.52,
          y = Math.sin(t * Math.PI * 0.85) * 0.36,
          width = (1 - t) * 0.13;
        for (const side of [-1, 1])
          vertices.push(
            dx * reach,
            y,
            dz * reach,
            dx * (reach + 0.09) - dz * width * side,
            y - 0.025,
            dz * (reach + 0.09) + dx * width * side,
            dx * (reach + 0.035),
            y + 0.012,
            dz * (reach + 0.035),
          );
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.computeVertexNormals();
    return geometry;
  }
  const treePositions = [
    [-7.3, -13.1, 3.5, 'maple'],
    [-3.15, -23.6, 4.1, 'maple'],
    [-8.65, -26.6, 4.4, 'maple'],
    [-5.4, -32.5, 5.3, 'maple'],
    [-9.6, -20.6, 4.8, 'green'],
    [-1.6, -28, 5.2, 'green'],
    [-9.8, -34.5, 6, 'green'],
    [-2, -37, 6.7, 'green'],
  ];
  // Individual maples grow from asymmetric forks. Leaves cluster around
  // fine twigs and shade each other lower down the crown.
  const autumn = [
    [0x9c3520, 0xdb5128, 0xf2892b, 0xb93317],
    [0xd48e37, 0xf4af44, 0xb65420, 0xce7d31],
    [0x952423, 0xbe3025, 0xab4430, 0xe27039],
    [0xac522f, 0xcb782c, 0xa6873d, 0xcba950],
  ];
  for (const [index, [x, z, height, type]] of treePositions.entries()) {
    const maple = type === 'maple';
    const palette = maple ? autumn[index] : [0x326047, 0x59753c, 0x859447, 0x385d35];
    const phase = random() * Math.PI * 2;
    const spread = height * (maple ? 0.355 : 0.25) * (0.85 + 0.45 * random());
    const lean = (index === 0 ? 0.71 : random() - 0.5) * height * 0.2;
    const trunk = [[x, -0.06, z]];
    for (let i = 1; i <= 5; i++) {
      const t = i / 5;
      const end = [
        x + lean * t + 0.24 * Math.sin(phase + 7 * t),
        height * t * 0.89,
        z + Math.sin(phase + 7 * t) * 0.18,
      ];
      branch(trunk[i - 1], end, height * (0.032 - 0.0049 * i));
      trunk.push(end);
    }
    for (let i = 0; i < 6; i++) {
      const a = i * 1.04 + phase;
      branch(
        [x, 0.32, z],
        [x + 0.42 * Math.cos(a), 0.018, z + 0.42 * Math.sin(a)],
        height * 0.0175,
      );
    }
    const count = maple ? 7 : 9;
    for (let crown = 0; crown < count; crown++) {
      const angle = crown * 2.4 + phase + random() * 0.36;
      const t = crown / (count - 1);
      const radius = spread * (0.77 + 0.45 * random()) * (1 - (maple ? 0.65 : 0.86) * t * t);
      const origin = trunk[2 + Math.floor(t * 2)];
      const dx = Math.cos(angle) * radius,
        dz = Math.sin(angle) * radius;
      const heightAt = height * (0.52 + 0.43 * t + 0.11 * random());
      const elbow = [
        origin[0] + dx * 0.55,
        origin[1] + 0.63 * (heightAt - origin[1]),
        origin[2] + dz * 0.55,
      ];
      const tip = [origin[0] + dx, heightAt, origin[2] + dz];
      branch(origin, elbow, height * 0.013);
      branch(elbow, tip, height * 0.007);
      for (let spray = 0; spray < 6; spray++) {
        const a = angle + (spray % 2 ? 1 : -1) * random() * 1.64;
        const r = spread * (0.15 + 0.32 * random());
        const from = spray < 2 ? elbow : tip;
        const target = [
          from[0] + r * Math.cos(a),
          from[1] + r * (random() - 0.3),
          from[2] + r * Math.sin(a),
        ];
        branch(from, target, height * 0.0025);
        const shade = palette[Math.floor(random() * palette.length)];
        for (let i = 0; i < (maple ? 48 : 32); i++) {
          const theta = random() * Math.PI * 2;
          const reach = Math.sqrt(random());
          const width = height * (maple ? 0.12 : 0.108);
          const level = random() - 0.5;
          const p = [
            target[0] + Math.cos(theta) * width * reach,
            target[1] + (level - 0.32 * reach) * width * 0.61,
            target[2] + Math.sin(theta) * width * reach,
          ];
          const size = (maple ? 0.054 : 0.082) + random() * 0.052;
          const color = new THREE.Color(
            random() < 0.66 ? shade : palette[Math.floor(random() * palette.length)],
          );
          color.multiplyScalar(0.76 + 0.23 * t + 0.33 * level + 0.21 * random());
          (maple ? maples : greens).push({
            p,
            s: [size, size * (maple ? 1 : 1.75), size],
            r: [Math.PI * 0.39 + random() * 1.93, random() * Math.PI * 2, theta],
            color,
          });
        }
      }
    }
  }
  // Bamboo groups frame the near basin and build a second, finer backdrop in the distance.
  for (const [cx, cz, count] of [
    [-8.5, -14.2, 13],
    [-2.4, -14.8, 9],
    [-8.9, -29.8, 18],
    [-2.8, -32, 16],
  ]) {
    for (let i = 0; i < count; i++) {
      const x = cx + (random() - 0.5) * 1.5,
        z = cz + (random() - 0.5) * 1.1,
        height = 2.6 + random() * 1.8;
      branch([x, 0, z], [x + 0.1, height, z], 0.028 + random() * 0.012, bamboo);
      for (let y = 0.4; y < height; y += 0.42)
        nodes.push({ p: [x + (0.1 * y) / height, y, z], s: [0.045, 0.023, 0.045] });
      for (let j = 0; j < 20; j++) {
        const y = height - 0.1 - random() * 1.7,
          side = j % 2 ? 1 : -1;
        const lx = x + side * (0.12 + random() * 0.38);
        greens.push({
          p: [lx, y, z + (random() - 0.5) * 0.4],
          s: [0.16, 0.26 + random() * 0.14, 0.16],
          r: [0.3, random() * Math.PI, side * 0.9],
          color: 0x647b46,
        });
      }
    }
  }
  function pathX(z) {
    return -5.7 + Math.sin((z + 10) * 0.38) * 0.65;
  }
  for (let i = 0; i < 680; i++) {
    const x = -10.1 + random() * 8.8,
      z = -10 - random() * 21;
    if (z > -13 && (x < -7.9 || x > -3.5)) continue;
    if (Math.abs(x - pathX(z)) < 0.7 || ((x + 4.6) / 2.7) ** 2 + ((z + 18.3) / 1.9) ** 2 < 1.1)
      continue;
    moss.push({
      p: [x, -0.035, z],
      s: [0.22 + random() * 0.5, 0.04 + random() * 0.05, 0.18 + random() * 0.4],
      r: [0, random() * 6.28, 0],
      color: [0x738055, 0x67784b, 0x566944][i % 3],
    });
    if (i % 3 === 0) {
      const size = 0.65 + random() * 0.6;
      ferns.push({
        p: [x, 0, z],
        s: [size, size, size],
        r: [0, random() * 6.28, 0],
        color: i % 2 ? 0x526d3e : 0x6f8149,
      });
    }
  }
  const bark = std({
    map: surfaces.darkWood.map,
    bumpMap: surfaces.darkWood.bumpMap,
    bumpScale: 0.008,
    color: 0x908b6d,
    roughness: 1,
  });
  batch('dojo-garden-branches', new THREE.CylinderGeometry(0.65, 1, 1, 7, 1, true), bark, branches);
  const leaves = std({ color: 0xffffff, roughness: 0.92, side: THREE.DoubleSide });
  batch(
    'dojo-garden-maple-leaves',
    mapleLeaf(7),
    leaves,
    maples.filter((item) => item.p[2] > -18),
  );
  batch(
    'dojo-garden-distant-maples',
    mapleLeaf(3),
    leaves,
    maples.filter((item) => item.p[2] <= -18),
  );
  batch('dojo-garden-green-leaves', pointedLeaf(), leaves, greens);
  batch(
    'dojo-garden-bamboo',
    new THREE.CylinderGeometry(0.85, 1, 1, 8),
    std({ color: 0x7d8955, roughness: 0.88, map: surfaces.wood.map }),
    bamboo,
  );
  batch(
    'dojo-garden-bamboo-nodes',
    new THREE.CylinderGeometry(1, 1, 1, 8),
    std({ color: 0x4b6240, roughness: 1 }),
    nodes,
  );
  batch('dojo-garden-ferns', fern(), leaves, ferns);
  batch(
    'dojo-garden-moss',
    new THREE.SphereGeometry(1, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2),
    std({ map: surfaces.moss.map, color: 0xffffff, roughness: 1 }),
    moss,
  );
  return { treeCount: treePositions.length, leafCount: maples.length + greens.length };
}

// Windswept pine on the kamiza. The longer pads extend away from the portrait.
export function addBonsai(THREE, parent, std) {
  const random = dojoRandom(918);
  const vertices = [],
    colors = [],
    up = new THREE.Vector3(0, 1, 0);
  function face(a, b, c, tint) {
    for (const point of [a, b, c]) {
      vertices.push(point.x, point.y, point.z);
      colors.push(tint.r, tint.g, tint.b);
    }
  }
  function limb(a, b, radius) {
    const axis = b.clone().sub(a).normalize();
    const u = axis
      .clone()
      .cross(Math.abs(axis.y) < 0.98 ? up : new THREE.Vector3(1, 0, 0))
      .normalize();
    const v = axis.clone().cross(u);
    function edge(i) {
      return u
        .clone()
        .multiplyScalar(Math.cos((i * Math.PI) / 4) * radius)
        .addScaledVector(v, Math.sin((i * Math.PI) / 4) * radius);
    }
    for (let i = 0; i < 8; i++) {
      const d = edge(i),
        e = edge(i + 1);
      const left = a.clone().add(d),
        right = a.clone().add(e),
        tip = b.clone().addScaledVector(d, 0.78);
      const bark = new THREE.Color(0x523925).multiplyScalar(0.78 + 0.46 * random());
      face(left, right, tip, bark);
      face(right, b.clone().addScaledVector(e, 0.78), tip, bark);
    }
  }
  const trunk = [
    [0, -0.013, 0],
    [0.022, 0.059, 0.006],
    [-0.046, 0.137, 0.018],
    [-0.034, 0.201, 0],
    [-0.091, 0.267, 0.015],
    [-0.077, 0.324, 0.019],
  ].map((p) => new THREE.Vector3(...p));
  for (let i = 1; i < trunk.length; i++) limb(trunk[i - 1], trunk[i], 0.027 - i * 0.004);
  for (const [joint, x, y, z, width] of [
    [2, -0.214, 0.118, 0.043, 0.115],
    [2, 0.045, 0.146, 0.067, 0.067],
    [3, -0.153, 0.215, -0.032, 0.099],
    [4, 0.01, 0.262, 0.015, 0.082],
    [4, -0.085, 0.325, 0.025, 0.096],
  ]) {
    const end = new THREE.Vector3(x, y, z);
    limb(trunk[joint], end, 0.008);
    for (let i = 0; i < 140; i++) {
      const a = i * 2.4,
        r = Math.sqrt(random());
      const base = end
        .clone()
        .addScaledVector(
          new THREE.Vector3(Math.cos(a), 0.24 * (1 - r), Math.sin(a) * 0.67),
          width * r,
        );
      const tip = base
        .clone()
        .add(new THREE.Vector3(0.021 * Math.cos(a), 0.018 + random() * 0.022, 0.015 * Math.sin(a)));
      const tint = new THREE.Color(0x4d762f).multiplyScalar(
        (1.21 - r * 0.46) * (0.86 + 0.4 * random()),
      );
      face(base.clone().addScalar(-0.011), base.clone().addScalar(0.011), tip, tint);
      face(
        base.clone().add(new THREE.Vector3(0.012, 0, -0.012)),
        base.clone().add(new THREE.Vector3(-0.012, 0, 0.012)),
        tip,
        tint,
      );
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const pine = new THREE.Mesh(
    geometry,
    std({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.92 }),
  );
  pine.name = 'dojo-kamiza-bonsai';
  pine.position.set(-1.23, 1.28, -8.7);
  parent.add(pine);
}
