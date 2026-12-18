import { cushionGeometry } from './upholstery.js';
// Equipment lives against the walls, beyond the full kata footprint.
export function createDojoEquipment({ THREE, envGroup, std, surfaces }) {
  const group = new THREE.Group();
  group.name = 'dojo-equipment';
  envGroup.add(group);
  const { wood, darkWood, rope, cloth } = surfaces;
  const iron = std({ color: 0x333733, metalness: 0.6, roughness: 0.55 });
  const leather = std({ color: 0x302d28, roughness: 0.64, bumpMap: cloth.map, bumpScale: 0.0015 });
  const stitching = std({ color: 0xa39b81, roughness: 1 });
  const cube = new THREE.BoxGeometry(1, 1, 1);
  function mesh(name, geometry, material, position, scale = [1, 1, 1], parent = group) {
    const m = new THREE.Mesh(geometry, material);
    m.name = name;
    m.position.set(...position);
    m.scale.set(...scale);
    m.castShadow = false;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  const box = (name, mat, p, s, parent) => mesh(name, cube, mat, p, s, parent);
  const boltGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.012, 8);
  function bolt(x, y, z) {
    const m = mesh('dojo-equipment-bolt', boltGeo, iron, [x, y, z]);
    m.rotation.x = Math.PI / 2;
  }

  // A recognisable freestanding rack: feet, cross braces, hooks and hanging focus mitts.
  const rack = new THREE.Group();
  rack.name = 'dojo-pad-rack';
  rack.userData.label = 'Suporte para alvos de treino';
  group.add(rack);
  for (const x of [6.45, 7.25]) {
    box('dojo-rack-upright', wood, [x, 0.81, -8.45], [0.075, 1.6, 0.075], rack);
    box('dojo-rack-foot', darkWood, [x, 0.045, -8.42], [0.19, 0.09, 0.58], rack);
    for (const y of [0.34, 1.51]) bolt(x, y, -8.399);
  }
  for (const y of [0.34, 1.51])
    box('dojo-rack-crossbar', wood, [6.85, y, -8.45], [0.86, 0.075, 0.08], rack);
  box('dojo-rack-shelf', darkWood, [6.85, 0.3, -8.4], [0.86, 0.06, 0.36], rack);
  for (const x of [6.63, 7.05]) {
    const hook = mesh(
      'dojo-rack-hook',
      new THREE.TorusGeometry(0.035, 0.007, 6, 12, Math.PI * 1.5),
      iron,
      [x, 1.48, -8.36],
      [1, 1, 1],
      rack,
    );
    hook.rotation.z = Math.PI;
    box('dojo-mitt-loop', leather, [x, 1.35, -8.33], [0.038, 0.17, 0.024], rack);
    mesh(
      'dojo-focus-mitt',
      new THREE.SphereGeometry(1, 20, 14),
      leather,
      [x, 1.1, -8.31],
      [0.15, 0.205, 0.065],
      rack,
    );
    mesh(
      'dojo-mitt-target',
      new THREE.CircleGeometry(0.055, 24),
      cloth,
      [x, 1.1, -8.242],
      [1, 1, 1],
      rack,
    );
    mesh(
      'dojo-mitt-seam',
      new THREE.TorusGeometry(1, 0.013, 4, 36),
      stitching,
      [x, 1.1, -8.274],
      [0.135, 0.187, 0.1],
      rack,
    );
  }
  // A kick shield on the lower shelf, with stitched edges and a visible carry strap.
  const shield = mesh(
    'dojo-kick-shield',
    cushionGeometry(THREE, 0.43, 0.49, 0.13, 0.048),
    leather,
    [6.85, 0.59, -8.36],
    undefined,
    rack,
  );
  shield.rotation.z = -0.07;
  box('dojo-shield-stripe', cloth, [6.85, 0.6, -8.289], [0.37, 0.055, 0.005], rack);
  box('dojo-shield-handle', leather, [6.85, 0.86, -8.35], [0.14, 0.035, 0.04], rack);

  // Tapered flexible striking board, secured to a metal foot and tightly rope-wrapped.
  const makiwara = new THREE.Group();
  makiwara.name = 'dojo-makiwara';
  makiwara.userData.label = 'Makiwara · poste de treino de impacto';
  makiwara.position.set(7.6, 0, -5);
  group.add(makiwara);
  const board = new THREE.BoxGeometry(0.17, 1.5, 0.075);
  const vertices = board.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const height = (vertices.getY(i) + 0.75) / 1.5;
    vertices.setX(i, vertices.getX(i) * (1 - height * 0.34));
    vertices.setZ(i, vertices.getZ(i) - height * 0.04);
  }
  board.computeVertexNormals();
  mesh('dojo-makiwara-board', board, wood, [0, 0.77, 0], [1, 1, 1], makiwara);
  box('dojo-makiwara-base', iron, [0, 0.025, 0], [0.31, 0.05, 0.26], makiwara);
  for (const x of [-0.105, 0.105]) {
    box('dojo-makiwara-bracket', iron, [x, 0.11, 0], [0.025, 0.2, 0.11], makiwara);
    for (const z of [-0.087, 0.087])
      mesh('dojo-makiwara-anchor', boltGeo, iron, [x, 0.06, z], [1, 1, 1], makiwara);
  }
  box('dojo-makiwara-padding', cloth, [0, 1.275, -0.02], [0.17, 0.34, 0.11], makiwara);
  const coil = new THREE.TorusGeometry(0.085, 0.0055, 5, 24);
  for (let i = 0; i < 32; i++) {
    const wrap = mesh(
      'dojo-makiwara-rope',
      coil,
      rope,
      [0, 1.107 + i * 0.0105, -0.02],
      [1.1, 0.78, 1],
      makiwara,
    );
    wrap.rotation.x = Math.PI / 2;
  }
  for (const y of [1.105, 1.439]) {
    const binding = mesh(
      'dojo-makiwara-binding',
      coil,
      leather,
      [0, y, -0.02],
      [1.13, 0.82, 1.5],
      makiwara,
    );
    binding.rotation.x = Math.PI / 2;
  }

  // Entrance storage, kept to the solid wall beside the garden opening.
  for (const y of [0.12, 0.42])
    box('dojo-shoe-shelf', wood, [-8.51, y, -7.75], [0.63, 0.045, 1.05]);
  for (const z of [-8.23, -7.27])
    box('dojo-shoe-rack-end', darkWood, [-8.51, 0.24, z], [0.56, 0.43, 0.05]);
  const sole = new THREE.SphereGeometry(1, 12, 7);
  for (const [y, z] of [
    [0.169, -7.96],
    [0.169, -7.5],
    [0.469, -7.96],
  ]) {
    for (const x of [-8.65, -8.39]) {
      mesh('dojo-sandal-sole', sole, rope, [x, y, z], [0.085, 0.025, 0.17]);
      const strap = mesh(
        'dojo-sandal-strap',
        new THREE.TorusGeometry(0.06, 0.012, 5, 12, Math.PI),
        leather,
        [x, y + 0.02, z - 0.02],
      );
      strap.rotation.y = Math.PI / 2;
    }
  }
  // Rolled spare mats and a folded cloth bag by the existing side bench.
  const mat = std({ color: 0x68735e, roughness: 1 });
  for (let i = 0; i < 3; i++) {
    mesh('dojo-rolled-mat', new THREE.CylinderGeometry(0.105, 0.105, 0.75, 20), mat, [
      8.52,
      0.39,
      4.1 + i * 0.24,
    ]);
    mesh('dojo-mat-tie', new THREE.TorusGeometry(0.108, 0.014, 5, 20), rope, [
      8.52,
      0.4,
      4.1 + i * 0.24,
    ]).rotation.x = Math.PI / 2;
  }
  mesh('dojo-cloth-bag', cushionGeometry(THREE, 0.34, 0.3, 0.28, 0.069), cloth, [8.22, 0.17, 1.3]);
  const handle = mesh(
    'dojo-bag-handle',
    new THREE.TorusGeometry(0.075, 0.012, 5, 16, Math.PI),
    darkWood,
    [8.22, 0.31, 1.3],
  );
  handle.rotation.y = Math.PI / 2;
}
