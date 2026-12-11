import { createFerroviariosStageCrest } from './ferroviarios-stage-crest.js';
import { createFerroviariosSideExit, FERROVIARIOS_SIDE_EXIT } from './ferroviarios-side-exit.js';
import { createFerroviariosEntrance } from './ferroviarios-entrance.js';
import { createFerroviariosEquipment } from './ferroviarios-equipment.js';
import { createFerroviariosSurfaces } from './ferroviarios-surfaces.js';

// Photo-based reconstruction; dimensions are estimates, in metres.
// Looking towards the stage (-Z), windows are right and wall bars are left.
export function createFerroviariosHall({
  THREE,
  envGroup,
  std,
  ctex,
  crestTexture = null,
  chartTexture = null,
  muralTexture = null,
  founderTexture = null,
}) {
  const hall = new THREE.Group();
  hall.name = 'ferroviarios-hall';
  envGroup.add(hall);
  const roof = new THREE.Group();
  roof.name = 'ferroviarios-roof';
  hall.add(roof);
  const surfaces = createFerroviariosSurfaces({ THREE, std, ctex });
  const { plaster, lowerWall, floor, blueFloor, roofing } = surfaces;
  const neutral = std({ color: 0xcacbc1, roughness: 0.9 });
  const red = std({ color: 0x963c30 });
  const iron = std({ color: 0x292d2b, roughness: 0.84 });
  const wood = std({
    map: ctex(128, 512, (ctx, w, h) => {
      ctx.fillStyle = '#79502d';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 80; i++) {
        ctx.strokeStyle = i % 3 ? '#8a6038' : '#593a23';
        ctx.lineWidth = 0.5 + (i % 3) * 0.4;
        ctx.beginPath();
        ctx.moveTo(i * 1.7, 0);
        ctx.bezierCurveTo(i * 1.7 + 7, h * 0.3, i * 1.7 - 5, h * 0.7, i * 1.7, h);
        ctx.stroke();
      }
    }),
    roughness: 0.68,
  });
  function mesh(name, geo, mat, p, rotation = [0, 0, 0], parent = hall) {
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.position.set(...p);
    m.rotation.set(...rotation);
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  const cube = new THREE.BoxGeometry(1, 1, 1);
  function box(name, mat, p, size, parent = hall) {
    const m = mesh(name, cube, mat, p, undefined, parent);
    m.scale.set(...size);
    return m;
  }
  function batch(name, geo, mat, items, parent = hall) {
    const m = new THREE.InstancedMesh(geo, mat, items.length);
    m.name = name;
    const dummy = new THREE.Object3D();
    items.forEach(({ p, s, q }, i) => {
      dummy.position.set(...p);
      dummy.scale.set(...s);
      dummy.quaternion.copy(q || new THREE.Quaternion());
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function beam(a, b, width, depth = width) {
    const start = new THREE.Vector3(...a),
      end = new THREE.Vector3(...b);
    const d = end.clone().sub(start);
    return {
      p: start.add(end).multiplyScalar(0.5).toArray(),
      s: [width, d.length(), depth],
      q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()),
    };
  }
  function label(name, text, p, size, color, background, rotation = 0) {
    const tex = ctex(1024, 256, (ctx, w, h) => {
      if (background) {
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.fillStyle = color;
      ctx.font = 'bold 100px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, w / 2, h / 2, w - 24);
    });
    return mesh(
      name,
      new THREE.PlaneGeometry(...size),
      std({ map: tex, transparent: !background }),
      p,
      [0, rotation, 0],
    );
  }

  // One-metre interlocking plastic tiles, with the blue perimeter seen in the photos.
  const trainingWidth = 10.8,
    trainingLength = 26;
  box('ferroviarios-blue-perimeter', blueFloor, [0, -0.035, 0], [12.8, 0.07, 30]);
  box('ferroviarios-training-floor', floor, [0, -0.018, 1], [trainingWidth, 0.04, trainingLength]);

  // Wall bars stop three structural bays short of the stage.
  box('ferroviarios-ladder-wall', plaster, [-6.48, 3.05, 0], [0.18, 6.1, 30]);
  box('ferroviarios-ladder-dado', plaster, [-6.375, 1.08, 0], [0.035, 2.16, 30]);
  const pilasters = [],
    posts = [],
    rungs = [],
    mounts = [],
    brackets = [];
  for (let i = 0; i < 10; i++) {
    pilasters.push({ p: [-6.3, 3.05, -14.4 + i * 3.2], s: [0.16, 6.1, 0.19] });
  }
  batch('ferroviarios-wall-pilasters', cube, plaster, pilasters);
  for (let i = 0; i < 10; i++) {
    const z = -4.05 + i * 1.5;
    for (const side of [-1, 1]) {
      posts.push({ p: [-6.08, 1.8, z + side * 0.66], s: [0.14, 3.6, 0.09] });
      brackets.push(beam([-6.08, 2.9, z + side * 0.66], [-5.78, 3.58, z + side * 0.66], 0.085));
      for (const y of [0.45, 3.2])
        mounts.push({ p: [-6.23, y, z + side * 0.66], s: [0.3, 0.09, 0.09] });
    }
    for (let j = 0; j < 14; j++) {
      rungs.push(beam([-6, 0.14 + j * 0.205, z - 0.66], [-6, 0.14 + j * 0.205, z + 0.66], 0.035));
    }
    for (const [x, y] of [
      [-5.95, 3.19],
      [-5.79, 3.55],
    ]) {
      rungs.push(beam([x, y, z - 0.66], [x, y, z + 0.66], 0.035));
    }
  }
  batch('ferroviarios-ladder-posts', cube, wood, posts);
  batch('ferroviarios-ladder-mounts', cube, wood, mounts);
  batch('ferroviarios-ladder-top-brackets', cube, wood, brackets);
  batch('ferroviarios-ladder-rungs', new THREE.CylinderGeometry(1, 1, 1, 8), wood, rungs);

  createFerroviariosEquipment({ THREE, parent: hall, wood });

  // Right wall: real arched openings, red steel mullions and partly lowered grey blinds.
  const exitStart = FERROVIARIOS_SIDE_EXIT.z - FERROVIARIOS_SIDE_EXIT.width / 2;
  const exitEnd = FERROVIARIOS_SIDE_EXIT.z + FERROVIARIOS_SIDE_EXIT.width / 2;
  const windowWallRuns = [
    [-15, exitStart],
    [exitEnd, 15],
  ];
  for (const [start, end] of windowWallRuns) {
    box(
      'ferroviarios-window-dado',
      plaster,
      [6.45, 1.08, (start + end) / 2],
      [0.16, 2.16, end - start],
    );
  }
  const windowFrame = std({ color: 0x7d4942, roughness: 0.65 });
  const glazing = std({
    color: 0xc7e3ed,
    emissive: 0xa6c9df,
    emissiveIntensity: 0.38,
    roughness: 0.32,
    side: THREE.DoubleSide,
  });
  const blinds = std({ color: 0x929996, transparent: true, opacity: 0.72, depthWrite: false });
  const mullions = [],
    arches = [],
    reveals = [];
  // Fixed irregular drops keep the blinds varied without changing on scene switches.
  const blindDrops = [0.08, 1.25, 1.8, 0.7, 1.4, 1.05, 0.12, 1.65, 0.95];
  for (let i = 0; i < 9; i++) {
    const z = -12.8 + i * 3.2;
    if (i === 8) {
      createFerroviariosSideExit({ THREE, parent: hall, std, ctex, plaster });
      continue;
    }
    const shape = new THREE.Shape();
    shape.moveTo(-1.6, 2.16);
    shape.lineTo(1.6, 2.16);
    shape.lineTo(1.6, 6.1);
    shape.lineTo(-1.6, 6.1);
    shape.closePath();
    const arch = new THREE.Path();
    arch.moveTo(-0.94, 2.16);
    arch.lineTo(-0.94, 4.12);
    arch.quadraticCurveTo(0, 5.12, 0.94, 4.12);
    arch.lineTo(0.94, 2.16);
    arch.closePath();
    shape.holes.push(arch);
    mesh(
      'ferroviarios-window-wall',
      new THREE.ShapeGeometry(shape, 16),
      plaster,
      [6.43, 0, z],
      [0, -Math.PI / 2, 0],
    );
    const pane = new THREE.Shape();
    pane.moveTo(-0.94, 2.17);
    pane.lineTo(0.94, 2.17);
    pane.lineTo(0.94, 4.12);
    pane.quadraticCurveTo(0, 5.12, -0.94, 4.12);
    pane.closePath();
    mesh(
      'ferroviarios-arched-window',
      new THREE.ShapeGeometry(pane, 20),
      glazing,
      [6.47, 0, z],
      [0, -Math.PI / 2, 0],
    );
    for (const dz of [-0.94, -0.31, 0.31, 0.94]) {
      const top = 4.12 + 0.5 * (1 - (dz / 0.94) ** 2);
      mullions.push({ p: [6.36, (2.16 + top) / 2, z + dz], s: [0.055, top - 2.16, 0.035] });
    }
    for (const y of [2.18, 2.94, 3.66, 4.13])
      mullions.push({ p: [6.35, y, z], s: [0.06, 0.035, 1.88] });
    for (let j = 0; j < 24; j++) {
      const a = j / 24,
        b = (j + 1) / 24;
      arches.push(
        beam(
          [6.35, 4.12 + 2 * a * (1 - a), z - 0.94 + 1.88 * a],
          [6.35, 4.12 + 2 * b * (1 - b), z - 0.94 + 1.88 * b],
          0.025,
        ),
      );
    }
    reveals.push({ p: [6.31, 2.16, z], s: [0.3, 0.085, 2.02] });
    mesh(
      'ferroviarios-window-blind',
      new THREE.PlaneGeometry(2.13, blindDrops[i]),
      blinds,
      [6.27, 4.95 - blindDrops[i] / 2, z],
      [0, -Math.PI / 2, 0],
    );
    box('ferroviarios-blind-rail', neutral, [6.22, 4.95 - blindDrops[i], z], [0.065, 0.035, 2.18]);
    box('ferroviarios-blind-roller', neutral, [6.24, 4.98, z], [0.08, 0.08, 2.19]);
    mesh('ferroviarios-blind-cord', new THREE.CylinderGeometry(0.005, 0.005, 1.65, 4), neutral, [
      6.2,
      3.34,
      z + 1.1,
    ]);
  }
  // Close the half-bays at each end of the window wall.
  for (const z of [-14.7, 14.7])
    box('ferroviarios-window-end-pier', plaster, [6.43, 4.13, z], [0.16, 3.94, 0.6]);
  batch('ferroviarios-window-mullions', cube, windowFrame, mullions);
  batch('ferroviarios-window-arches', new THREE.CylinderGeometry(1, 1, 1, 6), windowFrame, arches);
  batch('ferroviarios-window-sills', cube, plaster, reveals);
  box('ferroviarios-red-wall-stripe', red, [-6.36, 2.2, 0], [0.055, 0.075, 30]);
  // Split at the metal exit so the stripe never crosses its doorway.
  for (const [start, end] of windowWallRuns)
    box(
      'ferroviarios-red-wall-stripe',
      red,
      [6.33, 2.2, (start + end) / 2],
      [0.055, 0.075, end - start],
    );

  // A smaller version of the dojo's original portrait sits between the third and fourth windows from the entrance.
  const founderFrame = std({ color: 0x35312b, roughness: 0.7 });
  box('ferroviarios-founder-frame', founderFrame, [6.385, 3.12, 1.6], [0.09, 0.996, 0.66]);
  mesh(
    'ferroviarios-founder-mount',
    new THREE.PlaneGeometry(0.6, 0.936),
    std({ color: 0xe9dfcc, roughness: 1 }),
    [6.333, 3.12, 1.6],
    [0, -Math.PI / 2, 0],
  );
  mesh(
    'ferroviarios-founder-portrait',
    new THREE.PlaneGeometry(0.492, (0.492 * 356) / 247),
    std({ map: founderTexture, roughness: 1 }),
    [6.328, 3.168, 1.6],
    [0, -Math.PI / 2, 0],
  );
  const founderName = ctex(1024, 128, (ctx, w, h) => {
    ctx.fillStyle = '#e9dfcc';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#241c17';
    ctx.font = '600 88px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Gichin Funakoshi', w / 2, h / 2, w - 64);
  });
  const founderCaption = mesh(
    'ferroviarios-founder-name',
    new THREE.PlaneGeometry(0.552, 0.069),
    std({ map: founderName, roughness: 1 }),
    [6.325, 2.73, 1.6],
    [0, -Math.PI / 2, 0],
  );
  founderCaption.userData.label = 'Gichin Funakoshi';
  for (const name of ['frame', 'mount', 'portrait', 'name']) {
    hall.getObjectByName(`ferroviarios-founder-${name}`).userData.dojoTopic = 'funakoshi';
  }

  // One-metre raised stage, red proscenium, and a heavy blue folded curtain.
  box('ferroviarios-stage-platform', plaster, [0, 0.5, -14.1], [10.1, 1, 2]);
  box('ferroviarios-stage-lip', std({ color: 0xb9b6a8 }), [0, 1.015, -13.08], [10.2, 0.09, 0.16]);
  box('ferroviarios-stage-back', iron, [0, 3.25, -14.85], [9.6, 4.5, 0.12]);
  const curtainGeo = new THREE.PlaneGeometry(9.25, 4.15, 320, 16);
  const cp = curtainGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i),
      y = cp.getY(i);
    const fold = Math.cos(x * Math.PI * 7.2);
    cp.setZ(i, fold * 0.09 + Math.sin(x * 2.3) * 0.025);
    cp.setY(i, y + (y < -1.8 ? Math.cos(x * 5) * 0.025 : 0));
  }
  curtainGeo.computeVertexNormals();
  mesh('ferroviarios-blue-stage-curtain', curtainGeo, surfaces.cloth(0x1d4e9a), [0, 3.13, -13.45]);
  for (const x of [-4.94, 4.94])
    box('ferroviarios-stage-red-jamb', red, [x, 3.22, -13.38], [0.25, 4.6, 0.25]);
  box('ferroviarios-stage-red-lintel', red, [0, 5.5, -13.38], [10.13, 0.25, 0.25]);
  for (const x of [-5.7, 5.7]) {
    box('ferroviarios-stage-side-wall', plaster, [x, 3.05, -14.95], [1.4, 6.1, 0.16]);
    box('ferroviarios-red-wall-stripe', red, [x, 2.2, -14.84], [1.4, 0.075, 0.04]);
  }
  box('ferroviarios-stage-upper-wall', plaster, [0, 5.98, -14.95], [10.1, 1, 0.16]);
  // Side access beside the stage, with short steps to the platform.
  box(
    'ferroviarios-stage-access',
    std({ color: 0x454e45 }),
    [5.66, 1.1, -14.83],
    [0.96, 2.2, 0.04],
  );
  for (let i = 0; i < 4; i++)
    box(
      'ferroviarios-stage-step',
      neutral,
      [5.66, (i + 1) * 0.125, -13.1 - i * 0.3],
      [0.9, (i + 1) * 0.25, 0.3],
    );
  for (const x of [-5.25, 5.25])
    box('ferroviarios-stage-speaker', iron, [x, 2.9, -14.72], [0.2, 0.66, 0.17]);

  createFerroviariosStageCrest({ THREE, parent: hall, plaster, red, crestTexture });

  createFerroviariosEntrance({
    THREE,
    parent: hall,
    std,
    ctex,
    plaster,
    lowerWall,
    neutral,
    wood,
    chartTexture,
  });
  label(
    'ferroviarios-exit-sign',
    'SAÍDA',
    [-4.55, 2.64, 14.65],
    [0.66, 0.165],
    '#ffffff',
    '#35644a',
    Math.PI,
  );
  const highCurtain = new THREE.PlaneGeometry(12.45, 2.65, 180, 1);
  const hp = highCurtain.attributes.position;
  for (let i = 0; i < hp.count; i++) hp.setZ(i, Math.cos(hp.getX(i) * 13) * 0.045);
  highCurtain.computeVertexNormals();
  mesh(
    'ferroviarios-entrance-high-curtain',
    highCurtain,
    surfaces.cloth(0xcecec4),
    [0, 4.66, 14.74],
    [0, Math.PI, 0],
  );
  mesh(
    'ferroviarios-entrance-sports-mural',
    new THREE.PlaneGeometry(8, 8 / 3),
    std({ map: muralTexture, transparent: true, depthWrite: false }),
    [0.85, 1.9, 14.8],
    [0, Math.PI, 0],
  );
  label(
    'ferroviarios-entrance-history',
    '1930 — 2005 · 75 ANOS DE HISTÓRIA',
    [4.3, 3.16, 14.72],
    [2.4, 0.16],
    '#983d32',
    null,
    Math.PI,
  );

  // Pale ceiling panels in the latest photo, with black rafters and fine steel ties.
  const rise = 1.85,
    half = 6.5;
  for (const sign of [-1, 1]) {
    mesh(
      'ferroviarios-roof-slope',
      new THREE.PlaneGeometry(Math.hypot(half, rise), 30.3),
      roofing,
      [(sign * half) / 2, 6.1 + rise / 2, 0],
      [-Math.PI / 2, sign * Math.atan2(rise, half), 0],
      roof,
    );
    const gable = new THREE.Shape();
    gable.moveTo(-6.5, 6.1);
    gable.lineTo(6.5, 6.1);
    gable.lineTo(0, 7.95);
    gable.closePath();
    mesh(
      'ferroviarios-gable',
      new THREE.ShapeGeometry(gable),
      plaster,
      [0, 0, sign * 15],
      [0, sign > 0 ? Math.PI : 0, 0],
    );
  }
  const trusses = [],
    ties = [],
    purlins = [],
    wallBeams = [];
  for (let bay = 0; bay < 10; bay++) {
    const z = -14.4 + bay * 3.2;
    // Black vertical beams are exposed only on the ladder side, not the window wall.
    wallBeams.push({ p: [-6.19, 3.05, z], s: [0.18, 6.1, 0.16] });
    trusses.push(
      beam([-6.4, 6.04, z], [0, 7.86, z], 0.12, 0.16),
      beam([0, 7.86, z], [6.4, 6.04, z], 0.12, 0.16),
    );
    ties.push(beam([-6.4, 6.04, z], [6.4, 6.04, z], 0.032));
    ties.push(beam([0, 6.04, z], [0, 7.86, z], 0.025));
  }
  for (let x = -6; x <= 6; x += 1.5)
    purlins.push({ p: [x, 7.9 - (Math.abs(x) * rise) / half, 0], s: [0.065, 0.09, 30] });
  // These remain when the roof cuts away, like the other walls.
  batch('ferroviarios-black-wall-beams', cube, iron, wallBeams);
  batch('ferroviarios-steel-trusses', cube, iron, trusses, roof);
  batch('ferroviarios-truss-ties', cube, iron, ties, roof);
  batch('ferroviarios-roof-purlins', cube, iron, purlins, roof);
  const shade = std({ color: 0x9ca59d, metalness: 0.3, roughness: 0.65 });
  const bulb = new THREE.MeshBasicMaterial({ color: 0xfff1cf });
  for (const z of [-10.5, -3.5, 3.5, 10.5]) {
    for (const x of [-2.9, 2.9]) {
      mesh(
        'ferroviarios-lamp-cable',
        new THREE.CylinderGeometry(0.012, 0.012, 0.8, 5),
        iron,
        [x, 6.3, z],
        undefined,
        roof,
      );
      mesh(
        'ferroviarios-pendant-shade',
        new THREE.CylinderGeometry(0.12, 0.32, 0.24, 20, 1, true),
        shade,
        [x, 5.81, z],
        undefined,
        roof,
      );
      mesh(
        'ferroviarios-pendant-light',
        new THREE.CircleGeometry(0.285, 20),
        bulb,
        [x, 5.685, z],
        [-Math.PI / 2, 0, 0],
        roof,
      );
    }
    box('ferroviarios-fluorescent-batten', neutral, [0, 7.3, z + 1.3], [0.16, 0.08, 1.25], roof);
    box('ferroviarios-fluorescent-tube', bulb, [0, 7.25, z + 1.3], [0.09, 0.035, 1.15], roof);
    const light = new THREE.PointLight(0xfff0d7, 0.28, 12, 2);
    light.position.set(0, 5.55, z);
    hall.add(light);
  }
  surfaces.applyScale(hall);
  // Keep the existing orbit controls useful when looking down through the roof.
  return {
    prepare(camera) {
      roof.visible = camera.position.y < 6;
    },
  };
}
