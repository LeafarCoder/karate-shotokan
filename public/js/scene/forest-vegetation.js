// Layered woodland, with exposed trunks and real leaf silhouettes rather than
// solid canopy balls. Repeated vegetation is batched into instanced meshes.
export function forestPlantable(x, z, radius = 6.7) {
  const stream = -6.4 + Math.sin(x * 0.24) * 0.85 + Math.sin(x * 0.49) * 0.25;
  const path = 2.6 + Math.sin(((x - 5.8) / 0.65) * 0.18) * 2.1;
  return (
    Math.hypot(x, z - 1.6) > radius &&
    Math.abs(z - stream) > 1.7 &&
    !(x > 5 && x < 17 && Math.abs(z - path) < 1.0)
  );
}

function leafGeometry(THREE) {
  // Two folded faces keep the same pointed silhouette with a raised midrib.
  const points = [
    [0, 0, 0.04],
    [-0.24, 0.48, 0],
    [0, 1, 0.04],
    [0.24, 0.48, 0],
  ];
  const positions = [],
    colors = [];
  for (const index of [0, 1, 2, 0, 2, 3]) {
    positions.push(...points[index]);
    const shade = index === 0 || index === 2 ? 1 : 0.86;
    colors.push(shade, shade, shade);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

function needleGeometry(THREE) {
  const vertices = [];
  for (let i = 0; i < 9; i++) {
    const y = i * 0.08;
    for (const sign of [-1, 1]) {
      vertices.push(
        0,
        y,
        0,
        sign * (0.24 - i * 0.015),
        y + 0.15,
        0.018,
        sign * 0.02,
        y + 0.035,
        -0.012,
      );
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.computeVertexNormals();
  return g;
}

function fernGeometry(THREE) {
  const vertices = [];
  // Low arching fronds, each with paired tapered leaflets.
  for (let frond = 0; frond < 7; frond++) {
    const a = (frond * Math.PI * 2) / 7,
      dx = Math.cos(a),
      dz = Math.sin(a);
    for (let i = 1; i <= 9; i++) {
      const t = i / 10,
        reach = t * 0.68,
        y = 0.5 * Math.sin(t * Math.PI * 0.85),
        width = 0.14 * (1 - t);
      for (const side of [-1, 1]) {
        vertices.push(
          dx * reach,
          y,
          dz * reach,
          dx * (reach + 0.1) - dz * width * side,
          y - 0.025,
          dz * (reach + 0.1) + dx * width * side,
          dx * (reach + 0.04),
          y + 0.015,
          dz * (reach + 0.04),
        );
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.computeVertexNormals();
  return g;
}

function grassGeometry(THREE) {
  const vertices = [];
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4,
      dx = Math.cos(a),
      dz = Math.sin(a),
      h = 0.21 + (i % 3) * 0.06;
    vertices.push(
      -dz * 0.014,
      0,
      dx * 0.014,
      dz * 0.014,
      0,
      -dx * 0.014,
      dx * 0.11,
      h,
      dz * 0.11,
      dz * 0.014,
      0,
      -dx * 0.014,
      dx * 0.14,
      h * 0.78,
      dz * 0.14,
      dx * 0.11,
      h,
      dz * 0.11,
    );
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.computeVertexNormals();
  return g;
}

export function createForestVegetation({ THREE, envGroup, std, rng }) {
  const random = rng(411),
    dummy = new THREE.Object3D(),
    batches = new Map();
  const clock = { value: 0 };
  function wind(material) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.woodlandTime = clock;
      shader.vertexShader = 'uniform float woodlandTime;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        #ifdef USE_INSTANCING
          float phase=instanceMatrix[3].x*.7+instanceMatrix[3].z*.5;
          float bend=sin(woodlandTime*1.1+phase)*.045*position.y;
          transformed.x+=bend;
          transformed.z+=bend*.4;
        #endif
      `,
      );
    };
    material.customProgramCacheKey = () => 'woodland-leaf-breeze-v1';
    return material;
  }
  const leafGeometryCache = cached(leafGeometry),
    needleGeometryCache = cached(needleGeometry),
    fernGeometryCache = cached(fernGeometry),
    grassGeometryCache = cached(grassGeometry);
  const bark = std({ color: 0xffffff, roughness: 1 });
  const leaf = wind(
    std({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide, vertexColors: true }),
  );
  const needles = wind(std({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide }));
  const lowGreen = std({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide });
  const litter = std({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide, vertexColors: true });
  const cylinder = new THREE.CylinderGeometry(0.63, 1, 1, 7);
  function add(name, geometry, material, position, scale, rotation, color) {
    if (!batches.has(name)) batches.set(name, { geometry, material, entries: [] });
    dummy.position.copy(position);
    dummy.scale.set(...scale);
    dummy.rotation.set(...rotation);
    dummy.updateMatrix();
    batches.get(name).entries.push({ matrix: dummy.matrix.clone(), color: new THREE.Color(color) });
  }
  function limb(a, b, radius, color = 0x665342) {
    const axis = new THREE.Vector3().subVectors(b, a);
    dummy.position.copy(a).add(b).multiplyScalar(0.5);
    dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize());
    dummy.scale.set(radius, axis.length(), radius);
    dummy.updateMatrix();
    if (!batches.has('forest-branches'))
      batches.set('forest-branches', { geometry: cylinder, material: bark, entries: [] });
    batches
      .get('forest-branches')
      .entries.push({ matrix: dummy.matrix.clone(), color: new THREE.Color(color) });
  }
  const green = [0x426746, 0x537546, 0x63814d, 0x385c40, 0x70874d];
  const trees = [];
  for (let i = 0; i < 48; i++) {
    let x, z;
    do {
      const a = random() * Math.PI * 2,
        d = 10 + random() * 27;
      x = Math.cos(a) * d;
      z = 1.6 + Math.sin(a) * d;
    } while (!forestPlantable(x, z, 9));
    trees.push({ x, z, height: 5.5 + random() * 3.5, kind: i % 6 === 0 ? 'pine' : 'broadleaf' });
  }
  // A handful of nearer trees establish scale without enclosing the clearing.
  trees.push(
    { x: -10, z: -10, height: 6.7, kind: 'flower' },
    { x: 11, z: -10, height: 7.3, kind: 'broadleaf' },
    { x: -11, z: 8, height: 7.5, kind: 'broadleaf' },
  );
  for (const tree of trees) {
    const { x, z, height: h, kind } = tree,
      lean = (random() - 0.5) * 1.4;
    const trunkPoints = [
      new THREE.Vector3(x, 0, z),
      new THREE.Vector3(x + lean * 0.2, h * 0.33, z + 0.08),
      new THREE.Vector3(x + lean * 0.7, h * 0.6, z - 0.1),
      new THREE.Vector3(x + lean, h * 0.9, z + 0.08),
    ];
    for (let j = 0; j < 3; j++)
      limb(
        trunkPoints[j],
        trunkPoints[j + 1],
        (0.25 - j * 0.062) * (h / 8),
        j % 2 ? 0x74624c : 0x5b4b3b,
      );
    // Root flares keep the stem visually connected to the forest floor.
    for (let j = 0; j < 3; j++) {
      const a = j * 2.1 + random();
      limb(
        new THREE.Vector3(x + Math.cos(a) * 0.5, 0.015, z + Math.sin(a) * 0.5),
        new THREE.Vector3(x, 0.48, z),
        0.11,
      );
    }
    if (kind === 'pine') {
      for (let tier = 0; tier < 5; tier++) {
        const y = h * (0.43 + tier * 0.105),
          radius = (2.25 - tier * 0.32) * (h / 8);
        for (let branch = 0; branch < 6; branch++) {
          const a = (branch * Math.PI) / 3 + tier * 0.65;
          const start = new THREE.Vector3(x + lean * 0.6, y, z),
            end = new THREE.Vector3(x + Math.cos(a) * radius, y + 0.25, z + Math.sin(a) * radius);
          limb(start, end, 0.045 * (1 - tier * 0.12));
          for (let spray = 0; spray < 14; spray++) {
            const t = 0.25 + random() * 0.8,
              spread = (random() - 0.5) * 0.65;
            const p = start.clone().lerp(end, t);
            p.x += Math.sin(a) * spread;
            p.z -= Math.cos(a) * spread;
            p.y += (random() - 0.5) * 0.18;
            add(
              'forest-pine-boughs',
              needleGeometryCache(),
              needles,
              p,
              [0.9, 0.95, 1],
              [-Math.PI / 2 + (random() - 0.5) * 0.5, a + (random() - 0.5), 0],
              0x345944,
            );
          }
        }
      }
    } else {
      for (let crown = 0; crown < 7; crown++) {
        const a = crown * 2.4 + random() * 0.5,
          radius = crown === 6 ? 0.35 : 1.1 + random() * 0.6;
        const center = new THREE.Vector3(
          x + lean + Math.cos(a) * radius,
          h * ([0.48, 0.65, 0.82, 0.7, 0.9, 0.56, 0.74][crown] + random() * 0.06),
          z + Math.sin(a) * radius,
        );
        const start = trunkPoints[(crown % 2) + 1];
        limb(start, center, 0.055 + random() * 0.025);
        for (let fork = 0; fork < 3; fork++) {
          const end = center
            .clone()
            .add(
              new THREE.Vector3(
                (random() - 0.5) * 1.4,
                0.15 + random() * 0.65,
                (random() - 0.5) * 1.4,
              ),
            );
          limb(center, end, 0.022);
        }
        for (let n = 0; n < 200; n++) {
          const az = random() * Math.PI * 2,
            r = Math.sqrt(random()),
            lift = (random() - 0.5) * 1.4;
          const p = center
            .clone()
            .add(new THREE.Vector3(Math.cos(az) * r * 1.05, lift, Math.sin(az) * r * 0.9));
          const size = 0.18 + random() * 0.16;
          add(
            'forest-leaves',
            leafGeometryCache(),
            leaf,
            p,
            [size, size, size],
            [-Math.PI / 2 + (random() - 0.5) * 1.8, random() * Math.PI * 2, random() * Math.PI * 2],
            kind === 'flower' ? (n % 4 ? 0xc99fa7 : 0x66805a) : green[(crown + n) % green.length],
          );
        }
      }
    }
  }
  // Ground cover stays low, clustered and discontinuous, leaving visible soil.
  const clusters = [
    [-8, 4],
    [8, 7],
    [-12, -11],
    [13, -11],
    [-16, 9],
    [17, 3],
    [-10, 14],
    [9, 16],
  ];
  for (let i = 0; i < 360; i++) {
    const anchor = clusters[i % clusters.length],
      a = random() * Math.PI * 2,
      d = Math.sqrt(random()) * 3.1;
    const x = anchor[0] + Math.cos(a) * d,
      z = anchor[1] + Math.sin(a) * d;
    if (!forestPlantable(x, z)) continue;
    const fern = i % 4 === 0,
      size = fern ? 0.45 + random() * 0.5 : 0.65 + random() * 0.9;
    add(
      fern ? 'woodland-ferns' : 'woodland-grasses',
      fern ? fernGeometryCache() : grassGeometryCache(),
      lowGreen,
      new THREE.Vector3(x, 0.012, z),
      [size, size, size],
      [0, random() * Math.PI * 2, 0],
      green[i % green.length],
    );
  }
  for (let i = 0; i < 650; i++) {
    const a = random() * Math.PI * 2,
      d = 7 + random() * 18,
      x = Math.cos(a) * d,
      z = 1.6 + Math.sin(a) * d;
    if (!forestPlantable(x, z)) continue;
    const size = 0.05 + random() * 0.1;
    add(
      'woodland-leaf-litter',
      leafGeometryCache(),
      litter,
      new THREE.Vector3(x, 0.009, z),
      [size, size, size],
      [-Math.PI / 2, 0, random() * Math.PI * 2],
      [0x837048, 0x9a8151, 0x695f3f][i % 3],
    );
  }
  for (const [name, batch] of batches) {
    const mesh = new THREE.InstancedMesh(batch.geometry, batch.material, batch.entries.length);
    mesh.name = name;
    batch.entries.forEach((entry, i) => {
      mesh.setMatrixAt(i, entry.matrix);
      mesh.setColorAt(i, entry.color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.receiveShadow = true;
    // The tight actor shadow map does not reach these distant trees.
    mesh.castShadow = false;
    envGroup.add(mesh);
    mesh.userData.vegetationLayer = name;
  }
  function cached(factory) {
    let geometry;
    return () => (geometry ??= factory(THREE));
  }
  return (dt) => {
    clock.value += dt;
  };
}
