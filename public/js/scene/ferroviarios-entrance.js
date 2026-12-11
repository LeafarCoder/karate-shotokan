import { createFerroviariosWaitingSeats } from './ferroviarios-waiting-seats.js';
import { createFerroviariosBelongings } from './ferroviarios-belongings.js';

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
}) {
  const entrance = new THREE.Group();
  entrance.name = 'ferroviarios-entrance';
  parent.add(entrance);
  createFerroviariosWaitingSeats({ THREE, parent: entrance, std });
  createFerroviariosBelongings({ THREE, parent: entrance, std });
  const cube = new THREE.BoxGeometry(1, 1, 1);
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
    box('ferroviarios-entrance-door', wood, [side * 0.45, 1.19, 0], [0.9, 2.34, 0.065], leaf);
    for (const [x, y, width, height] of [
      [side * 0.28, 1.72, 0.23, 0.31],
      [side * 0.61, 1.45, 0.29, 0.24],
    ]) {
      plane('ferroviarios-door-notice', notice, [x, y, -0.035], width, height, Math.PI, leaf);
    }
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

  // The board and slim shelf sit farther from the doorway, beyond the wall bars.
  const boardZ = 12.2;
  const boardTex = ctex(1024, 640, (ctx, w, h) => {
    ctx.fillStyle = '#a4a99e';
    ctx.fillRect(0, 0, w, h);
    for (const [x, y, width, height] of [
      [55, 65, 265, 440],
      [365, 85, 270, 350],
      [375, 475, 245, 95],
    ]) {
      ctx.fillStyle = '#ebe9dc';
      ctx.fillRect(x, y, width, height);
      ctx.fillStyle = '#85897f';
      for (let row = 0; row < Math.floor(height / 31) - 1; row++)
        ctx.fillRect(x + 18, y + 22 + row * 29, width - 36 - (row % 3) * 15, 5);
      ctx.fillStyle = '#6f756a';
      ctx.fillRect(x + width / 2 - 4, y + 6, 8, 8);
    }
  });
  box('ferroviarios-information-board-frame', brown, [-6.17, 1.8, boardZ], [0.085, 1.03, 1.65]);
  plane(
    'ferroviarios-information-board',
    std({ map: boardTex, roughness: 1 }),
    [-6.121, 1.8, boardZ],
    1.57,
    0.95,
    Math.PI / 2,
  );
  box(
    'ferroviarios-karate-chart-frame',
    std({ color: 0xcac9bc }),
    [-6.095, 1.79, boardZ - 0.5],
    [0.065, 0.59, 0.45],
  );
  plane(
    'ferroviarios-karate-chart',
    std({ map: chartTexture, roughness: 0.82 }),
    [-6.057, 1.79, boardZ - 0.5],
    0.42,
    (0.42 * 1938) / 1454,
    Math.PI / 2,
  );

  const support = new THREE.Group();
  support.name = 'ferroviarios-entrance-support';
  entrance.add(support);
  box(
    'ferroviarios-entrance-support-bar',
    metal,
    [-6.1, 0.917, boardZ],
    [0.32, 0.018, 1.5],
    support,
  );
  box(
    'ferroviarios-entrance-support-top',
    wood,
    [-6.1, 0.939, boardZ],
    [0.298, 0.022, 1.478],
    support,
  );
  for (const x of [-6.2545, -5.9455])
    box('ferroviarios-support-metal-edge', metal, [x, 0.936, boardZ], [0.011, 0.028, 1.5], support);
  for (const z of [boardZ - 0.7445, boardZ + 0.7445])
    box('ferroviarios-support-metal-edge', metal, [-6.1, 0.936, z], [0.298, 0.028, 0.011], support);
  for (const z of [boardZ - 0.56, boardZ + 0.56]) {
    box('ferroviarios-support-wall-bracket', metal, [-6.27, 0.8, z], [0.035, 0.23, 0.035], support);
    box(
      'ferroviarios-support-horizontal-bracket',
      metal,
      [-6.12, 0.89, z],
      [0.3, 0.035, 0.035],
      support,
    );
  }
}
