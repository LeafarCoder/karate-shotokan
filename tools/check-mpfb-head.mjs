import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadTestModel } from './load-test-model.mjs';
import { createMpfbCharacter } from '../public/js/scene/character-mpfb.js';
import { TECHS } from '../public/js/data/techniques.js';
import { getSeq } from '../public/js/core/techniques.js';
import { KATA_CATALOG } from '../public/js/data/kata-catalog.js';
import { evalSeq } from '../public/js/core/animation.js';
import { solve } from '../public/js/core/kinematics.js';
import { constrainJoints } from '../public/js/core/joint-limits.js';
import { mirror } from '../public/js/core/poses.js';
const rig = process.argv[2] || 'mpfb-human';
const [asset, metadata] = await loadTestModel(rig);
const model = createMpfbCharacter({ THREE, scene: new THREE.Scene(), root: asset.scene, metadata });
asset.scene.updateMatrixWorld(true);
const head = model.bones.get('head'),
  neck = model.bones.get('neck_01');
const headBind = head.getWorldQuaternion(new THREE.Quaternion()).invert();
const neckBind = neck.getWorldQuaternion(new THREE.Quaternion()).invert();
const up = new THREE.Vector3(0, 1, 0);
const links = [head].map((b) => ({
  bone: b,
  local: b.position.clone(),
  length: b
    .getWorldPosition(new THREE.Vector3())
    .distanceTo(b.parent.getWorldPosition(new THREE.Vector3())),
}));
const shoulderBind = model.bones
  .get('upperarm_l')
  .getWorldPosition(new THREE.Vector3())
  .add(model.bones.get('upperarm_r').getWorldPosition(new THREE.Vector3()))
  .multiplyScalar(0.5);
const neckOffset = neck.getWorldPosition(new THREE.Vector3()).sub(shoulderBind);
const vertices = [];
asset.scene.traverse((mesh) => {
  if (!mesh.isSkinnedMesh) return;
  const ids = mesh.geometry.attributes.skinIndex,
    weights = mesh.geometry.attributes.skinWeight,
    pos = mesh.geometry.attributes.position;
  // Keep the original MPFB sample and cap oversampling on dense hair meshes.
  const stride = rig === 'mpfb-human' ? 11 : Math.max(11, Math.ceil(pos.count / 500));
  for (let i = 0; i < pos.count; i++) {
    let sum = 0;
    for (let n = 0; n < 4; n++)
      if (['head', 'neck_01'].includes(mesh.skeleton.bones[ids.array[i * 4 + n]]?.name))
        sum += weights.array[i * 4 + n];
    if (sum < 0.99999) continue;
    const world = mesh
      .boneTransform(i, new THREE.Vector3().fromBufferAttribute(pos, i))
      .applyMatrix4(mesh.matrixWorld);
    if (world.y < metadata.bones.head.head[1] - 0.02) continue;
    if (i % stride === 0) vertices.push({ mesh, index: i, local: head.worldToLocal(world) });
  }
});
assert.ok(vertices.length > 100, 'sample actual face/scalp/head skin vertices');
let samples = 0,
  worst = 0;
const sequences = [...KATA_CATALOG]
  .sort((a, b) => Number(b.id === 'heian-nidan') - Number(a.id === 'heian-nidan'))
  .map((k) => ({
    id: k.id,
    frames: k.model.frames,
    extra: k.id === 'heian-nidan' ? [k.model.steps[7].tA] : [],
  }));
for (const tech of TECHS)
  for (const level of tech.levels.length ? tech.levels : ['chudan'])
    sequences.push({
      id: `${tech.id}:${level}`,
      frames: getSeq(tech.id, tech.cat, level),
      extra: [],
    });
for (const kata of sequences) {
  // The reported side kick first, then kata/kihon held poses and transitions.
  const times = [...kata.extra];
  for (const frame of kata.frames)
    for (const u of [0.25, 0.5, 0.75, 1]) times.push(frame.t0 + frame.t * u);
  for (const time of times)
    for (const flipped of [false, true]) {
      const raw = evalSeq(kata.frames, time).pose;
      const joints = constrainJoints(solve(flipped ? mirror(raw) : raw));
      model.draw(joints, 1 / 60);
      const gaze = head.getWorldQuaternion(new THREE.Quaternion()).multiply(headBind).normalize();
      const lower = neck.getWorldQuaternion(new THREE.Quaternion()).multiply(neckBind).normalize();
      const turn = THREE.MathUtils.degToRad(joints.head - joints.T);
      const upper = lower.invert().multiply(gaze);
      const expected = new THREE.Quaternion().setFromAxisAngle(up, turn * 0.6);
      assert.ok(upper.angleTo(expected) < 1e-6, kata.id + ': skull shares the neck turn');
      if (joints.pelvicTilt || Math.hypot(...joints.lean) < 1e-6) {
        expected.setFromAxisAngle(up, THREE.MathUtils.degToRad(joints.head));
        assert.ok(gaze.angleTo(expected) < 1e-5, kata.id + ': preserve the intended gaze');
      }
      if (kata.id === 'heian-nidan' && kata.extra.includes(time)) {
        const side = flipped ? 'l' : 'r';
        const toes = model.bones
          .get('ball_' + side)
          .getWorldPosition(new THREE.Vector3())
          .sub(model.bones.get('foot_' + side).getWorldPosition(new THREE.Vector3()))
          .normalize();
        assert.ok(Math.abs(toes.y) < 0.001, 'actual human kicking-toe axis stays horizontal');
      }
      const shoulder = model.bones
        .get('upperarm_l')
        .getWorldPosition(new THREE.Vector3())
        .add(model.bones.get('upperarm_r').getWorldPosition(new THREE.Vector3()))
        .multiplyScalar(0.5);
      assert.ok(
        Math.abs(
          neck.getWorldPosition(new THREE.Vector3()).distanceTo(new THREE.Vector3(...joints.S)) -
            neckOffset.length(),
        ) < 1e-6,
        'neck root stays anchored to the upper chest as the shoulders move forward',
      );
      assert.ok(
        neck.getWorldPosition(new THREE.Vector3()).y > shoulder.y,
        'neck attaches above the shoulder centre',
      );
      for (const { bone, local, length } of links) {
        assert.ok(
          bone.position.distanceTo(local) < 1e-6,
          `${kata.id}: ${bone.name} must keep its bind attachment offset`,
        );
        const actual = bone
          .getWorldPosition(new THREE.Vector3())
          .distanceTo(bone.parent.getWorldPosition(new THREE.Vector3()));
        assert.ok(Math.abs(actual - length) < 1e-6, `${kata.id}: ${bone.name} segment stretches`);
      }
      const headInverse = head.matrixWorld.clone().invert();
      for (const { mesh, index, local } of vertices) {
        const point = mesh
          .boneTransform(
            index,
            new THREE.Vector3().fromBufferAttribute(mesh.geometry.attributes.position, index),
          )
          .applyMatrix4(mesh.matrixWorld);
        const error = point.applyMatrix4(headInverse).distanceTo(local);
        worst = Math.max(worst, error);
        assert.ok(error < 0.00001, `${kata.id}: head mesh shears by ${error.toFixed(5)}m`);
      }
      samples++;
    }
}
console.log(
  `${rig} head checks passed: ${samples} mirrored kata/kihon poses, ${vertices.length} face/scalp vertices, shared turn, fixed neck attachments and rigid head shape (max drift ${worst.toExponential(2)}m).`,
);
