// The exported jacket has split seam vertices on both shoulders assigned
// entirely to the right clavicle. Reuse the weights of the coincident cloth
// vertex so the panels stay sewn together when the shoulder girdle turns.
export function repairKentoShoulders(THREE, root) {
  const mesh = root.getObjectByName('Object_229');
  if (!mesh?.isSkinnedMesh) return;
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
  const clavicle = mesh.skeleton.bones.findIndex((bone) => bone.name === 'clavicle_r');
  const seam = new THREE.Vector3(),
    candidate = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    if (skinIndex.getX(i) !== clavicle || skinWeight.getX(i) !== 1) continue;
    seam.fromBufferAttribute(position, i);
    let best = -1,
      distance = 0.0001 ** 2;
    for (let j = 0; j < position.count; j++) {
      if (skinWeight.getX(j) === 1) continue;
      const d = candidate.fromBufferAttribute(position, j).distanceToSquared(seam);
      if (d < distance) {
        best = j;
        distance = d;
      }
    }
    if (best >= 0) {
      skinIndex.copyAt(i, skinIndex, best);
      skinWeight.copyAt(i, skinWeight, best);
    }
  }
}
