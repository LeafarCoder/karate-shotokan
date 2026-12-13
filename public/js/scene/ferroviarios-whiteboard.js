import { hallPrimitives } from './ferroviarios-primitives.js';
export function createFerroviariosWhiteboard({ THREE, parent, std, ctex, chartTexture }) {
  const g = new THREE.Group();
  g.name = 'ferroviarios-whiteboard-area';
  g.position.z = 0.6;
  parent.add(g);
  const { box, mesh, plane, beam, tube, instances, cube } = hallPrimitives(THREE, g);
  const metal = std({ color: 0xb9bdb9, metalness: 0.65, roughness: 0.45 }),
    dark = std({ color: 0x343936, roughness: 0.8 });
  const timber = std({
    map: ctex(256, 512, (c, w, h) => {
      c.fillStyle = '#95764c';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 180; i++) {
        c.strokeStyle = i % 2 ? 'rgba(35,24,12,.07)' : 'rgba(255,237,192,.1)';
        c.beginPath();
        c.moveTo(i * 1.49, 0);
        c.bezierCurveTo(i * 1.49 + 4, 200, i * 1.49 - 4, 350, i * 1.49, h);
        c.stroke();
      }
    }),
    roughness: 0.7,
  });
  const z = 12.05;
  const backing = std({ color: 0xb6a16c, roughness: 0.86 });
  box('ferroviarios-board-backing', backing, [-6.255, 1.19, z], [0.06, 1.23, 2.64]);
  const ribs = [];
  for (let i = 0; i < 47; i++)
    ribs.push({ p: [-6.208, 1.19, z - 1.29 + i * 0.056], s: [0.027, 1.17, 0.027] });
  instances('ferroviarios-backing-ribs', cube, std({ color: 0xcebc87, roughness: 0.86 }), ribs);
  for (const yy of [0.575, 1.805])
    box('ferroviarios-backing-trim', backing, [-6.19, yy, z], [0.035, 0.035, 2.69]);
  const boardZ = 12.1;
  box('ferroviarios-information-board-frame', metal, [-6.15, 1.76, boardZ], [0.065, 0.91, 1.22]);
  const board = ctex(1024, 768, (c, w, h) => {
    c.fillStyle = '#e3e3da';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 350; i++) {
      c.fillStyle = `rgba(92,96,92,${0.015 + (i % 5) * 0.004})`;
      c.fillRect((i * 73.19) % w, (i * 31.71) % h, 22 + (i % 8) * 6, 18 + (i % 5) * 13);
    }
    c.strokeStyle = 'rgba(62,66,61,.32)';
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(510, 410, 150, 190, -0.3, 0, Math.PI * 2);
    c.moveTo(430, 270);
    c.lineTo(460, 220);
    c.lineTo(450, 120);
    c.moveTo(650, 270);
    c.ellipse(650, 270, 45, 75, 0.2, 0, Math.PI * 2);
    c.moveTo(890, 175);
    c.lineTo(920, 230);
    c.lineTo(950, 175);
    c.stroke();
  });
  plane(
    'ferroviarios-information-board',
    std({ map: board, roughness: 0.88 }),
    [-6.111, 1.76, boardZ],
    1.175,
    0.865,
    Math.PI / 2,
  );
  for (const dz of [-0.592, 0.592])
    for (const yy of [1.32, 2.2])
      box(
        'ferroviarios-board-corner',
        std({ color: 0x858d87 }),
        [-6.104, yy, boardZ + dz],
        [0.024, 0.055, 0.055],
      );
  box('ferroviarios-board-pen-tray', metal, [-6.075, 1.295, boardZ], [0.15, 0.025, 1.16]);
  for (let i = 0; i < 3; i++) {
    box(
      'ferroviarios-board-marker',
      std({ color: 0xe9e9de }),
      [-6.045, 1.319, 12.25 + i * 0.16],
      [0.018, 0.018, 0.14],
    );
    box('ferroviarios-marker-cap', dark, [-6.045, 1.319, 12.31 + i * 0.16], [0.021, 0.021, 0.027]);
  }
  box(
    'ferroviarios-board-yellow-card',
    std({ color: 0xd8bc35 }),
    [-6.036, 1.34, 11.72],
    [0.08, 0.04, 0.11],
  );
  for (const [dz, color] of [
    [-0.49, 0x39a74d],
    [-0.55, 0xd3ac1d],
  ]) {
    const m = mesh(
      'ferroviarios-board-magnet',
      new THREE.CylinderGeometry(0.022, 0.022, 0.012, 16),
      std({ color }),
      [-6.09, 2.12, boardZ + dz],
    );
    m.rotation.z = Math.PI / 2;
  }
  tube(
    'ferroviarios-board-hanging-loop',
    dark,
    [
      [-6.082, 2.12, 11.58],
      [-6.08, 1.94, 11.58],
      [-6.08, 1.9, 11.62],
      [-6.08, 2.11, 11.62],
    ],
    0.003,
  );
  box(
    'ferroviarios-karate-chart-frame',
    std({ color: 0xd4d0bd }),
    [-6.16, 1.78, 11.28],
    [0.055, 0.61, 0.34],
  );
  plane(
    'ferroviarios-karate-chart',
    std({ map: chartTexture, roughness: 0.85 }),
    [-6.124, 1.78, 11.28],
    0.3,
    (0.3 * 1938) / 1454,
    Math.PI / 2,
  );
  // Fixed face and hands: decoration, independent of animation playback.
  const face = ctex(512, 512, (c, w, h) => {
    c.fillStyle = '#eeeede';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#333632';
    for (let i = 0; i < 60; i++) {
      let a = (i * Math.PI) / 30;
      c.lineWidth = i % 5 ? 1 : 3;
      c.beginPath();
      c.moveTo(256 + Math.sin(a) * 228, 256 - Math.cos(a) * 228);
      c.lineTo(256 + Math.sin(a) * (i % 5 ? 220 : 210), 256 - Math.cos(a) * (i % 5 ? 220 : 210));
      c.stroke();
    }
    c.fillStyle = '#30332f';
    c.font = '46px Arial';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) {
      let a = (i * Math.PI) / 6;
      c.fillText(String(i), 256 + Math.sin(a) * 182, 256 - Math.cos(a) * 182);
    }
    c.lineCap = 'round';
    for (const [a, l, width] of [
      [-Math.PI / 3, 115, 8],
      [(Math.PI * 4) / 3, 180, 6],
      [Math.PI / 2, 195, 2],
    ]) {
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(256, 256);
      c.lineTo(256 + Math.sin(a) * l, 256 - Math.cos(a) * l);
      c.stroke();
    }
  });
  const clock = mesh(
    'ferroviarios-wall-clock',
    new THREE.CylinderGeometry(0.18, 0.18, 0.04, 40),
    metal,
    [-6.18, 2.7, 12.1],
  );
  clock.rotation.z = Math.PI / 2;
  const clockFace = mesh(
    'ferroviarios-clock-face',
    new THREE.CircleGeometry(0.166, 40),
    std({ map: face, roughness: 0.65 }),
    [-6.153, 2.7, 12.1],
  );
  clockFace.rotation.y = Math.PI / 2;
  const support = new THREE.Group();
  support.name = 'ferroviarios-entrance-support';
  g.add(support);
  for (let i = 0; i < 6; i++) {
    const zz = z - 1.075 + i * 0.43;
    box('ferroviarios-shelf-pad-rim', metal, [-6.015, 0.925, zz], [0.43, 0.04, 0.412], support);
    box('ferroviarios-shelf-pad-top', timber, [-6.015, 0.947, zz], [0.404, 0.008, 0.386], support);
    for (const side of [-1, 1]) {
      const vz = zz + side * 0.15;
      beam(
        'ferroviarios-shelf-wall-support',
        dark,
        [-6.23, 0.58, vz],
        [-6.23, 0.91, vz],
        0.025,
        support,
      );
      beam(
        'ferroviarios-shelf-diagonal',
        dark,
        [-6.23, 0.58, vz],
        [-5.83, 0.9, vz],
        0.023,
        support,
      );
    }
  }
  // Small portable items, with most of the six pads left clear.
  const bottle = mesh(
    'ferroviarios-burgundy-bottle',
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.035, 0),
        new THREE.Vector2(0.04, 0.04),
        new THREE.Vector2(0.033, 0.2),
        new THREE.Vector2(0.021, 0.25),
        new THREE.Vector2(0.021, 0.29),
      ],
      16,
    ),
    std({ color: 0x58292c, roughness: 0.6 }),
    [-5.98, 0.951, 11.23],
  );
  mesh(
    'ferroviarios-bottle-cap',
    new THREE.CylinderGeometry(0.022, 0.022, 0.025, 16),
    dark,
    [-5.98, 1.25, 11.23],
  );
  for (const [zz, color] of [
    [11.03, 0x9c303e],
    [12.35, 0x55585e],
  ]) {
    const fabric = new THREE.PlaneGeometry(0.21, 0.23, 8, 8),
      fv = fabric.attributes.position;
    for (let i = 0; i < fv.count; i++)
      fv.setZ(i, 0.009 * Math.cos(fv.getX(i) * 65) + 0.007 * Math.sin(fv.getY(i) * 80));
    fabric.computeVertexNormals();
    const cloth = mesh(
      'ferroviarios-shelf-cloth',
      fabric,
      std({ color, roughness: 1, side: THREE.DoubleSide }),
      [-5.99, 0.972, zz],
    );
    cloth.rotation.set(-Math.PI / 2, 0, 0.23);
  }
  for (let i = 0; i < 3; i++) {
    const paper = box(
      'ferroviarios-shelf-papers',
      std({ color: 0xdedfd7 }),
      [-5.95, 0.954 + i * 0.003, 11.65],
      [0.23, 0.002, 0.18],
    );
    paper.rotation.y = 0.11 + i * 0.02;
  }
  const orange = std({ color: 0xd64b20, roughness: 0.8 });
  for (let i = 0; i < 2; i++) {
    box('ferroviarios-cone-base', orange, [-5.85, 0.025 + i * 0.045, 10.48], [0.3, 0.05, 0.3]);
    mesh('ferroviarios-training-cone', new THREE.CylinderGeometry(0.025, 0.12, 0.43, 20), orange, [
      -5.85,
      0.265 + i * 0.06,
      10.48,
    ]);
  }
  box(
    'ferroviarios-white-switch',
    std({ color: 0xd7d8ce }),
    [-6.19, 2.05, 10.93],
    [0.08, 0.09, 0.08],
  );
  const aid = ctex(128, 160, (c, w, h) => {
    c.fillStyle = '#39794e';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#eeeedd';
    c.fillRect(48, 22, 32, 105);
    c.fillRect(20, 59, 88, 32);
  });
  plane(
    'ferroviarios-first-aid-sign',
    std({ map: aid }),
    [-6.2, 2.3, 10.85],
    0.13,
    0.17,
    Math.PI / 2,
  );
  // Short white rail fixture beyond the black column, visible beside the board in P9.
  for (let i = 0; i < 6; i++)
    box(
      'ferroviarios-white-storage-rail',
      std({ color: 0xd9dcd2 }),
      [-6.12, 0.5 + i * 0.27, 10],
      [0.065, 0.04, 0.55],
    );
  tube(
    'ferroviarios-storage-hook',
    dark,
    [
      [-6.08, 1.56, 10.05],
      [-5.99, 1.54, 10.05],
      [-5.97, 1.47, 10.05],
    ],
    0.008,
  );
  const hanging = mesh(
    'ferroviarios-hanging-garment',
    new THREE.SphereGeometry(1, 12, 10),
    std({ color: 0x283336, roughness: 1 }),
    [-6.0, 1.12, 10.05],
  );
  hanging.scale.set(0.12, 0.28, 0.15);
  tube(
    'ferroviarios-garment-loop',
    dark,
    [
      [-6.0, 1.35, 10.02],
      [-5.99, 1.48, 10.05],
      [-6.0, 1.35, 10.1],
    ],
    0.006,
  );
}
