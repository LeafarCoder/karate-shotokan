// Detail is batched by material: many wooden joints and slats, few draw calls.
export function createWinterShrine({ THREE, envGroup, std, x, y, z }) {
  const shrine = new THREE.Group();
  shrine.name = 'winter-sanctuary';
  shrine.position.set(x, y, z);
  envGroup.add(shrine);
  const timber = std({ color: 0x593b2e, roughness: 0.9 });
  const trim = std({ color: 0x352a29, roughness: 0.85 });
  const plaster = std({ color: 0xd7c9ae, roughness: 1 });
  const stone = std({ color: 0x697b87, roughness: 1 });
  const snow = std({ color: 0xe7eff5, roughness: 1 });
  const paper = new THREE.MeshBasicMaterial({ color: 0xf3cb8b });
  const batches = new Map();
  const dummy = new THREE.Object3D();
  function box(material, width, height, depth, px, py, pz, roll = 0) {
    dummy.position.set(px, py, pz);
    dummy.rotation.set(0, 0, roll);
    dummy.scale.set(width, height, depth);
    dummy.updateMatrix();
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push(dummy.matrix.clone());
  }
  const beam = (ax, ay, bx, by, pz, width = 0.1) =>
    box(
      timber,
      Math.hypot(bx - ax, by - ay),
      width,
      width,
      (ax + bx) / 2,
      (ay + by) / 2,
      pz,
      Math.atan2(by - ay, bx - ax),
    );

  box(stone, 5.7, 0.35, 4, 0, 0.175, 0);
  box(timber, 5.3, 0.18, 3.8, 0, 0.48, 0);
  for (let i = 0; i < 17; i++) box(trim, 0.018, 0.012, 3.8, -2.5 + i * 0.31, 0.577, 0);
  box(plaster, 3.6, 2.1, 0.12, 0, 1.65, -1.15);
  for (const sign of [-1, 1]) {
    box(plaster, 0.12, 2.1, 2.3, sign * 1.8, 1.65, 0);
    box(plaster, 0.95, 2.1, 0.12, sign * 1.3, 1.65, 1.15);
    for (const pz of [-1.25, 0, 1.25]) box(timber, 0.17, 2.35, 0.17, sign * 1.9, 1.75, pz);
    box(timber, 0.18, 0.16, 2.65, sign * 1.9, 2.78, 0);
    for (const py of [0.7, 1.35, 2.65]) box(timber, 0.18, 0.09, 2.45, sign * 1.89, py, 0);
    // Warm shoji windows with recessed mullions, above the veranda rails.
    box(paper, 0.022, 0.85, 0.95, sign * 1.875, 1.9, 0);
    for (let i = 0; i < 6; i++) box(trim, 0.05, 0.9, 0.025, sign * 1.91, 1.9, -0.5 + i * 0.2);
    for (const py of [1.46, 1.68, 1.9, 2.12, 2.34])
      box(trim, 0.05, 0.035, 1.05, sign * 1.91, py, 0);
    // Side balustrades, leaving the central approach open.
    for (const pz of [-1.65, -0.55, 0.55, 1.65]) box(timber, 0.09, 0.75, 0.09, sign * 2.5, 0.9, pz);
    for (const py of [0.78, 1.22]) box(timber, 0.12, 0.08, 3.45, sign * 2.5, py, 0);
    box(snow, 0.13, 0.035, 3.48, sign * 2.5, 1.28, 0);
    box(trim, 1.15, 0.09, 0.12, sign * 1.9, 1.23, 1.72);
    box(timber, 0.1, 0.7, 0.1, sign * 1.35, 0.9, 1.72);
  }
  // Two doors: dark frames, amber paper and fine vertical lattice.
  for (const sign of [-1, 1]) {
    const center = sign * 0.41;
    box(paper, 0.75, 1.63, 0.06, center, 1.48, 1.225);
    for (const dx of [-0.39, 0.39]) box(timber, 0.07, 1.9, 0.1, center + dx, 1.55, 1.28);
    for (const py of [0.62, 1.2, 1.85, 2.48]) box(timber, 0.84, 0.07, 0.1, center, py, 1.28);
    for (let i = 0; i < 6; i++) box(trim, 0.027, 1.78, 0.04, center - 0.3 + i * 0.12, 1.55, 1.3);
    box(trim, 0.045, 0.17, 0.045, sign * 0.075, 1.42, 1.36);
  }
  box(timber, 4.2, 0.19, 0.2, 0, 2.72, 1.25);
  box(timber, 3.95, 0.19, 0.2, 0, 2.72, -1.25);
  for (let i = 0; i < 3; i++) {
    const width = 1.5 + i * 0.3,
      pz = 2.03 + i * 0.36,
      height = 0.46 - i * 0.14;
    box(stone, width, height, 0.48, 0, height / 2, pz);
    box(snow, width, 0.045, 0.16, 0, height + 0.025, pz + 0.14);
  }

  function roofGeometry(offset, thickness = 0) {
    const geometry = new THREE.PlaneGeometry(6.2, 4.8, 32, 6);
    geometry.rotateX(-Math.PI / 2);
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const ratio = Math.abs(positions.getX(i)) / 3.1;
      const curve = 0.95 * (1 - ratio ** 1.5) + 0.14 * ratio ** 8;
      positions.setY(
        i,
        2.85 + curve + offset + thickness * Math.sin(positions.getZ(i) * 2 + ratio),
      );
    }
    geometry.computeVertexNormals();
    return geometry;
  }
  const roof = new THREE.Mesh(roofGeometry(0), std({ color: 0x35444e, side: THREE.DoubleSide }));
  roof.name = 'sanctuary-roof-structure';
  shrine.add(roof);
  const roofSnow = new THREE.Mesh(
    roofGeometry(0.16, 0.025),
    std({ color: 0xe7eff5, side: THREE.DoubleSide, roughness: 1 }),
  );
  roofSnow.name = 'snowy-sanctuary-roof';
  shrine.add(roofSnow);
  // Fascias and exposed rafters add a readable roof thickness and timber joinery.
  for (let i = 0; i < 9; i++) {
    const pz = -2.25 + i * 0.56;
    beam(-3.05, 2.97, 0, 3.76, pz, 0.1);
    beam(0, 3.76, 3.05, 2.97, pz, 0.1);
  }
  for (const sign of [-1, 1]) {
    box(trim, 0.16, 0.22, 4.85, sign * 3.05, 2.99, 0);
    box(snow, 0.19, 0.13, 4.87, sign * 3.05, 3.12, 0);
    beam(-1.9, 2.77, 0, 3.65, sign * 1.28, 0.13);
    beam(0, 3.65, 1.9, 2.77, sign * 1.28, 0.13);
  }
  box(trim, 0.2, 0.18, 4.95, 0, 3.8, 0);
  box(snow, 0.24, 0.12, 4.95, 0, 3.94, 0);
  for (const sign of [-1, 1]) {
    const px = sign * 1.35;
    box(trim, 0.025, 0.33, 0.025, px, 2.51, 1.72);
    box(paper, 0.27, 0.37, 0.27, px, 2.17, 1.72);
    for (const dx of [-0.15, 0.15])
      for (const dz of [-0.15, 0.15]) box(trim, 0.035, 0.42, 0.035, px + dx, 2.17, 1.72 + dz);
    box(trim, 0.36, 0.06, 0.36, px, 2.39, 1.72);
    box(trim, 0.33, 0.05, 0.33, px, 1.95, 1.72);
  }
  const ropePath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.95, 2.6, 1.48),
    new THREE.Vector3(0, 2.46, 1.49),
    new THREE.Vector3(0.95, 2.6, 1.48),
  ]);
  shrine.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(ropePath, 20, 0.026, 6, false),
      std({ color: 0xb49b6a, roughness: 1 }),
    ),
  );
  const white = std({ color: 0xf6f0df, side: THREE.DoubleSide });
  for (const px of [-0.55, -0.18, 0.18, 0.55]) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(0.1, -0.09);
    shape.lineTo(0.02, -0.17);
    shape.lineTo(0.1, -0.24);
    shape.lineTo(0.02, -0.3);
    shape.lineTo(-0.07, -0.2);
    shape.lineTo(0, -0.13);
    shape.lineTo(-0.07, -0.06);
    const paperFold = new THREE.Mesh(new THREE.ShapeGeometry(shape), white);
    paperFold.position.set(px, 2.48, 1.53);
    shrine.add(paperFold);
  }
  // Close the gable behind the rafters and recess the painted panels.
  const gable = new THREE.Shape();
  gable.moveTo(-2, 2.73);
  gable.lineTo(0, 3.675);
  gable.lineTo(2, 2.73);
  const panel = new THREE.ShapeGeometry(gable);
  for (const sign of [-1, 1]) {
    const face = new THREE.Mesh(panel, plaster);
    face.rotation.y = sign === 1 ? 0 : Math.PI;
    face.position.z = sign * 1.202;
    shrine.add(face);
    for (let i = -3; i <= 3; i++) {
      const height = 0.883 - Math.abs(i) * 0.22;
      box(timber, 0.074, height, 0.066, i * 0.452, 2.735 + height * 0.5, sign * 1.235);
    }
  }
  // Small icicles under the front eave reward a closer look without adding
  // another landmark or obscuring the shrine's silhouette.
  const icicles = new THREE.InstancedMesh(
    new THREE.ConeGeometry(1, 1, 6),
    std({ color: 0xc2d8e3, roughness: 0.28, transparent: true, opacity: 0.72 }),
    12,
  );
  icicles.name = 'sanctuary-eave-icicles';
  for (let i = 0; i < 12; i++) {
    const px = -2.75 + i * 0.5,
      ratio = Math.abs(px) / 3.1,
      roofY = 2.85 + 0.95 * (1 - ratio ** 1.5) + 0.14 * ratio ** 8,
      length = 0.12 + (i % 4) * 0.045;
    dummy.position.set(px, roofY - length / 2, 2.4);
    dummy.rotation.set(0, 0, Math.PI);
    dummy.scale.set(0.018, length, 0.018);
    dummy.updateMatrix();
    icicles.setMatrixAt(i, dummy.matrix);
  }
  shrine.add(icicles);
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  for (const [material, matrices] of batches) {
    const mesh = new THREE.InstancedMesh(unitBox, material, matrices.length);
    mesh.name = 'sanctuary-timber-and-details';
    mesh.frustumCulled = false;
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    shrine.add(mesh);
  }
  return shrine;
}
