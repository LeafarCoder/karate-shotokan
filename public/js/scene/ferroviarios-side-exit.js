import { hallPrimitives } from './ferroviarios-primitives.js';
export const FERROVIARIOS_SIDE_EXIT = Object.freeze({
  z: 12.8,
  width: 1.86,
  height: 2.4,
  bayWidth: 3.2,
});
export function createFerroviariosSideExit({ THREE, parent, std, ctex, plaster }) {
  const { z, width, height, bayWidth } = FERROVIARIOS_SIDE_EXIT;
  const g = new THREE.Group();
  g.name = 'ferroviarios-window-side-exit';
  parent.add(g);
  const { box, mesh, plane, tube, instances, cube } = hallPrimitives(THREE, g);
  const dark = std({ color: 0x303e3b, metalness: 0.2, roughness: 0.7 }),
    trim = std({ color: 0x65706b, metalness: 0.4, roughness: 0.6 }),
    red = std({ color: 0xa43d39, roughness: 0.6 });
  // Upper wall has a real arched transom, separate from the full windows.
  const wall = new THREE.Shape();
  wall.moveTo(-1.6, height);
  wall.lineTo(1.6, height);
  wall.lineTo(1.6, 6.1);
  wall.lineTo(-1.6, 6.1);
  wall.closePath();
  const opening = new THREE.Path();
  opening.moveTo(-0.97, 2.85);
  opening.lineTo(0.97, 2.85);
  opening.lineTo(0.97, 3.55);
  opening.quadraticCurveTo(0, 4.22, -0.97, 3.55);
  opening.closePath();
  wall.holes.push(opening);
  const upper = mesh(
    'ferroviarios-side-exit-upper-wall',
    new THREE.ShapeGeometry(wall, 20),
    plaster,
    [6.51, 0, z],
  );
  upper.rotation.y = -Math.PI / 2;
  const pier = (bayWidth - width) / 2;
  for (const sign of [-1, 1]) {
    box(
      'ferroviarios-side-exit-pier',
      plaster,
      [6.51, height / 2, z + (sign * (width + pier)) / 2],
      [0.16, height, pier],
    );
    box('ferroviarios-side-exit-jamb', trim, [6.4, 1.25, z + sign * 0.98], [0.22, 2.5, 0.1]);
    const leaf = new THREE.Group();
    leaf.name = 'ferroviarios-metal-door-leaf';
    leaf.position.set(6.41, 0, z + sign * 0.93);
    g.add(leaf);
    // The stageward leaf opens out into the lobby; the camera-side leaf stays closed.
    if (sign === -1) leaf.rotation.y = Math.PI / 2;
    box('ferroviarios-metal-door-panel', dark, [0, 1.19, -sign * 0.45], [0.065, 2.34, 0.9], leaf);
    const ribs = [];
    for (let i = 0; i < 8; i++)
      ribs.push({ p: [-0.039, 1.21, -sign * 0.45 - 0.34 + i * 0.097], s: [0.012, 2.16, 0.012] });
    instances('ferroviarios-metal-door-ribs', cube, trim, ribs, leaf);
    for (const yy of [0.21, 1.04, 2.22])
      box(
        'ferroviarios-metal-door-crossrail',
        dark,
        [-0.052, yy, -sign * 0.45],
        [0.04, 0.05, 0.79],
        leaf,
      );
    for (const dz of [-sign * 0.08, -sign * 0.82])
      box(
        'ferroviarios-panic-bar-mount',
        dark,
        [-0.09, 1, -sign * 0.45 + dz + sign * 0.45],
        [0.1, 0.1, 0.07],
        leaf,
      );
    box('ferroviarios-red-panic-bar', red, [-0.15, 1, -sign * 0.45], [0.045, 0.04, 0.74], leaf);
    for (const yy of [0.4, 1.2, 2.0])
      box('ferroviarios-metal-door-hinge', trim, [0, yy, 0], [0.09, 0.11, 0.03], leaf);
  }
  box('ferroviarios-side-exit-header', trim, [6.4, 2.47, z], [0.22, 0.12, 2.06]);
  const transom = new THREE.Shape();
  transom.moveTo(-0.97, 2.85);
  transom.lineTo(0.97, 2.85);
  transom.lineTo(0.97, 3.55);
  transom.quadraticCurveTo(0, 4.22, -0.97, 3.55);
  transom.closePath();
  box('ferroviarios-transom-recess-background', dark, [6.78, 3.38, z], [0.02, 1.3, 2.5]);
  const glass = mesh(
    'ferroviarios-exit-transom',
    new THREE.ShapeGeometry(transom, 20),
    std({ color: 0x7d817a, roughness: 0.75, side: THREE.DoubleSide }),
    [6.55, 0, z],
  );
  glass.rotation.y = -Math.PI / 2;
  const mullion = std({ color: 0x8c4640, roughness: 0.7 });
  for (const dz of [-0.97, -0.32, 0.32, 0.97])
    box('ferroviarios-transom-mullion', mullion, [6.39, 3.25, z + dz], [0.045, 0.8, 0.035]);
  for (const yy of [2.87, 3.4])
    box('ferroviarios-transom-mullion', mullion, [6.39, yy, z], [0.045, 0.035, 1.94]);
  const arc = [];
  for (let i = 0; i <= 24; i++) {
    let t = i / 24;
    arc.push([6.39, 3.55 + 1.34 * t * (1 - t), z - 0.97 + 1.94 * t]);
  }
  tube('ferroviarios-transom-arch', mullion, arc, 0.018);
  const tread = ctex(
    256,
    256,
    (c, w, h) => {
      c.fillStyle = '#9c9f96';
      c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 24)
        for (let x = 0; x < w; x += 24) {
          c.save();
          c.translate(x + (y % 48 ? 12 : 0), y);
          c.rotate(Math.PI / 4);
          c.fillStyle = '#c9ccc2';
          c.fillRect(-6, -1.5, 12, 3);
          c.restore();
        }
    },
    [5, 3],
  );
  const ramp = box(
    'ferroviarios-side-exit-threshold',
    std({ map: tread, metalness: 0.55, roughness: 0.7 }),
    [6.19, 0.023, z],
    [0.7, 0.04, width],
  );
  ramp.rotation.z = 0.035;
  const peach = std({ color: 0xbd8f78, roughness: 0.9 });
  box(
    'ferroviarios-exit-lobby-floor',
    std({ color: 0xc2b59b }),
    [7.7, -0.018, z],
    [2.5, 0.036, 2.12],
  );
  box('ferroviarios-exit-lobby-end', peach, [8.75, 1.35, z], [0.08, 2.7, 2.12]);
  for (const zz of [z - 1.09, z + 1.09])
    box('ferroviarios-exit-lobby-side', peach, [7.66, 1.35, zz], [2.2, 2.7, 0.08]);
  const posters = ctex(256, 384, (c, w, h) => {
    c.fillStyle = '#d3c7b5';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? '#7b716a' : '#918880';
      c.fillRect(15 + (i % 2) * 120, 20 + Math.floor(i / 2) * 90, 105, 73);
      c.fillStyle = '#ddd7c8';
      for (let j = 0; j < 4; j++)
        c.fillRect(20 + (i % 2) * 120, 55 + Math.floor(i / 2) * 90 + j * 6, 90, 2);
    }
  });
  plane(
    'ferroviarios-lobby-notices',
    std({ map: posters }),
    [8.7, 1.55, z],
    0.8,
    1.2,
    -Math.PI / 2,
  );
  const sign = ctex(512, 128, (c, w, h) => {
    c.fillStyle = '#2e6649';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#edf0df';
    c.fillRect(300, 20, 45, 95);
    c.fillRect(308, 30, 30, 85);
    c.beginPath();
    c.arc(215, 30, 10, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#edf0df';
    c.lineWidth = 12;
    c.beginPath();
    c.moveTo(215, 44);
    c.lineTo(198, 72);
    c.lineTo(235, 78);
    c.lineTo(252, 109);
    c.moveTo(199, 73);
    c.lineTo(175, 106);
    c.moveTo(208, 54);
    c.lineTo(249, 59);
    c.stroke();
    c.fillRect(65, 59, 80, 10);
    c.beginPath();
    c.moveTo(60, 64);
    c.lineTo(84, 39);
    c.lineTo(84, 89);
    c.fill();
  });
  plane(
    'ferroviarios-side-exit-sign',
    std({ map: sign }),
    [6.28, 2.67, z],
    0.5,
    0.125,
    -Math.PI / 2,
  );
  box('ferroviarios-emergency-light', std({ color: 0xd9dcd2 }), [6.3, 2.79, z], [0.13, 0.09, 0.43]);
  mesh(
    'ferroviarios-emergency-led',
    new THREE.SphereGeometry(0.014, 8, 6),
    std({ color: 0x63b572, emissive: 0x3c7c40 }),
    [6.225, 2.79, z - 0.12],
  );
  tube(
    'ferroviarios-exit-conduit',
    std({ color: 0xc9cbc0 }),
    [
      [6.31, 2.8, z],
      [6.31, 2.8, 14.55],
      [6.31, 4.1, 14.55],
    ],
    0.011,
  );
}
