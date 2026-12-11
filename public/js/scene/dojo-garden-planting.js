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
  function mapleLeaf() {
    const points = [0, 0, 0];
    // Seven pointed lobes with recessed valleys; a shallow fold catches the garden light.
    const outline = [];
    for (let i = 0; i < 14; i++) {
      const a = -Math.PI * 0.9 + (i * Math.PI * 1.8) / 13;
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
  for (const [x, z, height, type] of treePositions) {
    const bend = 0.2 + random() * 0.3;
    branch([x, -0.02, z], [x + bend, height * 0.6, z - 0.12], height * 0.025);
    branch([x + bend, height * 0.6, z - 0.12], [x + 0.1, height * 0.91, z - 0.25], height * 0.014);
    for (let crown = 0; crown < 5; crown++) {
      const angle = crown * 2.4,
        radius = crown === 4 ? 0.25 : height * 0.3;
      const cx = x + Math.cos(angle) * radius,
        cy = height * (0.66 + crown * 0.055),
        cz = z + Math.sin(angle) * radius;
      branch([x + bend * 0.6, height * 0.48, z], [cx, cy, cz], height * 0.012);
      branch([cx, cy, cz], [cx + 0.25, cy + 0.25, cz - 0.18], height * 0.005);
      for (let i = 0; i < (type === 'maple' ? 280 : 230); i++) {
        const theta = random() * Math.PI * 2,
          t = random() * 2 - 1,
          radial = Math.cbrt(random());
        const spread = height * 0.23;
        const p = [
          cx + Math.cos(theta) * Math.sqrt(1 - t * t) * spread * radial,
          cy + t * spread * 0.32 * radial,
          cz + Math.sin(theta) * Math.sqrt(1 - t * t) * spread * radial,
        ];
        const size = 0.075 + random() * 0.07;
        (type === 'maple' ? maples : greens).push({
          p,
          s: [size, size * (type === 'maple' ? 1 : 2), size],
          r: [random() * Math.PI, random() * Math.PI * 2, random() * Math.PI],
          color:
            type === 'maple'
              ? [0x9b5137, 0xb36a43, 0x844a35, 0x997345][Math.floor(random() * 4)]
              : [0x456442, 0x5d754b, 0x708052][Math.floor(random() * 3)],
        });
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
  batch('dojo-garden-branches', new THREE.CylinderGeometry(0.65, 1, 1, 8), bark, branches);
  const leaves = std({ color: 0xffffff, roughness: 0.92, side: THREE.DoubleSide });
  batch('dojo-garden-maple-leaves', mapleLeaf(), leaves, maples);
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
    new THREE.DodecahedronGeometry(1, 1),
    std({ map: surfaces.moss.map, color: 0xffffff, roughness: 1 }),
    moss,
  );
  return { treeCount: treePositions.length, leafCount: maples.length + greens.length };
}
