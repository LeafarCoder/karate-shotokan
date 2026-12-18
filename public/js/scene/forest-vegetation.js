import { onTrail, grazingGround, plantingClearance, trailZ, glades } from './forest-layout.js';
import { foliageMap, opaqueFoliage } from './woodland.js';
import { natureStreamCenter } from './outdoor-water.js';

// Layered woodland, with exposed trunks and real leaf silhouettes rather than
// solid canopy balls. Repeated vegetation is batched into instanced meshes.
export function forestPlantable(x, z, radius = 5.8) {
  const stream = natureStreamCenter(x);

  return Math.hypot(x, z - 1.6) > radius && Math.abs(z - stream) > 1.7 && !onTrail(x, z);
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

// Two triangles now carry a complete spray of smaller, veined leaves.
function sprayGeometry(THREE) {
  const geo = new THREE.PlaneGeometry(0.72, 1);
  geo.translate(0, 0.5, 0);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, 0.04 + 0.92 * uv.getX(i));
  geo.setAttribute(
    'color',
    new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 0.62, 0.62, 0.62, 0.62, 0.62, 0.62], 3),
  );
  return geo;
}

// A dark base anchors each clump. Thin edges transmit more light.
function groundPlant(THREE, vertices) {
  const g = new THREE.BufferGeometry();
  const colors = [];
  for (let i = 0; i < vertices.length; i += 3) {
    const t = Math.min(1, vertices[i + 1] * 2.9);
    colors.push(0.31 + 0.91 * t, 0.41 + 0.74 * t, 0.38 + 0.56 * t);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

function fernGeometry(THREE) {
  const vertices = [];
  for (let frond = 0; frond < 7; frond++) {
    const a = frond * 2.4,
      dx = Math.cos(a),
      dz = Math.sin(a);
    const reach = 0.62 + 0.13 * Math.cos(frond * 1.7),
      height = 0.38 + 0.1 * Math.sin(frond * 4);
    function point(t, width) {
      const r = t * t * reach;
      return [dx * r - dz * width, height * Math.sin(t * 2.45), dz * r + dx * width];
    }
    for (let i = 0; i < 10; i++) {
      const t = i / 10;
      const a = point(t, -0.007),
        b = point(t, 0.007);
      const c = point(t + 0.1, -0.005),
        d = point(t + 0.1, 0.005);
      vertices.push(...a, ...b, ...c, ...b, ...d, ...c);
      if (i < 1) continue;
      for (const side of [-1, 1]) {
        const tip = point(t + 0.13, side * (0.097 - 0.07 * t));
        tip[1] -= 0.028;
        vertices.push(...point(t, 0), ...tip, ...point(t + 0.067, 0));
      }
    }
  }
  return groundPlant(THREE, vertices);
}

function grassGeometry(THREE) {
  const vertices = [];
  for (let i = 0; i < 13; i++) {
    const a = i * 2.399,
      dx = Math.cos(a),
      dz = Math.sin(a);
    const h = 0.21 + 0.11 * Math.cos(i * 3.4),
      reach = 0.17 + 0.08 * Math.sin(i * 1.2);
    function point(t, width) {
      const r = 0.055 + t * t * reach;
      return [dx * r - dz * width, h * t * (1.38 - 0.6 * t), dz * r + dx * width];
    }
    const a0 = point(0, -0.013),
      b = point(0, 0.013),
      c = point(0.57, -0.009),
      d = point(0.57, 0.009),
      tip = point(1, 0);
    vertices.push(...a0, ...b, ...c, ...b, ...d, ...c, ...c, ...d, ...tip);
  }
  return groundPlant(THREE, vertices);
}

function rosetteGeometry(THREE) {
  const vertices = [];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      dx = Math.cos(a),
      dz = Math.sin(a);
    const h = 0.31 + 0.11 * Math.cos(i * 1.56),
      reach = 0.36 + 0.14 * Math.sin(i * 4.5);
    function point(t, width) {
      const r = reach * t;
      return [
        dx * r - dz * width,
        h * Math.sin(t * 2.62) - Math.abs(width) * 0.33,
        dz * r + dx * width,
      ];
    }
    for (let j = 0; j < 4; j++) {
      const t = j * 0.25,
        w = 0.07 * Math.sin(t * Math.PI),
        nw = 0.07 * Math.sin((t + 0.25) * Math.PI);
      const a = point(t, -w),
        b = point(t, w),
        c = point(t + 0.25, -nw),
        d = point(t + 0.25, nw);
      vertices.push(...a, ...b, ...c, ...b, ...d, ...c);
    }
  }
  return groundPlant(THREE, vertices);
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
  return groundPlant(THREE, vertices);
}

export function createForestVegetation({ THREE, envGroup, std, rng }) {
  const clear = plantingClearance(THREE, envGroup);
  const random = rng(411),
    blossomRandom = rng(905),
    dummy = new THREE.Object3D(),
    batches = new Map();
  const clock = { value: 0 };
  function wind(material) {
    material.onBeforeCompile = (shader) => {
      if (material.map) opaqueFoliage(shader);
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
    sprayGeometryCache = cached(sprayGeometry),
    fernGeometryCache = cached(fernGeometry),
    grassGeometryCache = cached(grassGeometry),
    rosetteGeometryCache = cached(rosetteGeometry),
    mossGeometryCache = cached(mossGeometry);
  const bark = std({ color: 0xffffff, roughness: 1 });
  const leaf = wind(
    std({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide, vertexColors: true }),
  );
  const spray = (name) =>
    wind(
      std({
        vertexColors: true,
        side: THREE.DoubleSide,
        roughness: 1,
        map: foliageMap(THREE, name),
        alphaTest: 0.38,
      }),
    );
  const needles = spray('cedar'),
    canopy = spray('broadleaf');
  const lowGreen = wind(std({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }));
  const litter = std({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide, vertexColors: true });
  const cylinder = new THREE.CylinderGeometry(0.63, 1, 1, 10, 1, true);
  // Bulk storage avoids keeping a matrix and a colour object per leaf.
  const blockSize = 1024,
    tint = new THREE.Color();
  function record(name, geometry, material, color) {
    let batch = batches.get(name);
    if (!batch) {
      batch = { geometry, material, count: 0, blocks: [] };
      batches.set(name, batch);
    }
    const index = batch.count++ % blockSize;
    if (!index)
      batch.blocks.push({
        matrices: new Float32Array(16 * blockSize),
        colors: new Float32Array(3 * blockSize),
      });
    const block = batch.blocks[batch.blocks.length - 1];
    dummy.matrix.toArray(block.matrices, index * 16);
    tint.set(color).toArray(block.colors, index * 3);
  }
  function add(name, geometry, material, position, scale, rotation, color) {
    dummy.position.copy(position);
    dummy.scale.set(...scale);
    dummy.rotation.set(...rotation);
    dummy.updateMatrix();
    record(name, geometry, material, color);
  }
  function limb(a, b, radius, color = 0x665342) {
    const axis = new THREE.Vector3().subVectors(b, a);
    dummy.position.copy(a).add(b).multiplyScalar(0.5);
    dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize());
    // Keep the lowest trunk anchored exactly at y=0 for its floor shadow.
    dummy.scale.set(radius, axis.length() + (a.y === 0 ? 0 : radius * 0.6), radius);
    dummy.updateMatrix();
    record('forest-branches', cylinder, bark, color);
  }
  const green = [0x426746, 0x537546, 0x63814d, 0x385c40, 0x70874d];
  const growth = rng(814);
  const trees = [];
  for (let i = 0; i < 96; i++) {
    let x, z;
    do {
      const a = i * 2.399963 + random() * 0.45,
        d = i % 3 === 0 ? 25 + random() * 25 : 9.5 + random() * 13;
      x = Math.cos(a) * d;
      z = 1.6 + Math.sin(a) * d;
    } while (!forestPlantable(x, z, 9) || !clear(x, z, 0.72) || grazingGround(x, z, 0.7));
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
      baseLeafColor = new THREE.Color(
        [0x669449, 0xa0af55, 0x638748, 0x54894b, 0x99a746, 0x8caa60][Math.floor(random() * 6)],
      ),
      lean = (random() - 0.5) * 1.85,
      crook = (growth() - 0.5) * 0.81,
      firstFork = 0.225 + growth() * 0.16,
      girth = 0.17 + growth() * 0.17,
      spread = 0.8 + growth() * 0.41,
      tierPhase = growth() * Math.PI * 2;
    const trunkPoints = [
      new THREE.Vector3(x, 0, z),
      new THREE.Vector3(x + lean * 0.2 + crook * 0.55, h * firstFork, z + crook * 0.51),
      new THREE.Vector3(x + lean * 0.7, h * (firstFork + 0.22), z - crook),
      new THREE.Vector3(x + lean, h * 0.9, z + 0.08),
    ];
    function trunkAt(y) {
      const i = y < trunkPoints[1].y ? 0 : y < trunkPoints[2].y ? 1 : 2;
      const base = trunkPoints[i],
        tip = trunkPoints[i + 1];
      return base.clone().lerp(tip, (y - base.y) / (tip.y - base.y));
    }
    const barkTint = new THREE.Color(0x5b4b3b).multiplyScalar(0.77 + firstFork);
    for (let j = 0; j < 3; j++)
      limb(trunkPoints[j], trunkPoints[j + 1], girth * 0.63 ** j * (h / 8), barkTint);
    // Each buttress starts in the trunk and narrows as it enters the soil.
    for (let j = 0; j < 3; j++) {
      const a = j * 2.1 + random();
      const tip = new THREE.Vector3(
        x + Math.cos(a) * (0.28 + growth() * 0.4),
        -0.072,
        z + Math.sin(a) * (0.28 + growth() * 0.4),
      );
      const shoulder = trunkAt(trunkPoints[1].y * (0.12 + growth() * 0.21));
      const middle = shoulder.clone().lerp(tip, 0.53);
      middle.y *= 0.54;
      limb(shoulder, middle, 0.14, barkTint);
      limb(middle, tip, 0.093, barkTint);
    }
    if (kind === 'pine') {
      for (let tier = 0; tier < 5; tier++) {
        const y = h * (0.43 + tier * 0.105),
          radius = (2.25 - tier * 0.32) * (h / 8);
        for (let branch = 0; branch < 6; branch++) {
          const a = tierPhase + (branch * Math.PI) / 3 + tier * 0.65;
          const start = trunkAt(y),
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
              sprayGeometryCache(),
              needles,
              p,
              [0.9, 0.95, 1],
              [-Math.PI / 2 + (random() - 0.5) * 0.5, a + (random() - 0.5), 0],
              0x5c9655,
            );
          }
        }
      }
    } else {
      for (let crown = 0; crown < 7; crown++) {
        const a = tierPhase + crown * 2.4 + random() * 0.5,
          radius = crown === 6 ? 0.35 : (1.1 + random() * 0.6) * spread;
        const center = new THREE.Vector3(
          x + lean + Math.cos(a) * radius,
          h * ([0.4, 0.58, 0.76, 0.62, 0.9, 0.5, 0.7][crown] + random() * 0.06),
          z + Math.sin(a) * radius,
        );
        const start = trunkPoints[1]
          .clone()
          .lerp(trunkPoints[2], Math.max(0, Math.min(1, (center.y / h - firstFork - 0.11) * 3.1)));
        const elbow = start.clone().lerp(center, 0.52);
        elbow.y -= growth() * 0.37;
        elbow.z += (growth() - 0.5) * 0.41;
        const radiusAtFork = 0.053 + random() * 0.036;
        limb(start, elbow, radiusAtFork);
        limb(elbow, center, radiusAtFork * 0.65);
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
          const size = (distant ? 0.52 : 0.33) + random() * 0.24;
          add(
            'forest-leaves',
            sprayGeometryCache(),
            canopy,
            p,
            [size, size, size],
            [-Math.PI / 2 + (random() - 0.5) * 1.8, random() * Math.PI * 2, random() * Math.PI * 2],
            baseLeafColor.clone().multiplyScalar(0.95 + random() * 0.49 + lift * 0.28),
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
    if (!forestPlantable(x, z) || !clear(x, z, 0.83) || grazingGround(x, z)) continue;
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
      type === 'woodland-rosettes' ? 0x4d6933 : green[i % green.length],
    );
    if (i % 11 === 0)
      add(
        'woodland-moss',
        mossGeometryCache(),
        lowGreen,
        new THREE.Vector3(x, 0.006, z),
        [0.42 + random() * 0.39, 1, 0.36 + random() * 0.43],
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
      if (!forestPlantable(p.x, p.z) || !clear(p.x, p.z, 0.47) || grazingGround(p.x, p.z)) continue;
      const size = 0.13 + random() * 0.13;
      add(
        'woodland-shrubs',
        sprayGeometryCache(),
        canopy,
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
    if (!forestPlantable(x, z) || !clear(x, z, 0.17)) continue;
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
  // Short tufts at grazing height share the grass draw and stay below the muzzle.
  const pasture = rng(317);
  for (const [cx, cz] of glades)
    for (let i = 0; i < 62; i++) {
      const x = cx + 5.4 * (pasture() - 0.5),
        z = cz + 3.28 * (pasture() - 0.5);
      if (!clear(x, z, 0.17)) continue;
      add(
        'woodland-grasses',
        grassGeometryCache(),
        lowGreen,
        new THREE.Vector3(x, 0.002, z),
        [0.42, 0.17 + 0.16 * pasture(), 0.42],
        [0, pasture() * 6, 0],
        i % 3 ? 0x769346 : 0x5c7738,
      );
    }
  // Fallen leaves accumulate along both edges of the worn trail.
  const trailRandom = rng(646);
  for (let i = 0; i < 220; i++) {
    const x = 5.9 + trailRandom() * 16,
      z = trailZ(x) + (i % 2 ? 1 : -1) * (1.03 + trailRandom() * 0.39);
    if (!clear(x, z, 0.12)) continue;
    const size = 0.04 + trailRandom() * 0.065;
    add(
      'woodland-leaf-litter',
      leafGeometryCache(),
      litter,
      new THREE.Vector3(x, 0.007, z),
      [size, size, size],
      [-Math.PI / 2, 0, trailRandom() * 6.28],
      [0x90623d, 0xbc914c, 0x584936][i % 3],
    );
  }
  for (const [name, batch] of batches) {
    const mesh = new THREE.InstancedMesh(batch.geometry, batch.material, batch.count);
    mesh.name = name;
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3 * batch.count), 3);
    batch.blocks.forEach((block, i) => {
      const start = i * blockSize,
        n = Math.min(blockSize, batch.count - start);
      mesh.instanceMatrix.array.set(block.matrices.subarray(0, n * 16), start * 16);
      mesh.instanceColor.array.set(block.colors.subarray(0, n * 3), start * 3);
    });
    batch.blocks.length = 0;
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
