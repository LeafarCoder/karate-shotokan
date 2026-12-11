// A fixed waiting row for parents: moulded dark seats cantilevered from the wall.
export function createFerroviariosWaitingSeats({ THREE, parent, std }) {
  const row = new THREE.Group();
  row.name = 'ferroviarios-waiting-seats';
  row.position.x = -0.6;
  parent.add(row);
  const plastic = std({ color: 0x252b29, roughness: 0.78, side: THREE.DoubleSide });
  const steel = std({ color: 0x515953, roughness: 0.62, metalness: 0.32 });
  function outline(width, height, radius) {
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
    shape.closePath();
    return shape;
  }
  const backShape = outline(0.52, 0.55, 0.055);
  // Diamond ventilation slots echo the dark chair backs visible in the reference.
  for (const x of [-0.15, 0, 0.15])
    for (const y of [-0.16, -0.055, 0.05, 0.155]) {
      const hole = new THREE.Path();
      hole.moveTo(x, y + 0.034);
      hole.lineTo(x + 0.023, y);
      hole.lineTo(x, y - 0.034);
      hole.lineTo(x - 0.023, y);
      hole.closePath();
      backShape.holes.push(hole);
    }
  const extrude = (shape, depth) =>
    new THREE.ExtrudeGeometry(shape, {
      depth,
      steps: 1,
      bevelEnabled: true,
      bevelSize: 0.007,
      bevelThickness: 0.007,
      bevelSegments: 2,
      curveSegments: 5,
    });
  const backs = new THREE.InstancedMesh(extrude(backShape, 0.025), plastic, 10);
  backs.name = 'ferroviarios-waiting-chair-backs';
  const seats = new THREE.InstancedMesh(extrude(outline(0.52, 0.46, 0.06), 0.04), plastic, 10);
  seats.name = 'ferroviarios-waiting-chair-seats';
  const metalParts = [];
  const dummy = new THREE.Object3D();
  function beam(a, b, thickness) {
    const start = new THREE.Vector3(...a),
      end = new THREE.Vector3(...b);
    const direction = end.clone().sub(start);
    return {
      p: start.add(end).multiplyScalar(0.5),
      s: new THREE.Vector3(thickness, direction.length(), thickness),
      q: new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        direction.normalize(),
      ),
    };
  }
  for (let i = 0; i < 10; i++) {
    const x = 5.35 - i * 0.76;
    dummy.position.set(x, 0.85, 14.74);
    dummy.rotation.set(0.08, 0, 0);
    dummy.updateMatrix();
    backs.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, 0.48, 14.5);
    dummy.rotation.set(Math.PI / 2, 0, 0);
    dummy.updateMatrix();
    seats.setMatrixAt(i, dummy.matrix);
    for (const side of [-1, 1]) {
      const sx = x + side * 0.18;
      metalParts.push(
        {
          p: new THREE.Vector3(sx, 0.49, 14.845),
          s: new THREE.Vector3(0.08, 0.44, 0.04),
          q: new THREE.Quaternion(),
        },
        beam([sx, 0.29, 14.81], [sx, 0.7, 14.81], 0.045),
        beam([sx, 0.44, 14.81], [sx, 0.44, 14.3], 0.035),
        beam([sx, 0.29, 14.81], [sx, 0.44, 14.34], 0.03),
      );
    }
  }
  // Two common rails and the triangular brackets carry the seats; nothing reaches the floor.
  metalParts.push(beam([-1.8, 0.34, 14.82], [5.66, 0.34, 14.82], 0.045));
  metalParts.push(beam([-1.8, 0.64, 14.82], [5.66, 0.64, 14.82], 0.045));
  const brackets = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    steel,
    metalParts.length,
  );
  brackets.name = 'ferroviarios-waiting-chair-wall-brackets';
  metalParts.forEach((part, i) => {
    dummy.position.copy(part.p);
    dummy.scale.copy(part.s);
    dummy.quaternion.copy(part.q);
    dummy.updateMatrix();
    brackets.setMatrixAt(i, dummy.matrix);
  });
  for (const mesh of [backs, seats, brackets]) {
    mesh.receiveShadow = true;
    row.add(mesh);
  }
}
