import { detailGeometry } from './detail-geometry.js';
import { stoneGeometry } from './scenic-materials.js';
import { capeOffset } from './coastal-surf.js';
import { beachHeight } from './beach-landscape.js';

// Weathering follows each projecting course, with a shared tide line across
// the whole fort. The second scan supplies both exposed rubble and runoff.
function weatheredStone(material) {
  const erosion = (material.userData.erosion = { value: null });
  material.addEventListener('dispose', () => erosion.value?.dispose());
  material.onBeforeCompile = (shader) => {
    shader.uniforms.erosion = erosion;
    shader.vertexShader =
      'attribute float wallTop; varying vec2 wallHeight;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n wallHeight=vec2(position.y,wallTop);',
      );
    shader.fragmentShader =
      'uniform sampler2D erosion; varying vec2 wallHeight;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        #if defined(USE_MAP) && defined(FORT_EROSION)
          vec3 blocks = texture2D(map, vUv).rgb;
          vec3 rubble = texture2D(erosion, vUv * .39).rgb;
          float y = wallHeight.x;
          float drop = wallHeight.y - y;
          // Sample across the courses, stretching the stains downward.
          float streak = texture2D(erosion, vec2(y*.026, vUv.x*.32),2.1).g;
          float bleaching = texture2D(erosion, vUv*.19 + .37,3.8).g;
          float wear = smoothstep(.40,.63, bleaching + .13*(rubble.g-.52));
          float tide = y + .52*(rubble.g-.56) + .36*(bleaching-.56);
          float damp = 1. - smoothstep(.55,1.24,tide);
          float salt = 1. - smoothstep(.04,.31,abs(tide-1.23));
          float runoff = (1.-smoothstep(.35,.52,streak)) * exp(-1.18*max(0.,drop));
          float shadow = .33*exp(-13.*abs(drop));
          blocks += .46 * (blocks - vec3(.53,.46,.38));
          vec3 stone = mix(blocks, rubble*.90, .14+.18*wear+.33*damp);
          stone *= mix(vec3(.74,.77,.82),vec3(1.12,1.10,1.08),wear);
          stone *= (1.-shadow) * (1.-.34*runoff) * (1.-.57*damp) + .22*salt;
          // Small mouldings, the tile roof and the natural outcrop don't
          // share the walls' mortar joints or overhangs.
          if (wallHeight.y == 0.) stone = mix(blocks,rubble*.86,.26) * (.79+.23*wear);
          if (wallHeight.y < 0.) stone = rubble;
          diffuseColor.rgb *= stone;
        #else
          #include <map_fragment>
        #endif`,
      );
  };
  return material;
}

