import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadTestModel } from './load-test-model.mjs';
import { createCharacter } from '../public/js/scene/character.js';
import { TECHS } from '../public/js/data/techniques.js';
import { getSeq } from '../public/js/core/techniques.js';
import { solve } from '../public/js/core/kinematics.js';
import { evalSeq, seqDuration } from '../public/js/core/animation.js';
import { constrainJoints } from '../public/js/core/joint-limits.js';
import { fitConstrainedMpfbArms } from '../public/js/scene/mpfb-arm-fit.js';
import { KATA_CATALOG } from '../public/js/data/kata-catalog.js';
const scene = new THREE.Scene();
const M = Object.fromEntries(
  ['gi', 'skin', 'belt', 'hair', 'eye'].map((name) => [name, new THREE.MeshStandardMaterial()]),
);
const MAT = Object.fromEntries(
  ['hL', 'hR', 'fL', 'fR', 'eL', 'eR'].map((name) => [name, M.skin.clone()]),
);
const loaded = [],
  statuses = [];
const character = createCharacter({
  THREE,
  scene,
  M,
  MAT,
  loadAsset: async (id) => {
    loaded.push(id);
    return loadTestModel(id === 'kento' ? 'kento' : 'mpfb-human');
  },
  onStatus: (status, id) => statuses.push([status, id]),
});
character.setModel('kento');
const kento = await character.load('kento');
assert.ok(kento);
assert.equal(kento.group.name, 'character-kento');
assert.equal(kento.bones.size, 53);
assert.deepEqual(loaded, ['kento']);
assert.deepEqual(statuses.at(-1), ['ready', 'kento']);
let samples = 0;
function check(pose) {
  const joints = constrainJoints(solve(pose));
  const fitted = fitConstrainedMpfbArms(joints);
  character.draw(joints, 0.2);
  scene.updateMatrixWorld(true);
  for (const [bone, target] of [
    ['hand_l', 'hL'],
    ['hand_r', 'hR'],
    ['foot_l', 'footL'],
    ['foot_r', 'footR'],
  ]) {
    const value = fitted[target];
    const p = Array.isArray(value) ? value : target.startsWith('h') ? value.w : value.p;
    assert.ok(
      kento.bones
        .get(bone)
        .getWorldPosition(new THREE.Vector3())
        .distanceTo(new THREE.Vector3(...p)) < 1e-5,
      bone + ' follows the karate pose',
    );
  }
  const pelvis = kento.bones.get('pelvis').getWorldPosition(new THREE.Vector3());
  const hips = kento.bones
    .get('thigh_l')
    .getWorldPosition(new THREE.Vector3())
    .add(kento.bones.get('thigh_r').getWorldPosition(new THREE.Vector3()))
    .multiplyScalar(0.5);
  assert.ok(
    pelvis.distanceTo(hips) > 0.04 && pelvis.distanceTo(hips) < 0.046,
    'the waist retains its native separation from the hip sockets',
  );
  if (Math.hypot(...fitted.lean) < 0.1) {
    const neck = kento.bones.get('neck_01').getWorldPosition(new THREE.Vector3());
    const chest = kento.bones.get('spine_03').getWorldPosition(new THREE.Vector3());
    const forward = new THREE.Vector3(
      Math.sin((fitted.T * Math.PI) / 180),
      0,
      Math.cos((fitted.T * Math.PI) / 180),
    );
    assert.ok(neck.sub(chest).dot(forward) < 0.035, 'the neck stays aligned above the upper torso');
  }
  kento.group.traverse((mesh) => {
    assert.ok(mesh.matrixWorld.elements.every(Number.isFinite), mesh.name);
    if (mesh.isSkinnedMesh) {
      mesh.skeleton.update();
      const positions = mesh.geometry.attributes.position;
      for (let i = 0; i < positions.count; i += 113) {
        const p = mesh.boneTransform(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld);
        assert.ok(p.toArray().every(Number.isFinite));
        assert.ok(Math.hypot(p.x - fitted.pel[0], p.z - fitted.pel[2]) < 2.6, 'no exploded skin');
        assert.ok(p.y > -0.8 && p.y < 3.6, 'bounded body and finger silhouette');
      }
    }
  });
  samples++;
}
for (const tech of TECHS)
  for (const level of tech.levels.length ? tech.levels : ['chudan']) {
    const frames = getSeq(tech.id, tech.cat, level);
    for (let t = 0; t < seqDuration(frames); t += 0.7) check(evalSeq(frames, t).pose);
  }
for (const kata of KATA_CATALOG) for (const frame of kata.model.frames) check(frame.p);
character.setModel('legacy');
assert.equal(kento.group.visible, false);
character.setModel('kento');
assert.equal(await character.load('kento'), kento);
assert.deepEqual(loaded, ['kento'], 'switching reuses the loaded model');
character.setModel('mpfb');
const mpfb = await character.load();
assert.ok(mpfb && mpfb.group.visible && !kento.group.visible);
character.setModel('kento');
assert.ok(kento.group.visible && !mpfb.group.visible);
console.log(
  `Kento passed: ${samples} kihon/kata poses, 53 mapped bones, skinning, joint placement and independent model switching.`,
);
