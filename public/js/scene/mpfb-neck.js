// The game rigs blend neck weights all the way up the scalp. Before articulating
// the head independently, keep the skull rigid and taper the correction through
// the upper neck. Preserve the authored contribution of the chest and jacket.
export function prepareNeckSkin({ THREE, root, bones, rest, isSensei }) {
  const point = new THREE.Vector3();
  const headHeight = rest.get('head').position.y;
  const collarHeight = rest.get('neck_01').position.y;
  const { smoothstep } = THREE.MathUtils;
  root.traverse((mesh) => {
    if (!mesh.isSkinnedMesh) return;
    const neck = mesh.skeleton.bones.indexOf(bones.get('neck_01'));
    const head = mesh.skeleton.bones.indexOf(bones.get('head'));
    if (neck < 0 || head < 0) return;
    const { skinIndex, skinWeight, position } = mesh.geometry.attributes;
    const underCollar = isSensei && mesh.name === 'MPFB_Human';
    for (let i = 0; i < skinIndex.count; i++) {
      let n = -1,
        h = -1;
      for (let k = 4 * i; k < 4 * i + 4; k++) {
        if (!skinWeight.array[k]) continue;
        if (skinIndex.array[k] === neck) n = k;
        if (skinIndex.array[k] === head) h = k;
      }
      if (n < 0) continue;
      if (underCollar) {
        // The lower neck retains more width with the distributed twist.
        // Tuck its sides inside the fitted gi, fading out above the collar.
        const x = position.getX(i);
        const y = position.getY(i) - collarHeight;
        const band = smoothstep(y, -0.13, -0.06) * (1 - smoothstep(y, -0.02, 0.035));
        const sides = 1 - smoothstep(Math.abs(x), 0.08, 0.14);
        position.setX(i, x * (1 - 0.15 * band * sides));
      }
      if (h < 0) continue;
      mesh.boneTransform(i, point).applyMatrix4(mesh.matrixWorld);
      const share = smoothstep(point.y - headHeight, -0.085, -0.02);
      const transfer = skinWeight.array[n] * share;
      skinWeight.array[n] -= transfer;
      skinWeight.array[h] += transfer;
    }
  });
}
