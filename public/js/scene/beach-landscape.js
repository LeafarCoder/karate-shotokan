// A continuous inland landscape: a clear practice area, then low dunes and pines.
export function beachHeight(x, z) {
  const t = Math.max(0, Math.min(1, (z - 7) / 8));
  const rise = t * t * (3 - 2 * t);
  const dune = (cx, cz, width, depth, height) =>
    height * Math.exp(-(((x - cx) / width) ** 2) - ((z - cz) / depth) ** 2);
  return (
    rise *
    (dune(-11, 16, 8, 8, 2.3) +
      dune(13, 19, 9, 10, 2.8) +
      dune(-23, 33, 15, 13, 3.8) +
      dune(21, 40, 17, 15, 4.1) +
      dune(-2, 49, 26, 14, 3.2))
  );
}

export function createBeachLandscape({ THREE, envGroup, std, addM, sandMaterial, rng }) {
  const geometry = new THREE.PlaneGeometry(200, 140, 110, 90);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0, 61); // Coast at z = -9; land continues inland.
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    positions.setY(i, beachHeight(positions.getX(i), positions.getZ(i)));
  }
  geometry.computeVertexNormals();
  const sand = new THREE.Mesh(geometry, sandMaterial);
  sand.name = 'beach-dunes';
  sand.receiveShadow = true;
  envGroup.add(sand);

  // Instanced marram grass: five tapered blades per clump, one draw call.
  const blades = [];
  for (let i = 0; i < 5; i++) {
    const angle = i * 2.4;
    const dx = Math.cos(angle),
      dz = Math.sin(angle);
    blades.push(
      -dz * 0.035,
      0,
      dx * 0.035,
      dz * 0.035,
      0,
      -dx * 0.035,
      dx * 0.22,
      0.45 + (i % 3) * 0.13,
      dz * 0.22,
    );
  }
  const grassGeometry = new THREE.BufferGeometry();
  grassGeometry.setAttribute('position', new THREE.Float32BufferAttribute(blades, 3));
  grassGeometry.computeVertexNormals();
  const grass = new THREE.InstancedMesh(
    grassGeometry,
    std({ color: 0x7d8550, side: THREE.DoubleSide, roughness: 1 }),
    240,
  );
  grass.name = 'dune-grass';
  const r = rng(73),
    transform = new THREE.Object3D();
  for (let i = 0; i < grass.count; i++) {
    const z = 9 + r() * 37;
    const x = (i % 2 ? -1 : 1) * (5.5 + r() * 27);
    transform.position.set(x, beachHeight(x, z) - 0.015, z);
    transform.rotation.set(0, r() * Math.PI * 2, 0);
    transform.scale.setScalar(0.7 + r() * 0.9);
    transform.updateMatrix();
    grass.setMatrixAt(i, transform.matrix);
  }
  grass.instanceMatrix.needsUpdate = true;
  grass.receiveShadow = true;
  envGroup.add(grass);

  // A modest beach access path disappears between the dunes, behind the athlete.
  const timber = std({ color: 0x9a8467, roughness: 1 });
  for (let i = 0; i < 44; i++) {
    const z = 8.5 + i * 0.42;
    const x = 1.8 + Math.sin((z - 8) * 0.14) * 1.5;
    const dx = 0.21 * Math.cos((z - 8) * 0.14);
    addM(new THREE.BoxGeometry(1.35, 0.07, 0.35), timber, x, beachHeight(x, z) + 0.045, z, {
      ry: Math.atan(dx),
      rx: -(beachHeight(x, z + 0.2) - beachHeight(x, z - 0.2)) / 0.4,
      cast: false,
      recv: true,
    });
  }
  return beachHeight;
}
