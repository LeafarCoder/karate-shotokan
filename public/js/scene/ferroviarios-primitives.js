// Small shared builders for the photo-based hall fixtures. Dimensions are metres.
export function hallPrimitives(THREE, parent) {
  const cube = new THREE.BoxGeometry(1, 1, 1);
  function mesh(name, geometry, material, position, owner = parent) {
    const m = new THREE.Mesh(geometry, material);
    m.name = name;
    m.position.set(...position);
    m.receiveShadow = true;
    owner.add(m);
    return m;
  }
  function box(name, material, position, size, owner = parent) {
    const m = mesh(name, cube, material, position, owner);
    m.scale.set(...size);
    return m;
  }
  function plane(name, material, position, width, height, rotation = 0, owner = parent) {
    const m = mesh(name, new THREE.PlaneGeometry(width, height), material, position, owner);
    m.rotation.y = rotation;
    return m;
  }
  function beam(name, material, a, b, thickness, owner = parent) {
    const start = new THREE.Vector3(...a),
      end = new THREE.Vector3(...b);
    const direction = end.clone().sub(start);
    const m = box(
      name,
      material,
      start.clone().add(end).multiplyScalar(0.5).toArray(),
      [thickness, direction.length(), thickness],
      owner,
    );
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    return m;
  }
  function tube(name, material, points, radius = 0.008, owner = parent) {
    return mesh(
      name,
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))),
        24,
        radius,
        5,
        false,
      ),
      material,
      [0, 0, 0],
      owner,
    );
  }
  function instances(name, geometry, material, items, owner = parent) {
    const m = new THREE.InstancedMesh(geometry, material, items.length);
    m.name = name;
    const d = new THREE.Object3D();
    items.forEach((v, i) => {
      d.position.set(...v.p);
      d.scale.set(...(v.s || [1, 1, 1]));
      d.rotation.set(...(v.r || [0, 0, 0]));
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    });
    m.receiveShadow = true;
    owner.add(m);
    return m;
  }
  return { mesh, box, plane, beam, tube, instances, cube };
}
