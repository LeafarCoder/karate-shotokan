import { createFerroviariosStageCrest } from './ferroviarios-stage-crest.js';
import { createFerroviariosWindows, FERROVIARIOS_WINDOWS } from './ferroviarios-windows.js';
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
  // The actual colour boundary follows the interlocking teeth, with no raised edges.
  const matOutline = new THREE.Shape();
  const corners = [
    [-trainingWidth / 2, -14],
    [trainingWidth / 2, -14],
    [trainingWidth / 2, 12],
    [-trainingWidth / 2, 12],
  ];
  matOutline.moveTo(...corners[0]);
  for (let edge = 0; edge < 4; edge++) {
    const a = corners[edge],
      b = corners[(edge + 1) % 4],
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      length = Math.hypot(dx, dy),
      n = Math.round(length * 16);
    for (let i = 0; i < n; i++)
      for (const [part, depth] of [
        [0.2, 0],
        [0.35, 0.014],
        [0.65, 0.014],
        [0.8, 0],
        [1, 0],
      ]) {
        const t = (i + part) / n,
          off = depth * (i % 2 ? 1 : -1);
        matOutline.lineTo(a[0] + dx * t + (dy / length) * off, a[1] + dy * t - (dx / length) * off);
      }
  }
  matOutline.closePath();
  mesh(
    'ferroviarios-training-floor',
    new THREE.ShapeGeometry(matOutline),
    floor,
    [0, 0.002, 0],
    [-Math.PI / 2, 0, 0],
  );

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

  createFerroviariosWindows({
    THREE,
    parent: hall,
    std,
    ctex,
    plaster,
    panelling: surfaces.panelling,
  });
  box('ferroviarios-red-wall-stripe', red, [-6.36, 2.2, 0], [0.055, 0.075, 30]);

  // A smaller version of the dojo's original portrait sits between the fourth and fifth full windows in the new photos.
  const founderFrame = std({ color: 0x35312b, roughness: 0.7 });
  box(
    'ferroviarios-founder-frame',
    founderFrame,
    [6.385, 3.12, FERROVIARIOS_WINDOWS.founderZ],
    [0.09, 0.996, 0.66],
  );
  mesh(
    'ferroviarios-founder-mount',
    new THREE.PlaneGeometry(0.6, 0.936),
    std({ color: 0xe9dfcc, roughness: 1 }),
    [6.333, 3.12, FERROVIARIOS_WINDOWS.founderZ],
    [0, -Math.PI / 2, 0],
  );
  mesh(
    'ferroviarios-founder-portrait',
    new THREE.PlaneGeometry(0.492, (0.492 * 356) / 247),
    std({ map: founderTexture, roughness: 1 }),
    [6.328, 3.168, FERROVIARIOS_WINDOWS.founderZ],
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
    [6.325, 2.73, FERROVIARIOS_WINDOWS.founderZ],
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
    const drape = (2.075 - y) / 4.15;
    const fold =
      x * Math.PI * 7.2 +
      0.65 * Math.sin(3.43 * x) +
      0.27 * Math.sin(9.14 * x) +
      drape * (0.91 * Math.sin(x * 3.1) + 0.52 * Math.cos(4.5 * y + x));
    const thickness = 0.089 + 0.017 * Math.sin(x * 1.6) + 0.012 * Math.cos(x * 7.4);
    cp.setZ(
      i,
      thickness * (Math.cos(fold) + 0.16 * Math.sin(2 * fold)) + 0.033 * Math.sin(x * 2.3),
    );
    cp.setY(i, y + drape ** 4 * (0.018 * Math.cos(x * 5) + 0.011 * Math.sin(fold)));
  }
  curtainGeo.computeVertexNormals();
  // Retain shadows deep in the gathers even under the diffuse ceiling lights.
  const lining = [];
  for (let i = 0; i < cp.count; i++) {
    const value = 0.79 + 0.26 * THREE.MathUtils.smoothstep(cp.getZ(i), -0.11, 0.082);
    const hem = cp.getY(i) < -2 ? 0.79 : 1;
    lining.push(value * hem, value * hem, value * hem);
  }
  curtainGeo.setAttribute('color', new THREE.Float32BufferAttribute(lining, 3));
  const fabric = surfaces.cloth(0x2356a5);
  fabric.vertexColors = true;
  mesh('ferroviarios-blue-stage-curtain', curtainGeo, fabric, [0, 3.13, -13.45]);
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
    crestTexture,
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
  const highCurtain = new THREE.PlaneGeometry(12.45, 2.65, 420, 1);
  const hp = highCurtain.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const phase = ((hp.getX(i) + 6.225) / 0.18) % 1;
    hp.setZ(i, phase > 0.2 && phase < 0.55 ? 0.024 : 0);
  }
  box('ferroviarios-cladding-fixing-strip', neutral, [0, 3.34, 14.68], [12.45, 0.045, 0.025]);
  const fixings = [];
  for (let x = -6; x <= 6; x += 0.3)
    fixings.push({ p: [x, 3.34, 14.66], s: [0.012, 0.012, 0.008] });
  batch('ferroviarios-cladding-screws', cube, iron, fixings);
  highCurtain.computeVertexNormals();
  mesh(
    'ferroviarios-entrance-high-cladding',
    highCurtain,
    std({ color: 0xd3d4ca, roughness: 0.9, side: THREE.DoubleSide, flatShading: true }),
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
    '75 ANOS DE HISTÓRIA',
    [4.05, 3.12, 14.72],
    [1.4, 0.16],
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
  const shade = std({ color: 0xd4d8cf, metalness: 0.25, roughness: 0.6 });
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
        new THREE.CylinderGeometry(0.14, 0.205, 0.08, 20, 1, true),
        shade,
        [x, 5.74, z],
        undefined,
        roof,
      );
      mesh(
        'ferroviarios-pendant-light',
        new THREE.CircleGeometry(0.19, 20),
        bulb,
        [x, 5.695, z],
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
