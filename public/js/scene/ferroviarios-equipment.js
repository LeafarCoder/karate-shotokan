import { cushionGeometry } from './upholstery.js';
// Stored gymnastics apparatus seen beside the stage in the supplied close-up.
export function createFerroviariosEquipment({ THREE, parent, wood }) {
  const equipment = new THREE.Group();
  equipment.name = 'ferroviarios-gym-equipment';
  parent.add(equipment);
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const material = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
  const timber = material(0xa18659);
  const cream = material(0xc8c5b7);
  const dark = material(0x263e37);
  function box(name, mat, p, size, rz = 0) {
    const mesh = new THREE.Mesh(cube, mat);
    mesh.name = name;
    mesh.position.set(...p);
    mesh.scale.set(...size);
    mesh.rotation.z = rz;
    mesh.receiveShadow = true;
    equipment.add(mesh);
    return mesh;
  }
  // Tall folded crash mats fill the gap after the last wall-bar bay.
  for (let i = 0; i < 3; i++) {
    const x = -6.03 + i * 0.18;
    const height = i === 2 ? 2.85 : 2.05;
    box(
      'ferroviarios-upright-crash-mat',
      dark,
      [x, height / 2 + 0.03, -12.02],
      [0.16, height, 0.85],
      -0.035,
    );
    for (const y of [0.12, height - 0.09])
      box(
        'ferroviarios-crash-mat-seam',
        material(0x40564c),
        [x + 0.082, y, -12.02],
        [0.012, 0.018, 0.78],
      );
  }
  // Stacked pale wooden gym boxes, with dark recessed carrying handles.
  for (let i = 0; i < 3; i++) {
    const y = 0.15 + i * 0.28;
    box('ferroviarios-gym-box', cream, [-5.03, y, -12.65], [0.82, 0.25, 0.75]);
    box('ferroviarios-gym-box-handle', dark, [-5.03, y + 0.015, -12.267], [0.29, 0.095, 0.012]);
  }
  // Sectioned wooden vaulting box behind the horse.
  for (let i = 0; i < 4; i++) {
    box(
      'ferroviarios-vaulting-box',
      timber,
      [-4.02, 0.16 + i * 0.29, -12.72],
      [1.12 - i * 0.055, 0.275, 0.74],
    );
    box(
      'ferroviarios-vaulting-box-handle',
      dark,
      [-4.02, 0.16 + i * 0.29, -12.343],
      [0.25, 0.075, 0.012],
    );
  }
  box('ferroviarios-vaulting-box-top', material(0x777a6d), [-4.02, 1.22, -12.72], [1, 0.12, 0.77]);
  // Thin green and blue pads rest across the boxes, as in the reference.
  box(
    'ferroviarios-stored-blue-pad',
    material(0x263d62),
    [-4.61, 1.31, -12.66],
    [2, 0.085, 0.79],
    0.025,
  );
  box(
    'ferroviarios-stored-green-pad',
    material(0x347e59),
    [-4.61, 1.4, -12.66],
    [2, 0.09, 0.79],
    0.035,
  );

  // Small upholstered vaulting horse on four splayed wooden legs.
  const horse = new THREE.Group();
  horse.name = 'ferroviarios-vaulting-horse';
  horse.position.set(-4.05, 0, -11.48);
  equipment.add(horse);
  const pad = new THREE.Mesh(cushionGeometry(THREE, 0.9, 0.39, 0.46, 0.085), material(0x8c8675));
  pad.position.y = 1.1;
  pad.name = 'ferroviarios-horse-padded-top';
  horse.add(pad);
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const leg = new THREE.Mesh(cube, wood);
      leg.name = 'ferroviarios-horse-leg';
      leg.position.set(x * 0.37, 0.49, z * 0.19);
      leg.scale.set(0.075, 1.02, 0.085);
      leg.rotation.z = x * 0.28;
      leg.rotation.x = -z * 0.11;
      horse.add(leg);
      const foot = new THREE.Mesh(cube, dark);
      foot.name = 'ferroviarios-horse-foot';
      foot.position.set(x * 0.51, 0.035, z * 0.245);
      foot.scale.set(0.13, 0.07, 0.15);
      horse.add(foot);
    }
  // Three flexible kicking planks in the penultimate wall bay before the stage.
  const kickPad = material(0x171d1b);
  for (const z of [-10.55, -9.6, -8.65]) {
    box('ferroviarios-kicking-plank', wood, [-6.0, 0.92, z], [0.065, 1.8, 0.13]);
    // A 2 cm pad lies flush on the room-facing surface, leaving the timber exposed behind it.
    box('ferroviarios-kicking-pad', kickPad, [-5.9575, 1.66, z], [0.02, 0.3, 0.13]);
    box('ferroviarios-kicking-base', dark, [-5.94, 0.07, z], [0.39, 0.14, 0.34]);
  }
  // Mixed-colour stacks run along the stage edge almost to the window-side access.
  const stageMatPalette = [
    0x315e87, 0x3e7d61, 0xb35c3c, 0x426b91, 0x9b443c, 0x2d756b, 0xc17b3d, 0x36557b,
  ];
  const layers = new THREE.InstancedMesh(
    cushionGeometry(THREE, 3.1, 0.063, 0.76, 0.011),
    material(0xffffff),
    32,
  );
  layers.name = 'ferroviarios-stage-mat-layers';
  const edges = new THREE.InstancedMesh(cube, material(0xffffff), 32);
  edges.name = 'ferroviarios-stage-mat-edges';
  const dummy = new THREE.Object3D();
  let index = 0;
  for (const [stack, x] of [0.1, 3.3].entries())
    for (let i = 0; i < 16; i++) {
      const shiftX = 0.03 * Math.sin(i * 3.46 + stack);
      const shiftZ = 0.014 * Math.cos(i * 2.31 - stack);
      dummy.position.set(x + shiftX, 0.045 + i * 0.065, -12.62 + shiftZ);
      dummy.rotation.y = 0.013 * Math.sin(i * 7.19 + stack);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      layers.setMatrixAt(index, dummy.matrix);
      const color = new THREE.Color(stageMatPalette[(i + stack * 3) % stageMatPalette.length]);
      layers.setColorAt(index, color);
      edges.setColorAt(index, color.clone().multiplyScalar(0.65));
      dummy.position.set(x + shiftX, 0.02 + i * 0.065, -12.239 + shiftZ);
      dummy.scale.set(3.08, 0.01, 0.012);
      dummy.updateMatrix();
      edges.setMatrixAt(index++, dummy.matrix);
    }
  layers.receiveShadow = edges.receiveShadow = true;
  equipment.add(layers, edges);
  // Low stack of coloured folding mats; all apparatus stays at the end of the hall.
  const colors = [
    0x29466a, 0xb4543c, 0x36765b, 0x3e7561, 0xa4463e, 0x306352, 0x2d6555, 0x934839, 0x417c61,
  ];
  colors.forEach((color, i) => {
    box(
      'ferroviarios-stacked-gym-mat',
      material(color),
      [-2.5, 0.06 + i * 0.095, -12.46],
      [1.75, 0.09, 0.88],
    );
    box(
      'ferroviarios-gym-mat-edge',
      material(0x424e47),
      [-2.5, 0.027 + i * 0.095, -12.012],
      [1.7, 0.012, 0.009],
    );
  });
}
