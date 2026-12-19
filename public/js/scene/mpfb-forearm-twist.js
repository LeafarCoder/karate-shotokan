// The exported game rig has one forearm bone. Spread pronation over its length
// while using the original elbow transform at the proximal end.
export function createForearmTwist({ THREE, root, bones, rest, prepared = false }) {
  const skins = [];
  root.traverse((mesh) => {
    if (mesh.isSkinnedMesh) skins.push(mesh);
  });
  const updates = [];
  const count = 6;
  for (const side of ['l', 'r']) {
    const name = 'lowerarm_' + side;
    const forearm = bones.get(name),
      bind = rest.get(name);
    const hand = bones.get('hand_' + side),
      handBind = rest.get(hand.name);
    const span = handBind.position.clone().sub(bind.position);
    const axis = span.clone().normalize().applyQuaternion(bind.worldQuaternion.clone().invert());
    const authored = Array.from({ length: count }, (_, i) => bones.get(name + '_twist_' + (i + 1)));
    const hasAuthored = authored.every(Boolean);
    if (!hasAuthored && authored.some(Boolean))
      throw new Error('Incomplete authored forearm twist chain: ' + name);
    const helpers = hasAuthored
      ? authored
      : Array.from({ length: count }, (_, i) => {
          const bone = new THREE.Bone();
          bone.name = name + '_twist_' + (i + 1);
          forearm.add(bone);
          return bone;
        });
    if (hasAuthored && !prepared) {
      for (const mesh of skins) {
        if (mesh.name === 'MPFB_Human')
          blendTwistWeights(THREE, mesh, [forearm, ...helpers], bind.position, span);
      }
    }
    const firstIndices = new Map();
    for (const mesh of hasAuthored ? [] : skins) {
      const skeleton = mesh.skeleton,
        original = skeleton.bones.indexOf(forearm);
      if (original < 0) continue;
      if (!firstIndices.has(skeleton)) {
        firstIndices.set(skeleton, skeleton.bones.length);
        for (const helper of helpers) {
          skeleton.bones.push(helper);
          skeleton.boneInverses.push(skeleton.boneInverses[original].clone());
        }
        // Reallocate before first WebGL upload.
        skeleton.init();
      }
      const { skinIndex, skinWeight } = mesh.geometry.attributes;
      const indices = new THREE.Vector4(),
        weights = new THREE.Vector4(),
        point = new THREE.Vector3();
      const first = firstIndices.get(skeleton);
      for (let i = 0; i < skinIndex.count; i++) {
        indices.fromBufferAttribute(skinIndex, i);
        weights.fromBufferAttribute(skinWeight, i);
        for (let slot = 0; slot < 4; slot++) {
          if (!weights.getComponent(slot) || indices.getComponent(slot) !== original) continue;
          mesh.boneTransform(i, point).applyMatrix4(mesh.matrixWorld);
          const fraction = point.sub(bind.position).dot(span) / span.lengthSq();
          // Leave the elbow ring alone and complete the roll before the wrist seam.
          const step = Math.round(count * THREE.MathUtils.smoothstep(fraction, 0.18, 0.94));
          if (step) indices.setComponent(slot, first + step - 1);
        }
        skinIndex.setXYZW(i, indices.x, indices.y, indices.z, indices.w);
      }
    }
    const inverseBindHand = handBind.worldQuaternion.clone().invert();
    const relative = new THREE.Quaternion(),
      wrist = new THREE.Quaternion();
    const radial = new THREE.Vector3(1, 0, 0);
    if (Math.abs(radial.dot(axis)) > 0.8) radial.set(0, 0, 1);
    radial.addScaledVector(axis, -radial.dot(axis)).normalize();
    const tangent = axis.clone().cross(radial);
    const distal = new THREE.Vector3();
    const target = new THREE.Quaternion();
    let initialized = false;
    updates.push((dt) => {
      forearm
        .getWorldQuaternion(relative)
        .invert()
        .multiply(hand.getWorldQuaternion(wrist))
        .multiply(inverseBindHand)
        .multiply(bind.worldQuaternion);
      distal.copy(radial).applyQuaternion(relative);
      const angle = Math.atan2(distal.dot(tangent), distal.dot(radial));
      // Choose bounded targets each draw so loops and technique changes cannot
      // accumulate turns. Ease intermediate rings through the half-turn seam.
      const blend = initialized ? 1 - Math.exp(-32 * dt) : 1;
      helpers.forEach((bone, i) => {
        target.setFromAxisAngle(axis, (angle * (i + 1)) / count);
        bone.quaternion.slerp(target, i === count - 1 ? 1 : blend);
      });
      initialized = true;
    });
    helpers.forEach((bone) => bone.updateWorldMatrix(true, false));
  }
  return (dt) => updates.forEach((update) => update(dt));
}

// Quantizing the skin to the nearest twist helper pinches short edges across
// ring boundaries. Interpolate the same six rotations in bind space. Preserve
// all other weights (especially the hand) and the authored cloth response.
function blendTwistWeights(THREE, mesh, chain, elbow, span) {
  const { skinIndex, skinWeight } = mesh.geometry.attributes;
  const ids = chain.map((bone) => mesh.skeleton.bones.indexOf(bone));
  if (ids.includes(-1)) return;
  const point = new THREE.Vector3();
  const indices = skinIndex.array,
    weights = skinWeight.array;
  const slots = [];
  for (let i = 0; i < skinIndex.count; i++) {
    slots.length = 0;
    let total = 0;
    for (let j = 4 * i; j < 4 * i + 4; j++) {
      if (!weights[j] || ids.includes(indices[j])) {
        slots.push(j);
        total += weights[j];
      }
    }
    if (!total || slots.length < 2) continue;
    const [first, second] = slots;
    mesh.boneTransform(i, point).applyMatrix4(mesh.matrixWorld);
    for (let k = 2; k < slots.length; k++) weights[slots[k]] = 0;
    const fraction = point.sub(elbow).dot(span) / span.lengthSq();
    const step = (chain.length - 1) * THREE.MathUtils.smoothstep(fraction, 0.18, 0.94);
    const lower = Math.floor(step);
    indices[first] = ids[lower];
    indices[second] = ids[Math.min(lower + 1, chain.length - 1)];
    weights[second] = total * (step - lower);
    weights[first] = total - weights[second];
  }
}
