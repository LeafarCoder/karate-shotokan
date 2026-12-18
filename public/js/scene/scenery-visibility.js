// Three r128 always draws every instance in a batch. Keep one draw per
// material, but submit only the cells intersecting the camera. The CPU
// copies contiguous ranges only when the set of visible cells changes.
function partition(THREE, mesh) {
  const geo = mesh.geometry;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const extra = geo.attributes.habit ? 2.45 : 0.16;
  const cellSize = geo.attributes.habit ? 9 : 4;
  const attrs = [mesh.instanceMatrix, mesh.instanceColor, geo.attributes.habit].filter(Boolean);
  const grid = new Map(),
    matrix = new THREE.Matrix4(),
    bounds = new THREE.Box3();
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, matrix);
    const e = matrix.elements;
    const key = Math.floor(e[12] / cellSize) * 1024 + Math.floor(e[14] / cellSize);
    if (!grid.has(key)) grid.set(key, { box: new THREE.Box3(), ids: [], visible: false });
    const cell = grid.get(key);
    cell.ids.push(i);
    cell.box.union(bounds.copy(geo.boundingBox).applyMatrix4(matrix));
  }
  const cells = [];
  for (const { box, ids } of grid.values()) {
    const data = attrs.map((attr) => {
      const size = attr.itemSize;
      const buffer = new Float32Array(ids.length * size);
      for (let j = 0; j < ids.length; j++) {
        const start = ids[j] * size;
        for (let k = 0; k < size; k++) buffer[j * size + k] = attr.array[start + k];
      }
      return buffer;
    });
    cells.push({
      box: box.expandByScalar(extra).applyMatrix4(mesh.matrixWorld),
      count: ids.length,
      data,
      visible: false,
    });
  }
  for (const attr of attrs) attr.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  mesh.visible = false;
  return (frustum) => {
    let changed = false;
    for (const cell of cells) {
      const visible = frustum.intersectsBox(cell.box);
      if (visible !== cell.visible) {
        changed = true;
        cell.visible = visible;
      }
    }
    if (!changed) return;
    let count = 0;
    for (const cell of cells) {
      if (!cell.visible) continue;
      for (let i = 0; i < attrs.length; i++) {
        const attr = attrs[i];
        attr.array.set(cell.data[i], count * attr.itemSize);
      }
      count += cell.count;
    }
    mesh.count = count;
    mesh.visible = count > 0;
    if (count)
      for (const attr of attrs) {
        attr.updateRange.count = count * attr.itemSize;
        attr.needsUpdate = true;
      }
  };
}

// These rooms have hundreds of identical, immobile parts. Do not combine
// interactive exhibits, moving objects, or any of the lesson's meshes.
function batchFixtures(THREE, parent) {
  if (!parent) return;
  const sets = new Map();
  for (const mesh of parent.children) {
    if (
      !mesh.isMesh ||
      mesh.isInstancedMesh ||
      mesh.children.length ||
      mesh.material.transparent ||
      mesh.userData.dojoTopic ||
      mesh.castShadow
    )
      continue;
    const key = [mesh.geometry.id, mesh.material.id, mesh.receiveShadow].join('/');
    if (!sets.has(key)) sets.set(key, []);
    sets.get(key).push(mesh);
  }
  for (const items of sets.values()) {
    if (items.length < 4) continue;
    const first = items[0];
    const batch = new THREE.InstancedMesh(first.geometry, first.material, items.length);
    batch.name = first.name;
    batch.receiveShadow = first.receiveShadow;
    items.forEach((mesh, i) => {
      mesh.updateMatrix();
      batch.setMatrixAt(i, mesh.matrix);
      parent.remove(mesh);
    });
    parent.add(batch);
  }
}

export function sceneryVisibility(THREE, group) {
  for (const name of ['dojo-garden', 'dojo-garden-bridge', 'dojo-equipment', 'ferroviarios-hall']) {
    batchFixtures(THREE, group.getObjectByName(name));
  }
  group.updateMatrixWorld(true);
  const updates = [];
  group.traverse((mesh) => {
    if (
      !mesh.isInstancedMesh ||
      mesh.instanceMatrix.usage !== THREE.StaticDrawUsage ||
      mesh.castShadow
    )
      return;
    if (mesh.count < 8) return;
    updates.push(partition(THREE, mesh));
  });
  const ocean = group.getObjectByName('beach-sea');
  if (ocean) {
    const box = new THREE.Box3().setFromObject(ocean).expandByScalar(0.35);
    // The sea is much wider than the view. When looking inland opposite
    // corners can pass separate plane tests even with all rays pointing away.
    const corner = new THREE.Vector3();
    updates.push((frustum, camera) => {
      ocean.visible = false;
      if (!frustum.intersectsBox(box)) return;
      for (let i = 0; i < 8; i++) {
        corner.set(i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1).unproject(camera);
        if (corner.z <= box.max.z) {
          ocean.visible = true;
          break;
        }
      }
    });
  }
  // Skinned bounds in r128 do not follow the animated neck. Cull the
  // whole animal as a single unit with room for its longest stride.
  const bear = group.getObjectByName('polar-bear');
  const sphere = new THREE.Sphere(new THREE.Vector3(), 2.46);
  const cameraMatrix = new THREE.Matrix4(),
    last = new THREE.Matrix4(),
    frustum = new THREE.Frustum();
  return (camera) => {
    camera.updateMatrixWorld();
    cameraMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (!last.equals(cameraMatrix)) {
      last.copy(cameraMatrix);
      frustum.setFromProjectionMatrix(cameraMatrix);
      for (const update of updates) update(frustum, camera);
    }
    if (bear) {
      sphere.center.copy(bear.position);
      sphere.center.y += 0.8;
      bear.visible = frustum.intersectsSphere(sphere);
    }
  };
}
