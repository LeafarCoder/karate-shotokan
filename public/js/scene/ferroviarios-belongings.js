// Fixed, irregular placements keep the entrance lived-in without reshuffling on reload.
export function createFerroviariosBelongings({ THREE, parent, std }) {
  const belongings = new THREE.Group();
  belongings.name = 'ferroviarios-entrance-belongings';
  parent.add(belongings);
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const webbing = std({ color: 0x242729, roughness: 0.96 });
  const zipper = std({ color: 0xa2a39b, metalness: 0.55, roughness: 0.55 });
  const fabrics = [0x303d50, 0x722e31, 0x414844, 0x292c32, 0x6a6860].map((color) =>
    std({ color, roughness: 0.98 }),
  );
  function part(owner, name, geometry, material, position, scale) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.position.set(...position);
    if (scale) mesh.scale.set(...scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    owner.add(mesh);
    return mesh;
  }
  function rounded(width, height, radius) {
    const shape = new THREE.Shape();
    const x = width / 2,
      y = height / 2;
    shape.moveTo(-x + radius, -y);
    shape.lineTo(x - radius, -y);
    shape.quadraticCurveTo(x, -y, x, -y + radius);
    shape.lineTo(x, y - radius);
    shape.quadraticCurveTo(x, y, x - radius, y);
    shape.lineTo(-x + radius, y);
    shape.quadraticCurveTo(-x, y, -x, y - radius);
    shape.lineTo(-x, -y + radius);
    shape.quadraticCurveTo(-x, -y, -x + radius, -y);
    return shape;
  }
  const bagBody = new THREE.ExtrudeGeometry(rounded(0.46, 0.2, 0.065), {
    depth: 0.2,
    steps: 1,
    bevelEnabled: true,
    bevelSize: 0.018,
    bevelThickness: 0.018,
    bevelSegments: 2,
    curveSegments: 4,
  });
  bagBody.translate(0, 0, -0.1);
  function strap(owner, points, radius = 0.009) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return part(
      owner,
      'ferroviarios-bag-strap',
      new THREE.TubeGeometry(curve, 12, radius, 4, false),
      webbing,
      [0, 0, 0],
    );
  }
  function bag(x, y, z, angle, color, size = 1) {
    const group = new THREE.Group();
    group.name = 'ferroviarios-gym-bag';
    group.position.set(x, y, z);
    group.rotation.y = angle;
    group.scale.setScalar(size);
    belongings.add(group);
    part(group, 'ferroviarios-bag-body', bagBody, fabrics[color], [0, 0.12, 0]);
    part(
      group,
      'ferroviarios-bag-pocket',
      bagBody,
      fabrics[color],
      [0, 0.105, -0.115],
      [0.68, 0.58, 0.16],
    );
    part(group, 'ferroviarios-bag-zipper', cube, zipper, [0, 0.238, 0], [0.32, 0.004, 0.008]);
    part(
      group,
      'ferroviarios-bag-zipper-pull',
      cube,
      zipper,
      [0.13, 0.242, -0.01],
      [0.025, 0.005, 0.014],
    );
    for (const zSide of [-0.08, 0.08]) {
      for (const sx of [-0.13, 0.13])
        part(
          group,
          'ferroviarios-bag-webbing',
          cube,
          webbing,
          [sx, 0.12, zSide * 1.49],
          [0.023, 0.17, 0.006],
        );
      strap(group, [
        [-0.13, 0.2, zSide],
        [-0.11, 0.31, zSide],
        [0.09, 0.32, zSide],
        [0.13, 0.2, zSide],
      ]);
    }
    strap(
      group,
      [
        [-0.23, 0.13, 0.04],
        [-0.28, 0.07, 0.11],
        [0.01, 0.028, 0.16],
        [0.27, 0.07, 0.1],
        [0.23, 0.13, 0.04],
      ],
      0.011,
    );
  }
  // Two occupied seats out of ten; the other bags tuck below the waiting row.
  bag(2.01, 0.49, 14.49, -0.16, 0, 0.86);

  bag(2.55, 0.004, 14.53, 0.11, 3, 0.84);
  bag(0.39, 0.004, 14.52, -0.25, 2, 0.79);
  bag(-2.31, 0.004, 14.52, 0.18, 0, 0.86);
  // The gap beside the chairs and the space under the floating shelf are drop-off spots.
  bag(-2.91, 0.004, 14.56, -0.4, 4, 1);
  bag(-3.13, 0.004, 14.03, 0.27, 1, 0.8);
  bag(-6.07, 0.004, 11.83, Math.PI / 2 + 0.08, 0, 0.88);
  bag(-6.08, 0.004, 12.51, Math.PI / 2 - 0.18, 3, 0.94);

  const rubber = std({ color: 0x292d2e, roughness: 1 });
  const sandalBands = [0x3e4c59, 0x5d5650, 0x25282c].map((color) =>
    std({ color, roughness: 0.94 }),
  );
  const sole = new THREE.ExtrudeGeometry(rounded(0.098, 0.255, 0.043), {
    depth: 0.018,
    bevelEnabled: true,
    bevelSize: 0.004,
    bevelThickness: 0.003,
    bevelSegments: 1,
    curveSegments: 5,
  });
  sole.rotateX(-Math.PI / 2);
  function sandals(x, z, angle, color) {
    const pair = new THREE.Group();
    pair.name = 'ferroviarios-sandals';
    pair.position.set(x, 0.006, z);
    pair.rotation.y = angle;
    belongings.add(pair);
    for (const side of [-1, 1]) {
      const shoe = new THREE.Group();
      shoe.position.set(side * 0.069, 0, side * 0.019);
      shoe.rotation.y = side * 0.1;
      pair.add(shoe);
      part(shoe, 'ferroviarios-sandal-sole', sole, rubber, [0, 0, 0]);
      const path = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.046, 0.02, -0.026),
        new THREE.Vector3(-0.032, 0.06, -0.026),
        new THREE.Vector3(0.032, 0.06, -0.026),
        new THREE.Vector3(0.046, 0.02, -0.026),
      ]);
      // A broad slide strap arches above the sole, leaving a visible opening.
      const band = new THREE.ExtrudeGeometry(rounded(0.012, 0.074, 0.003), {
        steps: 10,
        bevelEnabled: false,
        extrudePath: path,
        curveSegments: 2,
      });
      part(shoe, 'ferroviarios-sandal-band', band, sandalBands[color], [0, 0, 0]);
    }
  }
  sandals(1.47, 14.43, -0.32, 0);
  sandals(-2.63, 14.01, 0.6, 1);
  sandals(-3.28, 14.65, -0.2, 2);
  sandals(-5.79, 12.15, Math.PI / 2 + 0.3, 2);
  // Long sports backpack with pale shoulder straps draped down the occupied seat.
  const backpack = new THREE.Group();
  backpack.name = 'ferroviarios-backpack';
  backpack.position.set(-1.23, 0.46, 14.46);
  backpack.rotation.x = -0.14;
  belongings.add(backpack);
  part(
    backpack,
    'ferroviarios-backpack-body',
    bagBody,
    fabrics[0],
    [0, 0.32, 0],
    [0.78, 2.7, 0.76],
  );
  part(
    backpack,
    'ferroviarios-backpack-pocket',
    bagBody,
    fabrics[3],
    [0, 0.26, -0.1],
    [0.66, 1.9, 0.2],
  );
  const paleStrap = std({ color: 0xc9c9b9, roughness: 1 });
  for (const x of [-0.11, 0.11]) {
    const path = new THREE.CatmullRomCurve3(
      [
        [x, 0.61, -0.08],
        [x, 0.52, -0.17],
        [x, 0.16, -0.19],
        [x, -0.15, -0.13],
        [x, -0.12, 0.01],
      ].map((v) => new THREE.Vector3(...v)),
    );
    part(
      backpack,
      'ferroviarios-backpack-shoulder-strap',
      new THREE.TubeGeometry(path, 18, 0.018, 5, false),
      paleStrap,
      [0, 0, 0],
    );
  }
  // A pair of trainers under the row, alongside the existing sandals.
  const shoeWhite = std({ color: 0xcacbc1, roughness: 0.95 });
  for (const x of [-0.88, -0.67]) {
    const shoe = part(
      belongings,
      'ferroviarios-trainer',
      new THREE.SphereGeometry(1, 14, 10),
      fabrics[3],
      [x, 0.085, 14.32],
      [0.075, 0.07, 0.155],
    );
    part(
      belongings,
      'ferroviarios-trainer-sole',
      cube,
      shoeWhite,
      [x, 0.025, 14.32],
      [0.146, 0.035, 0.28],
    );
    for (let i = 0; i < 4; i++)
      part(
        belongings,
        'ferroviarios-trainer-lace',
        cube,
        shoeWhite,
        [x, 0.146, 14.26 + i * 0.022],
        [0.075, 0.004, 0.005],
      );
  }
  // A draped jacket under the shelf, rather than a row of identical duffel bags.
  const clothGeometry = new THREE.PlaneGeometry(0.58, 0.65, 16, 16);
  const clothVertices = clothGeometry.attributes.position;
  for (let i = 0; i < clothVertices.count; i++)
    clothVertices.setZ(
      i,
      0.035 * Math.sin(clothVertices.getX(i) * 25) + 0.025 * Math.cos(clothVertices.getY(i) * 17),
    );
  clothGeometry.computeVertexNormals();
  const jacket = part(
    belongings,
    'ferroviarios-brown-jacket',
    clothGeometry,
    std({ color: 0x805137, roughness: 1, side: THREE.DoubleSide }),
    [-5.96, 0.15, 13.2],
  );
  jacket.rotation.set(-Math.PI / 2 + 0.18, 0.15, 0.4);
}
