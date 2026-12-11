import { createGardenPlanting } from './dojo-garden-planting.js';
import { dojoRandom } from './dojo-surfaces.js';

// A sheltered foreground court opens into a longer garden and a borrowed woodland backdrop.
export function createDojoGarden({ THREE, envGroup, std, addM, ctex, ceilingGroup, surfaces }) {
  const garden = new THREE.Group();
  garden.name = 'dojo-garden';
  garden.userData.depth = 23;
  envGroup.add(garden);
  const { stone, darkStone, darkWood: timber, moss, plaster, wood } = surfaces;
  const random = dojoRandom(890);
  // The garden is open to a pale sky, while the dojo retains its enclosed ceiling.
  const skyGeometry = new THREE.SphereGeometry(80, 24, 16);
  const skyVertices = skyGeometry.attributes.position;
  const skyColors = [];
  for (let i = 0; i < skyVertices.count; i++) {
    const color = new THREE.Color(0xdce3d6).lerp(
      new THREE.Color(0x9bb7b5),
      Math.max(0, skyVertices.getY(i) / 80),
    );
    skyColors.push(color.r, color.g, color.b);
  }
  skyGeometry.setAttribute('color', new THREE.Float32BufferAttribute(skyColors, 3));
  const sky = new THREE.Mesh(
    skyGeometry,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false }),
  );
  sky.name = 'dojo-garden-sky';
  sky.position.set(-5.7, 0, -20);
  sky.renderOrder = -10;
  envGroup.add(sky);
  const cube = new THREE.BoxGeometry(1, 1, 1);
  function mesh(name, geo, mat, p, s = [1, 1, 1]) {
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.position.set(...p);
    m.scale.set(...s);
    m.castShadow = false;
    m.receiveShadow = true;
    garden.add(m);
    return m;
  }
  const box = (name, mat, p, s) => mesh(name, cube, mat, p, s);
  const gravel = ctex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#aaa995';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 14000; i++) {
        ctx.fillStyle = i % 3 ? 'rgba(230,225,199,.3)' : 'rgba(59,64,43,.22)';
        ctx.fillRect(random() * w, random() * h, 0.5 + random() * 2, 0.4 + random() * 1.4);
      }
      ctx.strokeStyle = 'rgba(87,92,68,.22)';
      ctx.lineWidth = 1;
      for (let y = 0; y < h; y += 14) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(w * 0.3, y + 5, w * 0.7, y - 5, w, y);
        ctx.stroke();
      }
    },
    [0.5, 0.5],
  );
  const groundShape = new THREE.Shape();
  groundShape.moveTo(-4.9, -11.5);
  groundShape.lineTo(4.9, -11.5);
  groundShape.lineTo(4.9, 11.5);
  groundShape.lineTo(-4.9, 11.5);
  groundShape.closePath();
  const pondHole = new THREE.Path();
  for (let i = 0; i <= 72; i++) {
    const a = (i * Math.PI * 2) / 72,
      r = 1 + 0.07 * Math.sin(a * 3) + 0.04 * Math.cos(a * 5);
    const x = 1.1 + Math.cos(a) * 2.6 * r,
      y = -2.2 + Math.sin(a) * 1.8 * r;
    if (i === 0) pondHole.moveTo(x, y);
    else pondHole.lineTo(x, y);
  }
  groundShape.holes.push(pondHole);
  const groundGeometry = new THREE.ShapeGeometry(groundShape);
  groundGeometry.rotateX(-Math.PI / 2);
  const ground = mesh(
    'dojo-garden-gravel',
    groundGeometry,
    std({ map: gravel, bumpMap: gravel, bumpScale: 0.015, roughness: 1 }),
    [-5.7, -0.025, -20.5],
  );
  ground.userData.metresPerTile = 2;

  // The short entrance walls frame the view; beyond them the garden widens.
  for (const x of [-8.2, -3.2]) {
    // Recess the end faces behind the dojo wall at z = -9 to avoid depth fighting.
    box('dojo-garden-entry-wall', plaster, [x, 1.65, -11.18], [0.18, 3.4, 4.3]);
    box('dojo-garden-entry-cap', timber, [x, 3.4, -11.15], [0.28, 0.12, 4.4]);
    box('dojo-garden-wall-foot', darkStone, [x, 0.12, -11.18], [0.23, 0.28, 4.3]);
  }
  for (const x of [-10.5, -0.9]) {
    box('dojo-garden-side-wall', plaster, [x, 0.85, -22.6], [0.18, 1.8, 18.8]);
    box('dojo-garden-wall-cap', darkStone, [x, 1.8, -22.6], [0.26, 0.12, 18.8]);
  }
  for (const x of [-9.35, -2.05])
    box('dojo-garden-wall-return', plaster, [x, 0.85, -13.25], [2.4, 1.8, 0.18]);
  box('dojo-garden-rear-wall', plaster, [-5.7, 0.8, -32], [9.8, 1.7, 0.18]);
  box('dojo-garden-rear-cap', darkStone, [-5.7, 1.7, -32], [10, 0.12, 0.28]);
  // Vertical cedar slats at the far end give a human scale to the receding path.
  for (let i = 0; i < 23; i++)
    box('dojo-garden-rear-screen', timber, [-7.3 + i * 0.145, 1.3, -30.4], [0.045, 2.65, 0.05]);
  for (const y of [0.5, 1.6, 2.5])
    box('dojo-garden-screen-rail', wood, [-5.7, y, -30.44], [3.4, 0.045, 0.045]);

  // Individual engawa boards, open joints, sliding-door tracks and a worn stone step.
  for (let i = 0; i < 18; i++)
    box('dojo-engawa-board', wood, [-7.94 + i * 0.264, -0.005, -9.45], [0.255, 0.09, 0.88]);
  for (const z of [-8.83, -8.97])
    box('dojo-door-track', timber, [-5.7, 0.089, z], [4.76, 0.012, 0.018]);
  box('dojo-garden-threshold-stone', stone, [-5.7, -0.03, -10.02], [1.18, 0.16, 0.43]);
  const stepping = new THREE.CylinderGeometry(1, 1.06, 1, 11);
  for (let i = 0; i < 24; i++) {
    const z = -10.5 - i * 0.78;
    if (z < -15.85 && z > -20.85) continue;
    const x = -5.7 + Math.sin((z + 10) * 0.38) * 0.65;
    const step = mesh(
      'dojo-garden-stepping-stone',
      stepping,
      stone,
      [x, -0.005, z],
      [0.32 + random() * 0.1, 0.085, 0.27 + random() * 0.06],
    );
    step.rotation.y = random() * Math.PI;
  }
  const boulder = new THREE.DodecahedronGeometry(1, 1);
  for (const [x, z, size] of [
    [-7.5, -11.8, 0.5],
    [-7.85, -12.5, 0.32],
    [-3.9, -14.5, 0.48],
    [-8.7, -23.3, 0.74],
    [-8, -24.1, 0.42],
    [-2.8, -26.3, 0.62],
    [-7.4, -28.3, 0.38],
  ]) {
    mesh(
      'dojo-garden-boulder',
      boulder,
      darkStone,
      [x, size * 0.29, z],
      [size * 1.2, size * 0.7, size],
    );
    mesh(
      'dojo-garden-rock-moss',
      new THREE.SphereGeometry(1, 12, 6),
      moss,
      [x - size * 0.15, size * 0.65, z],
      [size * 0.72, size * 0.08, size * 0.65],
    );
  }

  // Irregular pond and a thin water surface with small, quiet ripple highlights.
  const pondShape = new THREE.Shape();
  for (let i = 0; i <= 72; i++) {
    const a = (i * Math.PI * 2) / 72,
      r = 1 + 0.07 * Math.sin(a * 3) + 0.04 * Math.cos(a * 5);
    const x = Math.cos(a) * 2.6 * r,
      y = Math.sin(a) * 1.8 * r;
    if (i === 0) pondShape.moveTo(x, y);
    else pondShape.lineTo(x, y);
  }
  const pondGeo = new THREE.ShapeGeometry(pondShape);
  pondGeo.rotateX(-Math.PI / 2);
  mesh(
    'dojo-garden-pond-bed',
    pondGeo,
    std({ color: 0x68725c, map: surfaces.darkStone.map, roughness: 1 }),
    [-4.6, -0.24, -18.3],
  );
  const ripples = ctex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 48; i++) {
      const x = random() * w,
        y = random() * h;
      ctx.strokeStyle = 'rgba(228,235,216,.23)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(x, y, 10 + random() * 30, 2 + random() * 6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
  ripples.wrapS = ripples.wrapT = THREE.RepeatWrapping;
  const waterColor = ctex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#779387';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      const x = random() * w,
        y = random() * h;
      ctx.strokeStyle = i % 3 ? 'rgba(32,59,43,.13)' : 'rgba(212,230,215,.15)';
      ctx.lineWidth = 1 + random() * 5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + 5, y + 10, x - 5, y + 20, x + 1, y + 30 + random() * 40);
      ctx.stroke();
    }
  });
  const water = std({
    color: 0xffffff,
    map: waterColor,
    bumpMap: ripples,
    bumpScale: 0.012,
    roughness: 0.27,
    metalness: 0.15,
    transparent: true,
    opacity: 0.68,
  });
  mesh('dojo-garden-pond-water', pondGeo, water, [-4.6, -0.003, -18.3]);
  const fish = [];
  const fishBody = new THREE.SphereGeometry(1, 16, 8);
  const tailGeometry = new THREE.BufferGeometry();
  tailGeometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-0.12, 0, 0, -0.24, 0, -0.055, -0.24, 0, 0.055], 3),
  );
  tailGeometry.computeVertexNormals();
  for (let i = 0; i < 3; i++) {
    const koi = new THREE.Group();
    koi.name = 'dojo-garden-koi';
    garden.add(koi);
    const material = std({
      color: [0xd8b376, 0xbf7449, 0xd9d3b9][i],
      roughness: 0.8,
      side: THREE.DoubleSide,
    });
    const body = new THREE.Mesh(fishBody, material);
    body.scale.set(0.16, 0.025, 0.048);
    koi.add(body);
    const tail = new THREE.Mesh(tailGeometry, material);
    koi.add(tail);
    fish.push({ koi, tail, phase: (i * Math.PI * 2) / 3 });
  }
  for (let i = 0; i < 52; i++) {
    const a = (i * Math.PI * 2) / 52,
      r = 1 + 0.07 * Math.sin(a * 3) + 0.04 * Math.cos(a * 5);
    const x = -4.6 + Math.cos(a) * 2.65 * r,
      z = -18.3 - Math.sin(a) * 1.85 * r,
      size = 0.15 + random() * 0.14;
    const rock = mesh(
      'dojo-garden-pond-stone',
      boulder,
      i % 3 ? darkStone : stone,
      [x, size * 0.12, z],
      [size * 1.4, size * 0.7, size],
    );
    rock.rotation.y = a;
  }
  // Low arched footbridge: separate cedar deck boards and slender handrails.
  const bridge = new THREE.Group();
  bridge.name = 'dojo-garden-bridge';
  garden.add(bridge);
  function bridgeBox(name, mat, p, s) {
    const m = box(name, mat, p, s);
    bridge.add(m);
    return m;
  }
  const bridgeY = (t) => 0.16 + Math.sin(t * Math.PI) * 0.25;
  for (let i = 0; i < 26; i++) {
    const t = i / 25,
      z = -16.05 - t * 4.5,
      y = bridgeY(t);
    const board = bridgeBox('dojo-garden-bridge-board', wood, [-5.8, y, z], [1, 0.065, 0.167]);
    board.rotation.x = -Math.atan((Math.cos(t * Math.PI) * Math.PI * 0.25) / 4.5);
    for (const x of [-6.15, -5.45])
      bridgeBox('dojo-garden-bridge-beam', timber, [x, y - 0.06, z], [0.07, 0.11, 0.185]);
  }
  const up = new THREE.Vector3(0, 1, 0);
  for (const x of [-6.3, -5.3]) {
    for (let i = 0; i <= 5; i++) {
      const t = i / 5,
        z = -16.05 - t * 4.5,
        y = bridgeY(t);
      bridgeBox('dojo-garden-bridge-post', timber, [x, y + 0.25, z], [0.055, 0.55, 0.055]);
      if (i === 5) continue;
      const next = (i + 1) / 5,
        end = new THREE.Vector3(x, bridgeY(next) + 0.51, -16.05 - next * 4.5),
        start = new THREE.Vector3(x, y + 0.51, z),
        direction = end.clone().sub(start);
      const rail = mesh(
        'dojo-garden-bridge-rail',
        new THREE.CylinderGeometry(0.026, 0.026, direction.length(), 8),
        wood,
        start.add(end).multiplyScalar(0.5).toArray(),
      );
      rail.quaternion.setFromUnitVectors(up, direction.normalize());
      bridge.add(rail);
    }
  }

  function lantern(x, z, scale = 1) {
    const parts = [];
    const piece = (name, geo, y, s, mat = stone) => {
      const m = mesh(
        name,
        geo,
        mat,
        [x, y * scale, z],
        s.map((v) => v * scale),
      );
      parts.push(m);
      return m;
    };
    piece('dojo-garden-lantern-base', cube, 0.06, [0.62, 0.12, 0.62]);
    piece(
      'dojo-garden-lantern-stem',
      new THREE.CylinderGeometry(0.09, 0.16, 0.65, 8),
      0.43,
      [1, 1, 1],
    );
    piece('dojo-garden-lantern-platform', cube, 0.79, [0.48, 0.1, 0.48]);
    piece(
      'dojo-garden-lantern-glow',
      cube,
      0.98,
      [0.24, 0.25, 0.24],
      new THREE.MeshBasicMaterial({ color: 0xf3d09a }),
    );
    for (const dx of [-0.18, 0.18])
      for (const dz of [-0.18, 0.18])
        piece('dojo-garden-lantern-corner', cube, 0.99, [0.07, 0.34, 0.07]).position.add(
          new THREE.Vector3(dx * scale, 0, dz * scale),
        );
    piece(
      'dojo-garden-lantern-cap',
      new THREE.ConeGeometry(0.51, 0.25, 4),
      1.28,
      [1, 1, 1],
    ).rotation.y = Math.PI / 4;
    piece('dojo-garden-lantern-finial', new THREE.SphereGeometry(0.075, 10, 6), 1.47, [1, 1, 1]);
  }
  lantern(-4.15, -11.8);
  lantern(-7.3, -23.2, 0.85);

  // A recessed water basin, bamboo spout and wooden dipper in the near court.
  mesh(
    'dojo-garden-basin-body',
    new THREE.CylinderGeometry(0.43, 0.5, 0.34, 18),
    darkStone,
    [-7.25, 0.13, -10.65],
  );
  mesh(
    'dojo-garden-basin-rim',
    new THREE.TorusGeometry(0.33, 0.1, 8, 28),
    stone,
    [-7.25, 0.3, -10.65],
  ).rotation.x = -Math.PI / 2;
  mesh(
    'dojo-garden-basin-water',
    new THREE.CircleGeometry(0.285, 32),
    water,
    [-7.25, 0.285, -10.65],
  ).rotation.x = -Math.PI / 2;
  const bamboo = std({ color: 0x899362, map: surfaces.wood.map, roughness: 0.9 });
  mesh(
    'dojo-garden-basin-spout-post',
    new THREE.CylinderGeometry(0.035, 0.045, 0.84, 10),
    bamboo,
    [-7.64, 0.42, -10.92],
  );
  const spout = mesh(
    'dojo-garden-basin-spout',
    new THREE.CylinderGeometry(0.033, 0.033, 0.55, 10),
    bamboo,
    [-7.4, 0.74, -10.92],
  );
  spout.rotation.z = Math.PI / 2;
  box('dojo-garden-dipper-handle', wood, [-7.22, 0.43, -10.65], [0.7, 0.025, 0.025]);
  mesh(
    'dojo-garden-dipper-cup',
    new THREE.CylinderGeometry(0.075, 0.067, 0.07, 12, 1, true),
    bamboo,
    [-6.9, 0.45, -10.65],
  );
  const waterThread = std({ color: 0xa2bcb2, roughness: 0.15, transparent: true, opacity: 0.45 });
  mesh(
    'dojo-garden-basin-trickle',
    new THREE.CylinderGeometry(0.004, 0.006, 0.42, 6),
    waterThread,
    [-7.14, 0.52, -10.92],
  );

  const planting = createGardenPlanting({ THREE, group: garden, std, surfaces });
  Object.assign(garden.userData, planting);
  box('dojo-garden-backdrop-ground', moss, [-5.7, -0.1, -37], [12, 0.12, 10]);
  const gardenLight = new THREE.PointLight(0xe4ebe2, 0.65, 24, 2);
  gardenLight.position.set(-5.7, 4.5, -17);
  garden.add(gardenLight);
  // Interior fixtures remain in the ceiling cutaway group; their light stays active.
  const ceiling = new THREE.MeshBasicMaterial({ color: 0xffeed3 });
  for (const x of [-3.6, 3.6]) {
    ceilingGroup.add(
      addM(new THREE.BoxGeometry(0.9, 0.08, 1.6), timber, x, 4.23, -1.5, { cast: false }),
    );
    ceilingGroup.add(
      addM(new THREE.BoxGeometry(0.78, 0.025, 1.48), ceiling, x, 4.18, -1.5, { cast: false }),
    );
    const light = new THREE.PointLight(0xffedda, 0.25, 10, 2);
    light.position.set(x, 3.9, -1.5);
    envGroup.add(light);
  }
  let time = 0;
  function update(dt) {
    time += dt;
    ripples.offset.x = (ripples.offset.x + dt * 0.008) % 1;
    for (const { koi, tail, phase } of fish) {
      const angle = time * 0.12 + phase;
      koi.position.set(-4.3 + Math.cos(angle) * 1.15, -0.13, -18.3 + Math.sin(angle) * 0.75);
      koi.rotation.y = Math.atan2(-0.75 * Math.cos(angle), -1.15 * Math.sin(angle));
      tail.rotation.y = Math.sin(time * 4 + phase) * 0.18;
    }
  }
  update(0);
  return update;
}