// The armillary sphere and shield straddle the two-fifths division of the cloth.
function flagMap(THREE) {
  const pixels = new Uint8Array(192 * 128 * 4);
  for (let j = 0; j < 128; j++) {
    for (let i = 0; i < 192; i++) {
      const x = i - 77,
        y = j - 64;
      const radius = Math.hypot(x, y);
      let color = x < 0 ? 0x00652f : 0xea0816;
      if (
        radius < 32 &&
        (radius > 28 ||
          Math.abs(y - x * 0.45) < 3 ||
          Math.hypot(x * 0.38, y) < 13 ||
          Math.abs(x) < 3)
      )
        color = 0xffd025;
      if (y < 20 && Math.hypot(x, Math.min(0, y + 3)) < 18) color = 0xc80013;
      if (y < 14 && Math.hypot(x, Math.min(0, y + 3)) < 12)
        color =
          Math.hypot(x % 7, y % 8) < 3 && Math.abs(x) + Math.abs(y) < 12 ? 0x173b87 : 0xffffff;
      pixels.set([color >> 16, (color >> 8) & 255, color & 255, 255], 4 * (j * 192 + i));
    }
  }
  const map = new THREE.DataTexture(pixels, 192, 128);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

// São Julião da Barra, seen across Praia da Torre. Local +X runs out to
// sea, +Z faces the beach. Heights are relative to sea level.
export function createBeachFortress({ THREE, envGroup, std, rng }) {
  const fort = new THREE.Group();
  fort.name = 'beach-fortress';
  fort.position.set(-44 - capeOffset, 0, -12);
  fort.rotation.y = Math.PI / 2;
  envGroup.add(fort);

  const stone = detailGeometry(THREE);
  const courses = [];
  const weather = rng(3950);
  const trim = 0xc2bdb2,
    wall = 0x98989b,
    shade = 0x292a30;
  // Build each bastion as a solid with battered faces. Its footing extends
  // below the uneven rock; narrow projecting courses catch the evening sun.
  function tier(plan, bottom, top, color, batter = 0, lip = 0) {
    const shape = new THREE.Shape(plan.map(([x, z]) => new THREE.Vector2(x, -z)));
    const block = new THREE.ExtrudeGeometry(shape, { depth: top - bottom, bevelEnabled: false });
    block.rotateX(-Math.PI / 2);
    block.computeBoundingBox();
    const center = block.boundingBox.getCenter(new THREE.Vector3());
    const p = block.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i);
      const spread = lip + (p.getY(i) < 0.001 ? batter : 0);
      p.setX(i, x + Math.sign(x - center.x) * spread);
      p.setZ(i, z + Math.sign(z - center.z) * spread);
    }
    block.computeVertexNormals();
    const start = stone.vertexCount;
    stone.add(block, color, 0, bottom);
    if (top - bottom > 0.3) courses.push([start, stone.vertexCount, top]);
  }
  function rampart(plan, height, color) {
    tier(plan, -0.65, height - 0.49, color, 0.86);
    tier(plan, height - 0.52, height - 0.41, trim, 0, 0.1);
    tier(plan, height - 0.41, height, color);
    // Recess the terrace behind a narrow, continuous parapet.
    for (let i = 0; i < plan.length; i++) {
      const [x, z] = plan[i],
        [nx, nz] = plan[(i + 1) % plan.length];
      const length = Math.hypot(nx - x, nz - z);
      const count = Math.ceil(length / 0.79);
      const angle = Math.atan2(z - nz, nx - x);
      for (let j = 0; j < count; j++) {
        const t = (j + 0.5) / count;
        const h = 0.125 + 0.045 * weather();
        const cap = new THREE.BoxGeometry(length / count + 0.012, h, 0.22 + 0.055 * weather());
        cap.rotateY(angle);
        const tint = new THREE.Color(trim).multiplyScalar(0.78 + 0.31 * weather());
        stone.add(cap, tint, x + (nx - x) * t, height + h / 2 - 0.01, z + (nz - z) * t);
      }
    }
  }
  const main = [
    [-14, -4],
    [-6, -7],
    [2, -5],
    [3, 1],
    [1.7, 4.6],
    [-3, 6.6],
    [-12, 2.7],
    [-14, 1],
  ];
  const battery = [
    [-1, -5],
    [8, -6],
    [11.3, -1.7],
    [10, 3.8],
    [5.3, 3.1],
    [2, 4.6],
    [-1, 3],
  ];
  const seawall = [
    [5, -5],
    [12, -5.7],
    [15, -1],
    [13.2, 4.6],
    [8.7, 5.6],
    [5, 4],
  ];
  rampart(main, 5.65, wall);
  rampart(battery, 4.77, 0x838388);
  rampart(seawall, 2.26, 0xa39a86);
  // Lower curtain wall and the small covered sentry passage along the shore.
  rampart(
    [
      [-14, 1],
      [-3, 4],
      [4, 2],
      [9, 3],
      [8.6, 6.3],
      [7.4, 7.4],
      [-10, 7.4],
      [-14, 6],
    ],
    3.12,
    0xd3cdbf,
  );
  // Sloping outer revetment beneath the beach-side parapet.
  tier(
    [
      [-13, 5.1],
      [6.8, 5.8],
      [5.4, 8.35],
      [-11.3, 8.35],
    ],
    -0.45,
    2.48,
    0xb9b3a5,
    1.45,
  );
  stone.box(trim, 16.75, 0.12, 0.34, -2.95, 2.52, 8.3);
  stone.box(wall, 5.4, 0.33, 0.38, 4.25, 3.28, 7.34);
  for (let i = 0; i < 19; i++) stone.box(trim, 0.18, 0.21, 0.36, 1.64 + i * 0.29, 3.53, 7.34);
  // Align the gate and its lintel with the angled, sloping east face.
  function gate(color, w, h, d, y, z) {
    const part = new THREE.BoxGeometry(w, h, d).rotateX(-0.15).rotateY(Math.atan2(2, 4.7));
    stone.add(part, color, 0.76, y, z);
  }
  gate(trim, 1.08, 0.92, 0.21, 3.55, 5.35);
  gate(shade, 0.79, 0.84, 0.22, 3.53, 5.43);
  gate(trim, 1.18, 0.13, 0.37, 4.04, 5.29);
  for (let i = 0; i < 9; i++)
    stone.box(0x48454a, 0.21, 0.095, 0.08, -11 + i * 0.89, 5.43, 3.15 + i * 0.386);
  for (let i = 0; i < 6; i++)
    stone.box(0x37363b, 0.16, 0.1, 0.09, 5.6 + i * 0.76, 4.54, 3.15 + i * 0.113);

  function turret(x, y, z, s = 1) {
    const course = (lo, hi, base, top, color) =>
      stone.add(
        new THREE.CylinderGeometry(top * s, base * s, (hi - lo) * s, 8),
        color,
        x,
        y + ((hi + lo) * s) / 2,
        z,
      );
    course(-0.74, -0.27, 0.07, 0.26, wall);
    course(-0.27, 0.33, 0.205, 0.205, trim);
    course(0.33, 0.39, 0.24, 0.24, shade);
    course(0.39, 0.59, 0.23, 0.045, wall);
    course(0.59, 0.7, 0.048, 0.025, trim);
    stone.box(shade, 0.057 * s, 0.16 * s, 0.04 * s, x, y + 0.12 * s, z + 0.2 * s);
  }
  turret(-3, 5.65, 6.6);
  turret(-12, 5.65, 2.7);
  turret(10, 4.77, 3.8);
  turret(11.3, 4.77, -1.7);
  turret(-14, 5.65, -4);

  // The square tower has a flared base, narrow windows and four corner pinnacles.
  const towerStart = stone.vertexCount;
  const tower = [
    [-7.5, -1],
    [-5.5, -1],
    [-5.5, 1],
    [-7.5, 1],
  ];
  tier(tower, 5.63, 6.4, trim, 0.21);
  tier(tower, 6.4, 8.48, 0xb7b5af);
  tier(tower, 6.36, 6.46, shade, 0, 0.06);
  tier(tower, 8.36, 8.46, shade, 0, 0.08);
  tier(tower, 8.46, 8.65, trim, 0, 0.12);
  for (const sign of [-1, 1]) {
    turret(-6.5 + sign, 8.6, 1, 0.63);
    turret(-6.5 + sign, 8.6, -1, 0.63);
    stone.box(shade, 0.22, 0.68, 0.04, -6.5, 7.14, sign);
    stone.box(shade, 0.04, 0.68, 0.22, -6.5 + sign, 7.14, 0);
    stone.add(
      new THREE.CylinderGeometry(0.11, 0.11, 0.04, 12).rotateX(Math.PI / 2),
      shade,
      -6.5,
      7.48,
      sign,
    );
    stone.add(
      new THREE.CylinderGeometry(0.11, 0.11, 0.04, 12).rotateZ(Math.PI / 2),
      shade,
      -6.5 + sign,
      7.48,
      0,
    );
    stone.box(trim, 0.42, 0.08, 0.13, -6.5, 6.8, sign);
    stone.box(trim, 0.13, 0.08, 0.42, -6.5 + sign, 6.8, 0);
    for (const z of [-0.94, 0.94]) stone.box(trim, 0.2, 1.98, 0.2, -6.5 + sign * 0.94, 7.44, z);
  }
  stone.add(new THREE.CylinderGeometry(0.12, 0.16, 0.43, 10), 0xfff3d9, -6.5, 8.86);
  stone.add(new THREE.ConeGeometry(0.19, 0.23, 10), 0xea171b, -6.5, 9.21);

  const towerEnd = stone.vertexCount;

  // Low barracks behind the sea battery, with a hipped terracotta roof.
  stone.box(trim, 4.3, 0.84, 2.32, 5.05, 5.2, -1);
  const roof = new THREE.BoxGeometry(4.66, 0.4, 2.65);
  const p = roof.attributes.position;
  for (let i = 0; i < p.count; i++)
    if (p.getY(i) > 0) {
      p.setX(i, p.getX(i) * 0.63);
      p.setZ(i, p.getZ(i) * 0.03);
    }
  roof.computeVertexNormals();
  stone.add(roof, 0xb44d26, 5.05, 5.82, -1);
  for (let i = 0; i < 5; i++) stone.box(shade, 0.19, 0.33, 0.05, 3.55 + i * 0.75, 5.14, 0.16);

  stone.add(new THREE.CylinderGeometry(0.022, 0.038, 2.48, 8), 0x72685a, -2.16, 6.72, 5.62);
  // Broken bedrock at the toe of the sloping wall, in the same draw call.
  const rockStart = stone.vertexCount;
  const random = rng(9182);
  for (let i = 0; i < 42; i++) {
    const x = -10.5 + random() * 20;
    const z = 8.6 + random() * 2.4 - Math.max(0, x - 5) * 0.58;
    const y = beachHeight(fort.position.x + z, fort.position.z - x);
    const size = 0.24 + random() ** 2 * 0.78;
    const rock = stoneGeometry(THREE, size, i, 1).scale(1.55, 0.62, 1).rotateY(random());
    stone.add(rock, i % 2 ? 0x827d78 : 0x6a6864, x, y - 0.12, z);
  }
  const geometry = stone.finish();
  const { position, normal, uv, color } = geometry.attributes;
  const wallTop = new Float32Array(position.count);
  for (const [start, end, top] of courses) wallTop.fill(top, start, end);
  wallTop.fill(-1, rockStart);
  geometry.setAttribute('wallTop', new THREE.BufferAttribute(wallTop, 1));
  // Turn the tower slightly inland, exposing its sunlit return from the beach.
  const turn = new THREE.Matrix4().makeRotationY(-0.36);
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    if (i >= towerStart && i < towerEnd) {
      point.fromBufferAttribute(position, i);
      point.x += 6.5;
      point.applyMatrix4(turn);
      position.setXYZ(i, point.x - 6.5, point.y, point.z);
      point.fromBufferAttribute(normal, i).applyMatrix4(turn);
      normal.setXYZ(i, point.x, point.y, point.z);
    }
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    let light;
    if (i >= rockStart) {
      // Retain the rounded rock UVs and darken the contact with the dune.
      const sand = beachHeight(fort.position.x + z, fort.position.z - x);
      light = 0.27 + 0.51 * THREE.MathUtils.smoothstep(y - sand, -0.1, 0.34);
    } else {
      const horizontal = Math.abs(normal.getY(i)) > 0.85;
      if (horizontal) wallTop[i] = 0;
      const across = !horizontal && Math.abs(normal.getX(i)) > Math.abs(normal.getZ(i)) ? z : x;
      uv.setXY(i, across / 3.15 + wallTop[i] * 0.37, (horizontal ? z : y) / 2.65);
      const sun = THREE.MathUtils.smoothstep(normal.getX(i), -0.15, 0.62);
      light = (0.63 + 0.46 * THREE.MathUtils.smoothstep(y, 0.6, 4.2)) * (0.73 + 0.64 * sun);
    }
    color.setXYZ(i, color.getX(i) * light, color.getY(i) * light, color.getZ(i) * light);
  }
  const building = new THREE.Mesh(
    geometry,
    weatheredStone(std({ vertexColors: true, roughness: 1 })),
  );
  building.name = 'fortress-masonry';
  fort.add(building);

  const cloth = new THREE.PlaneGeometry(1, 1, 20, 6);
  const folds = new THREE.BufferAttribute(new Float32Array(cloth.attributes.position.count * 3), 3);
  folds.setUsage(THREE.DynamicDrawUsage);
  cloth.setAttribute('color', folds);
  const flag = new THREE.Mesh(
    cloth,
    new THREE.MeshBasicMaterial({
      map: flagMap(THREE),
      vertexColors: true,
      side: THREE.DoubleSide,
    }),
  );
  flag.name = 'portuguese-flag';
  flag.position.set(-2.16, 7.29, 5.62);
  fort.add(flag);
  const vertices = cloth.attributes.position;
  vertices.setUsage(THREE.DynamicDrawUsage);
  let time = 0;
  function wave(dt) {
    time += dt;
    for (let i = 0; i < vertices.count; i++) {
      const u = cloth.attributes.uv.getX(i),
        v = cloth.attributes.uv.getY(i);
      const phase = 8 * u - 3.8 * time + 0.58 * v;
      const light = 0.82 + 0.18 * Math.cos(phase);
      folds.setXYZ(i, light, light, light);
      vertices.setXYZ(
        i,
        1.44 * u,
        1.01 * (v - 0.5) + u * (0.068 * Math.sin(phase) - 0.143),
        0.17 * u * Math.sin(phase) + 0.05 * u * Math.sin(phase * 2.1),
      );
    }
    folds.needsUpdate = vertices.needsUpdate = true;
  }
  wave(0);
  return wave;
}
