import { natureStreamCenter } from './outdoor-water.js';

// Layered woodland, with exposed trunks and real leaf silhouettes rather than
// solid canopy balls. Repeated vegetation is batched into instanced meshes.
export function forestPlantable(x, z, radius = 5.8) {
  const stream = natureStreamCenter(x);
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

// Five cupped petals around a warm centre: Ōshima cherry (Prunus speciosa).
function cherryBlossomGeometry(THREE) {
  const positions = [],
    colors = [];
  for (let petal = 0; petal < 5; petal++) {
    const angle = (petal * Math.PI * 2) / 5;
    const points = [
      [0, 0, 0],
      [-0.28, 0.6, 0.1],
      [-0.18, 0.96, 0.18],
      [0.18, 0.96, 0.18],
      [0.28, 0.6, 0.1],
    ];
    for (const index of [0, 1, 2, 0, 2, 3, 0, 3, 4]) {
      const [x, y, z] = points[index];
      positions.push(
        x * Math.cos(angle) - y * Math.sin(angle),
        x * Math.sin(angle) + y * Math.cos(angle),
        z,
      );
      colors.push(...(index === 0 ? [0.8, 0.65, 0.36] : [1, 0.99, 0.96]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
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

function rosetteGeometry(THREE) {
  const vertices = [];
  for (let leaf = 0; leaf < 8; leaf++) {
    const a = leaf * 2.4,
      dx = Math.cos(a),
      dz = Math.sin(a);
    const sections = [
      [0, 0, 0],
      [0.15, 0.17, 0.055],
      [0.31, 0.23, 0.065],
      [0.47, 0.15, 0],
    ];
    for (let i = 0; i < sections.length - 1; i++) {
      const [r, y, w] = sections[i],
        [nr, ny, nw] = sections[i + 1];
      const points = [
        [dx * r - dz * w, y, dz * r + dx * w],
        [dx * r + dz * w, y, dz * r - dx * w],
        [dx * nr - dz * nw, ny, dz * nr + dx * nw],
        [dx * nr + dz * nw, ny, dz * nr - dx * nw],
      ];
      for (const index of [0, 1, 2, 1, 3, 2]) vertices.push(...points[index]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.computeVertexNormals();
  return g;
}
function mossGeometry(THREE) {
  const vertices = [];
  for (let i = 0; i < 14; i++) {
    const a = (i * Math.PI * 2) / 14,
      b = ((i + 1) * Math.PI * 2) / 14;
    const r = 0.8 + Math.sin(i * 1.7) * 0.15,
      nr = 0.8 + Math.sin((i + 1) * 1.7) * 0.15;
    vertices.push(
      0,
      0.035,
      0,
      Math.cos(a) * r,
      0,
      Math.sin(a) * r,
      Math.cos(b) * nr,
      0,
      Math.sin(b) * nr,
    );
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.computeVertexNormals();
  return g;
}

export function createForestVegetation({ THREE, envGroup, std, rng }) {
  const random = rng(411),
    blossomRandom = rng(905),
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
    blossomGeometryCache = cached(cherryBlossomGeometry),
    needleGeometryCache = cached(needleGeometry),
    fernGeometryCache = cached(fernGeometry),
    grassGeometryCache = cached(grassGeometry),
    rosetteGeometryCache = cached(rosetteGeometry),
    mossGeometryCache = cached(mossGeometry);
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
  for (let i = 0; i < 96; i++) {
    let x, z;
    do {
      const a = i * 2.399963 + random() * 0.45,
        d = i % 3 === 0 ? 25 + random() * 25 : 9.5 + random() * 13;
      x = Math.cos(a) * d;
      z = 1.6 + Math.sin(a) * d;
    } while (!forestPlantable(x, z, 9));
    trees.push({ x, z, height: 5.5 + random() * 3.5, kind: i % 7 === 0 ? 'pine' : 'broadleaf' });
  }
  // A handful of nearer trees establish scale without enclosing the clearing.
  trees.push(
    { x: -10, z: -10, height: 6.7, kind: 'oshima-cherry' },
    { x: 11, z: -10, height: 7.3, kind: 'oshima-cherry' },
    { x: -11, z: 8, height: 7.5, kind: 'oshima-cherry' },
  );
  for (const tree of trees) {
    const { x, z, height: h, kind } = tree,
      distant = Math.hypot(x, z - 1.6) > 24,
      baseLeafColor = new THREE.Color(green[Math.floor(random() * green.length)]),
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
        0.25 * 0.63 ** j * (h / 8),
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
          h * ([0.4, 0.58, 0.76, 0.62, 0.9, 0.5, 0.7][crown] + random() * 0.06),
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
        for (let n = 0; n < (distant ? 160 : 300); n++) {
          const az = random() * Math.PI * 2,
            r = Math.sqrt(random()),
            lift = (random() - 0.5) * 1.4;
          const p = center
            .clone()
            .add(new THREE.Vector3(Math.cos(az) * r * 1.05, lift, Math.sin(az) * r * 0.9));
          const size = (distant ? 0.3 : 0.24) + random() * 0.16;
          add(
            'forest-leaves',
            leafGeometryCache(),
            leaf,
            p,
            [size, size, size],
            [-Math.PI / 2 + (random() - 0.5) * 1.8, random() * Math.PI * 2, random() * Math.PI * 2],
            baseLeafColor.clone().multiplyScalar(0.86 + random() * 0.22),
          );
        }
        if (kind === 'oshima-cherry') {
          // Separate randomness keeps the surrounding woodland unchanged.
          for (let flower = 0; flower < 90; flower++) {
            const azimuth = blossomRandom() * Math.PI * 2;
            const radius = Math.sqrt(blossomRandom()) * 1.12;
            const position = center
              .clone()
              .add(
                new THREE.Vector3(
                  Math.cos(azimuth) * radius,
                  (blossomRandom() - 0.5) * 1.48,
                  Math.sin(azimuth) * radius * 0.9,
                ),
              );
            const size = 0.09 + blossomRandom() * 0.045;
            add(
              'forest-white-cherry-blossoms',
              blossomGeometryCache(),
              leaf,
              position,
              [size, size, size],
              [
                -Math.PI / 2 + blossomRandom() * 2.2,
                blossomRandom() * Math.PI * 2,
                blossomRandom() * Math.PI * 2,
              ],
              0xffffff,
            );
          }
        }
      }
    }
  }
  // Multiple low-plant layers follow the actual tree roots and stream banks.
  const clusters = trees.map((tree) => [tree.x, tree.z]);
  for (let i = 0; i < 38; i++) {
    const x = -45 + (i * 90) / 37;
    clusters.push([x, natureStreamCenter(x) + (i % 2 ? 2.3 : -2.3)]);
  }
  clusters.push([-6, 4], [6, 5], [-5, 7], [5, 8], [-7, -1], [7, -1]);
  for (let i = 0; i < clusters.length * 13; i++) {
    const anchor = clusters[i % clusters.length],
      a = random() * Math.PI * 2,
      d = Math.sqrt(random()) * 2.4;
    const x = anchor[0] + Math.cos(a) * d,
      z = anchor[1] + Math.sin(a) * d;
    if (!forestPlantable(x, z)) continue;
    const type =
      i % 5 === 0 ? 'woodland-ferns' : i % 3 === 0 ? 'woodland-rosettes' : 'woodland-grasses';
    const geometry =
      type === 'woodland-ferns'
        ? fernGeometryCache()
        : type === 'woodland-rosettes'
          ? rosetteGeometryCache()
          : grassGeometryCache();
    const size =
      type === 'woodland-ferns'
        ? 0.5 + random() * 0.45
        : type === 'woodland-rosettes'
          ? 0.65 + random() * 0.6
          : 0.65 + random() * 0.9;
    add(
      type,
      geometry,
      lowGreen,
      new THREE.Vector3(x, 0.012, z),
      [size, size, size],
      [0, random() * Math.PI * 2, 0],
      type === 'woodland-rosettes' ? 0x365f43 : green[i % green.length],
    );
    if (i % 11 === 0)
      add(
        'woodland-moss',
        mossGeometryCache(),
        lowGreen,
        new THREE.Vector3(x, 0.006, z),
        [0.5 + random() * 0.6, 1, 0.4 + random() * 0.5],
        [0, random() * 6, 0],
        0x526c40,
      );
  }
  for (let i = 0; i < trees.length; i += 3) {
    const tree = trees[i],
      cx = tree.x + Math.cos(i) * 1.4,
      cz = tree.z + Math.sin(i) * 1.4;
    if (!forestPlantable(cx, cz, 7)) continue;
    for (let leafIndex = 0; leafIndex < 150; leafIndex++) {
      const a = random() * Math.PI * 2,
        r = Math.sqrt(random()) * 0.7;
      const p = new THREE.Vector3(
        cx + Math.cos(a) * r,
        0.22 + random() * 0.38,
        cz + Math.sin(a) * r,
      );
      if (!forestPlantable(p.x, p.z)) continue;
      const size = 0.13 + random() * 0.13;
      add(
        'woodland-shrubs',
        leafGeometryCache(),
        leaf,
        p,
        [size, size, size],
        [-Math.PI / 2 + (random() - 0.5) * 1.4, random() * 6, random() * 6],
        new THREE.Color(0x3c6547).multiplyScalar(0.88 + random() * 0.2),
      );
    }
  }
  for (let i = 0; i < 1600; i++) {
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
