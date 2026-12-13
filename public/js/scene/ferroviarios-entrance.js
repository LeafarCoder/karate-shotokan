import { createFerroviariosWaitingSeats } from './ferroviarios-waiting-seats.js';
import { createFerroviariosBelongings } from './ferroviarios-belongings.js';
import { createFerroviariosWhiteboard } from './ferroviarios-whiteboard.js';
import { hallPrimitives } from './ferroviarios-primitives.js';

// Entrance corner reconstructed from the user's close-up; dimensions in metres.
export function createFerroviariosEntrance({
  THREE,
  parent,
  std,
  ctex,
  plaster,
  lowerWall,
  neutral,
  wood,
  chartTexture,
  crestTexture,
}) {
  const entrance = new THREE.Group();
  entrance.name = 'ferroviarios-entrance';
  parent.add(entrance);
  createFerroviariosWaitingSeats({ THREE, parent: entrance, std, ctex });
  createFerroviariosBelongings({ THREE, parent: entrance, std });
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const veneer = std({
    map: ctex(256, 1024, (c, w, h) => {
      c.fillStyle = '#805a3b';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 320; i++) {
        c.strokeStyle = i % 3 ? 'rgba(33,22,10,.08)' : 'rgba(230,194,144,.1)';
        c.lineWidth = 0.4 + (i % 3) * 0.25;
        c.beginPath();
        c.moveTo(i * 0.84, 0);
        c.bezierCurveTo(i * 0.84 + 6, 310, i * 0.84 - 5, 790, i * 0.84, h);
        c.stroke();
      }
      for (let i = 0; i < 55; i++) {
        c.strokeStyle = 'rgba(219,201,158,.12)';
        c.beginPath();
        c.moveTo((i * 37) % w, 600 + ((i * 29) % 400));
        c.lineTo(((i * 37) % w) + 3, 610 + ((i * 29) % 400));
        c.stroke();
      }
    }),
    roughness: 0.62,
  });
  const brown = std({ color: 0x644633, roughness: 0.8 });
  const metal = std({ color: 0xb5b7ad, roughness: 0.6 });
  function box(name, material, position, size, owner = entrance) {
    const mesh = new THREE.Mesh(cube, material);
    mesh.name = name;
    mesh.position.set(...position);
    mesh.scale.set(...size);
    mesh.receiveShadow = true;
    owner.add(mesh);
    return mesh;
  }
  function plane(name, material, position, width, height, rotation, owner = entrance) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.name = name;
    mesh.position.set(...position);
    mesh.rotation.y = rotation;
    owner.add(mesh);
    return mesh;
  }
  // Separate piers and lintel leave a genuine opening through the end wall.
  for (const [x, width] of [
    [-5.94, 0.92],
    [1.39, 10.02],
  ]) {
    box('ferroviarios-entrance-wall', plaster, [x, 3.05, 15], [width, 6.1, 0.16]);
    box('ferroviarios-entrance-dado', lowerWall, [x, 1.08, 14.88], [width, 2.16, 0.035]);
  }
  box('ferroviarios-entrance-wall-lintel', plaster, [-4.55, 4.25, 15], [1.86, 3.7, 0.16]);
  for (const x of [-5.53, -3.57])
    box('ferroviarios-entrance-jamb', brown, [x, 1.25, 14.82], [0.1, 2.5, 0.22]);
  box('ferroviarios-entrance-header', brown, [-4.55, 2.47, 14.82], [2.06, 0.12, 0.22]);

  // Solid brown leaves with notices; the wall-side leaf opens inward beside the support.
  const paper = ctex(256, 320, (ctx, w, h) => {
    ctx.fillStyle = '#e6e5d9';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#7e8178';
    for (let row = 0; row < 12; row++) ctx.fillRect(22, 30 + row * 22, row % 3 ? 194 : 130, 4);
  });
  const notice = std({ map: paper, roughness: 1 });
  for (const [side, hingeX] of [
    [1, -5.48],
    [-1, -3.62],
  ]) {
    const leaf = new THREE.Group();
    leaf.name = side === 1 ? 'ferroviarios-open-door' : 'ferroviarios-closed-door';
    leaf.position.set(hingeX, 0, 14.78);
    if (side === 1) leaf.rotation.y = (95 * Math.PI) / 180;
    entrance.add(leaf);
    box('ferroviarios-entrance-door', veneer, [side * 0.45, 1.19, 0], [0.9, 2.34, 0.065], leaf);
    if (side === -1) {
      const schedule = ctex(384, 256, (c, w, h) => {
        c.fillStyle = '#ececdf';
        c.fillRect(0, 0, w, h);
        for (let i = 0; i < 5; i++) {
          c.fillStyle = ['#a4b9b9', '#d1b25a', '#7696a2', '#778b91', '#9c6269'][i];
          c.fillRect(25, 25 + i * 40, 330, 25);
          c.fillStyle = '#ede9d9';
          c.fillRect(140, 29 + i * 40, 70, 17);
        }
      });
      plane(
        'ferroviarios-door-schedule',
        std({ map: schedule }),
        [-0.65, 1.7, -0.036],
        0.36,
        0.25,
        Math.PI,
        leaf,
      );
      plane('ferroviarios-door-notice', notice, [-0.21, 1.7, -0.036], 0.3, 0.42, Math.PI, leaf);
      for (const x of [-0.82, -0.48])
        for (const yy of [1.58, 1.82]) {
          const tape = box(
            'ferroviarios-door-yellow-tape',
            std({ color: 0xd9bd50 }),
            [x, yy, -0.039],
            [0.04, 0.012, 0.003],
            leaf,
          );
          tape.rotation.z = 0.7;
        }
    }
    for (const yy of [0.27, 0.88, 1.6, 2.22])
      box('ferroviarios-wood-door-hinge', metal, [0, yy, 0], [0.035, 0.13, 0.075], leaf);
    for (const yy of [1.03, 0.86]) {
      const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.012, 16), metal);
      rose.name = 'ferroviarios-door-round-escutcheon';
      rose.position.set(side * 0.77, yy, -0.045);
      rose.rotation.x = Math.PI / 2;
      leaf.add(rose);
    }
    box(
      'ferroviarios-door-keyhole',
      brown,
      [side * 0.77, 0.86, -0.054],
      [0.013, 0.027, 0.005],
      leaf,
    );
    box('ferroviarios-door-handle', metal, [side * 0.77, 1.03, -0.06], [0.16, 0.035, 0.045], leaf);
  }
  // The opening looks into a modest light-coloured passage rather than an opaque wall.
  box('ferroviarios-entrance-passage-floor', neutral, [-4.55, -0.025, 16.65], [2.04, 0.05, 3.3]);
  for (const x of [-5.61, -3.49])
    box('ferroviarios-entrance-passage-wall', plaster, [x, 1.35, 16.6], [0.1, 2.7, 3.2]);
  box(
    'ferroviarios-entrance-passage-end',
    std({ color: 0xb9cbd0, emissive: 0x5d727a, emissiveIntensity: 0.15 }),
    [-4.55, 1.35, 18.18],
    [2.02, 2.7, 0.08],
  );
  box('ferroviarios-entrance-passage-ceiling', plaster, [-4.55, 2.72, 16.6], [2.12, 0.08, 3.2]);

  createFerroviariosWhiteboard({ THREE, parent: entrance, std, ctex, chartTexture });
  const { mesh, tube } = hallPrimitives(THREE, entrance);
  // Fixed utility panel and extinguisher at the metal-exit end of the mural wall.
  box(
    'ferroviarios-service-panel',
    std({ color: 0xc9c5ac, roughness: 0.9 }),
    [4.95, 1.25, 14.73],
    [1.06, 2.38, 0.05],
  );
  for (const x of [4.4, 5.5])
    box('ferroviarios-service-jamb', neutral, [x, 1.25, 14.68], [0.04, 2.4, 0.04]);
  box('ferroviarios-service-header', neutral, [4.95, 2.46, 14.68], [1.14, 0.04, 0.04]);
  box('ferroviarios-service-handle', metal, [4.52, 1.12, 14.65], [0.035, 0.13, 0.035]);
  for (let i = 0; i < 5; i++)
    box('ferroviarios-service-vent', brown, [4.95, 0.36 + i * 0.035, 14.698], [0.33, 0.012, 0.007]);
  for (const yy of [0.8, 1.68])
    plane('ferroviarios-service-notice', notice, [5.08, yy, 14.697], 0.22, 0.31, Math.PI);
  const extinguisher = mesh(
    'ferroviarios-fire-extinguisher',
    new THREE.CylinderGeometry(0.075, 0.075, 0.42, 16),
    std({ color: 0xb32e28, roughness: 0.65 }),
    [4.12, 0.98, 14.65],
  );
  box('ferroviarios-extinguisher-handle', brown, [4.12, 1.23, 14.65], [0.14, 0.045, 0.06]);
  tube(
    'ferroviarios-extinguisher-hose',
    brown,
    [
      [4.16, 1.2, 14.62],
      [4.25, 1.1, 14.61],
      [4.24, 0.81, 14.61],
    ],
    0.013,
  );
  plane('ferroviarios-extinguisher-label', notice, [4.12, 0.99, 14.571], 0.07, 0.15, Math.PI);
  plane(
    'ferroviarios-entrance-club-shield',
    std({ map: crestTexture, transparent: true, alphaTest: 0.02 }),
    [5.08, 3.05, 14.69],
    0.53,
    0.62,
    Math.PI,
  );
  // Repairs observed beside the wooden jamb, placed once rather than tiled damage.
  const repair = std({ color: 0xe4ddc9, roughness: 1 });
  box('ferroviarios-jamb-repair', repair, [-3.39, 1.09, 14.83], [0.24, 0.64, 0.018]);
  box(
    'ferroviarios-jamb-bottom-chip',
    std({ color: 0xa7a596 }),
    [-3.45, 0.14, 14.81],
    [0.14, 0.22, 0.02],
  );
}
