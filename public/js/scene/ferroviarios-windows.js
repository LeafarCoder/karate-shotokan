import { hallPrimitives } from './ferroviarios-primitives.js';
import { createFerroviariosSideExit, FERROVIARIOS_SIDE_EXIT } from './ferroviarios-side-exit.js';
export const FERROVIARIOS_WINDOWS = Object.freeze({
  centres: Array.from({ length: 9 }, (_, i) => -13.1 + i * 2.85),
  founderZ: -0.275,
});
export function createFerroviariosWindows({ THREE, parent, std, ctex, plaster, panelling }) {
  const { box, mesh, plane, tube, instances, cube } = hallPrimitives(THREE, parent);
  const frame = std({ color: 0x8c4540, roughness: 0.73 }),
    white = std({ color: 0xcacbc1, roughness: 0.9 });
  const sheet = ctex(256, 512, (c, w, h) => {
    c.fillStyle = '#8c8d86';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 35; i++) {
      c.strokeStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(24,28,25,.07)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, i * 17);
      c.bezierCurveTo(85, i * 17 + 10, 170, i * 17 - 8, w, i * 17 + 7);
      c.stroke();
    }
  });
  const glass = Array.from({ length: 4 }, (_, i) =>
    std({
      map: sheet,
      color: [0xb9c0bd, 0x9ca6a3, 0xabb6b3, 0xb7bbb4][i],
      emissive: 0xc3e6ff,
      emissiveIntensity: 0.58 + i * 0.04,
      roughness: 0.78,
      side: THREE.DoubleSide,
    }),
  );
  const darkness = std({
    color: 0xbacddd,
    emissive: 0x647990,
    roughness: 1,
    side: THREE.DoubleSide,
  });
  const blindMat = std({
    map: ctex(128, 256, (c, w, h) => {
      c.fillStyle = '#9a9c92';
      c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) {
        c.fillStyle = 'rgba(55,58,50,.045)';
        c.fillRect(0, y, w, 1);
      }
    }),
    emissive: 0x7d8079,
    emissiveIntensity: 0.39,
    roughness: 1,
    side: THREE.DoubleSide,
  });
  const drops = [1.8, 2.32, 1.74, 1.65, 1.1, 0.95, 1.74];
  const bars = [],
    arches = [],
    sills = [];
  const exitStart = FERROVIARIOS_SIDE_EXIT.z - FERROVIARIOS_SIDE_EXIT.width / 2,
    exitEnd = FERROVIARIOS_SIDE_EXIT.z + FERROVIARIOS_SIDE_EXIT.width / 2;
  for (const [a, b] of [
    [-15, exitStart],
    [exitEnd, 15],
  ]) {
    box('ferroviarios-window-dado', panelling, [6.45, 1.08, (a + b) / 2], [0.16, 2.16, b - a]);
    box('ferroviarios-panelling-cap', white, [6.33, 2.175, (a + b) / 2], [0.095, 0.035, b - a]);
  }
  for (const [i, z] of FERROVIARIOS_WINDOWS.centres.entries()) {
    const shape = new THREE.Shape();
    shape.moveTo(-1.425, 2.16);
    shape.lineTo(1.425, 2.16);
    shape.lineTo(1.425, 6.1);
    shape.lineTo(-1.425, 6.1);
    shape.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-0.94, 2.16);
    hole.lineTo(-0.94, 4.12);
    hole.quadraticCurveTo(0, 5.12, 0.94, 4.12);
    hole.lineTo(0.94, 2.16);
    hole.closePath();
    shape.holes.push(hole);
    const wall = mesh('ferroviarios-window-wall', new THREE.ShapeGeometry(shape, 20), plaster, [
      6.43,
      0,
      z,
    ]);
    wall.rotation.y = -Math.PI / 2;
    box('ferroviarios-window-recess-background', darkness, [6.81, 3.5, z], [0.025, 2.9, 2.6]);
    const group = new THREE.Group();
    group.name = 'ferroviarios-arched-window';
    group.position.z = z;
    group.userData.windowFromDoor = 9 - i;
    parent.add(group);
    const levels = [2.17, 2.88, 3.55, 4.12];
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 3; col++) {
        const open = i === 8 && row === 2 && col === 1;
        const m = plane(
          open ? 'ferroviarios-open-window-cell' : 'ferroviarios-window-pane',
          open ? darkness : glass[(i + row + col) % 4],
          [open ? 6.72 : 6.48, (levels[row] + levels[row + 1]) / 2, (col - 1) * 0.625],
          0.607,
          levels[row + 1] - levels[row] + 0.012,
          -Math.PI / 2,
          group,
        );
        m.userData.openAperture = open;
      }
    for (let col = 0; col < 3; col++) {
      const a = -0.94 + (col * 1.88) / 3,
        b = a + 1.88 / 3,
        top = (t) => 4.12 + 0.5 * (1 - (t / 0.94) ** 2);
      const s = new THREE.Shape();
      s.moveTo(a, 4.12);
      s.lineTo(b, 4.12);
      for (let j = 0; j <= 8; j++) {
        const v = b - ((b - a) * j) / 8;
        s.lineTo(v, top(v));
      }
      s.closePath();
      const open = i === 8 && col < 2;
      const m = mesh(
        open ? 'ferroviarios-open-window-cell' : 'ferroviarios-window-pane',
        new THREE.ShapeGeometry(s),
        open ? darkness : glass[i % 4],
        [open ? 6.72 : 6.48, 0, 0],
        group,
      );
      m.rotation.y = -Math.PI / 2;
      m.userData.openAperture = open;
    }
    for (const dz of [-0.94, -0.313, 0.313, 0.94])
      bars.push({
        p: [6.36, (2.16 + 4.12 + 0.5 * (1 - (dz / 0.94) ** 2)) / 2, z + dz],
        s: [0.055, 4.12 + 0.5 * (1 - (dz / 0.94) ** 2) - 2.16, 0.035],
      });
    for (const y of [2.18, 2.89, 3.56, 4.13])
      bars.push({ p: [6.35, y, z], s: [0.06, 0.035, 1.88] });
    const arc = [];
    for (let j = 0; j <= 24; j++) {
      const t = j / 24;
      arc.push([6.35, 4.12 + 2 * t * (1 - t), z - 0.94 + 1.88 * t]);
    }
    tube('ferroviarios-window-arch', frame, arc, 0.015);
    for (const sign of [-1, 1])
      box('ferroviarios-window-reveal', plaster, [6.48, 3.14, z + sign * 0.97], [0.3, 1.96, 0.07]);
    sills.push({ p: [6.31, 2.16, z], s: [0.3, 0.085, 2.02] });
    box('ferroviarios-window-latch', white, [6.29, 3.48, z], [0.045, 0.17, 0.025]);
    if (i < 7) {
      const drop = drops[i];
      plane(
        'ferroviarios-window-blind',
        blindMat,
        [6.27, 4.92 - drop / 2, z],
        2.08,
        drop,
        -Math.PI / 2,
      );
      box('ferroviarios-blind-rail', white, [6.22, 4.92 - drop, z], [0.065, 0.035, 2.14]);
      box('ferroviarios-blind-roller', white, [6.24, 4.95, z], [0.08, 0.08, 2.17]);
      tube(
        'ferroviarios-blind-cord',
        white,
        [
          [6.19, 4.95, z + 1.08],
          [6.19, 2.0, z + 1.08],
          [6.19, 1.94, z + 1.12],
          [6.19, 2.0, z + 1.16],
          [6.19, 4.95, z + 1.16],
        ],
        0.0035,
      );
    }
  }
  instances('ferroviarios-window-mullions', cube, frame, bars);
  instances('ferroviarios-window-sills', cube, plaster, sills);
  for (const [a, b] of [
    [-15, -14.525],
    [11.125, 11.2],
    [14.4, 15],
  ])
    box('ferroviarios-window-end-pier', plaster, [6.43, 4.13, (a + b) / 2], [0.16, 3.94, b - a]);
  // Narrow, interrupted remnants of the old stripe peek above the new white cap.
  for (const [a, b] of [
    [-12.4, -11.8],
    [-8, -7.4],
    [-1.1, -0.4],
    [5.1, 5.5],
    [10.45, 10.8],
  ])
    box('ferroviarios-old-red-paint', frame, [6.31, 2.202, (a + b) / 2], [0.012, 0.013, b - a]);
  createFerroviariosSideExit({ THREE, parent, std, ctex, plaster });
  // Individual wall anchors and the hanging ropes seen near the stage end.
  for (const z of [-8.7, -5.7, 2.7])
    box('ferroviarios-window-wall-hook', white, [6.27, 5.15, z], [0.13, 0.055, 0.06]);
  const exitMarker = ctex(128, 64, (c, w, h) => {
    c.fillStyle = '#33654c';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#e3e9dc';
    c.fillRect(30, 27, 65, 10);
    c.beginPath();
    c.moveTo(20, 32);
    c.lineTo(45, 12);
    c.lineTo(45, 52);
    c.fill();
  });
  plane(
    'ferroviarios-window-exit-marker',
    std({ map: exitMarker }),
    [6.25, 4.85, 2.6],
    0.18,
    0.09,
    -Math.PI / 2,
  );
  const rope = std({ color: 0x60645b, roughness: 1 });
  for (let i = 0; i < 3; i++)
    tube(
      'ferroviarios-hanging-rope',
      rope,
      [
        [3.1 + i * 0.36, 6.15, -10.1],
        [4.3 + i * 0.2, 4.25, -9.6],
        [5.2, 3.95 + i * 0.18, -8.6],
        [6.19, 4.8, -7.8],
      ],
      0.008,
    );
  const timber = std({ color: 0x8e7047, roughness: 0.8 });
  box('ferroviarios-stage-side-bench', timber, [5.95, 0.49, -11.4], [0.59, 0.07, 1.4]);
  for (const z of [-11.98, -10.82])
    box('ferroviarios-bench-leg', timber, [5.95, 0.245, z], [0.48, 0.46, 0.07]);
  mesh(
    'ferroviarios-green-ball',
    new THREE.SphereGeometry(0.11, 16, 12),
    std({ color: 0x5d9954, roughness: 0.85 }),
    [5.85, 0.115, -11.15],
  );
}
