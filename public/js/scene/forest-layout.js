// The same centreline drives the ground shader and planting clearance.
export const trailZ = (x) => 2.6 + Math.sin((x - 5.8) * (0.18 / 0.65)) * 2.1;
export const onTrail = (x, z, margin = 0) =>
  x > 3 && x < 25 && Math.abs(z - trailZ(x)) < 1.02 + margin;
export const glades = [
  [-4.55, -13.15],
  [-1.3, -16.8],
];

export function grazingGround(x, z, margin = 0) {
  return glades.some(
    ([cx, cz]) => Math.abs(x - cx) < 3.15 + margin && Math.abs(z - cz) < 1.53 + margin,
  );
}

// Build once after boulders and bank stones are in place. Index the projected
// extents so a broad frond cannot grow through a rock even if its root is clear.
export function plantingClearance(THREE, group) {
  const grid = new Map(),
    transform = new THREE.Matrix4(),
    bounds = new THREE.Box3();
  function reserve(left, right, near, far) {
    for (let i = Math.floor(left - 1); i <= right + 1; i++)
      for (let j = Math.floor(near - 1); j <= far + 1; j++) {
        const key = i * 512 + j;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push([left, right, near, far]);
      }
  }
  for (const mesh of group.children) {
    if (mesh.userData.stoneLantern) {
      const { x, z } = mesh.position;
      reserve(x - 0.41, x + 0.41, z - 0.41, z + 0.41);
    }
    if (!mesh.geometry?.userData.stone) continue;
    mesh.geometry.computeBoundingBox();
    mesh.updateMatrix();
    for (let i = 0; i < (mesh.isInstancedMesh ? mesh.count : 1); i++) {
      if (mesh.isInstancedMesh) mesh.getMatrixAt(i, transform);
      else transform.copy(mesh.matrix);
      bounds.copy(mesh.geometry.boundingBox).applyMatrix4(transform);
      reserve(bounds.min.x, bounds.max.x, bounds.min.z, bounds.max.z);
    }
  }
  reserve(8, 11, 5.55, 7.45);
  reserve(-9.5, -8.5, 1.5, 2.5);
  return (x, z, radius) => {
    const entries = grid.get(Math.floor(x) * 512 + Math.floor(z));
    return (
      !entries ||
      entries.every(
        ([left, right, near, far]) =>
          x + radius < left || x - radius > right || z + radius < near || z - radius > far,
      )
    );
  };
}
