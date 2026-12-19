import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadTestModel } from './load-test-model.mjs';
import { createMpfbCharacter } from '../public/js/scene/character-mpfb.js';
import { solve } from '../public/js/core/kinematics.js';
import { constrainJoints } from '../public/js/core/joint-limits.js';
import { getSeq } from '../public/js/core/techniques.js';
import { TECHS } from '../public/js/data/techniques.js';
import { mirror } from '../public/js/core/poses.js';

const poses = ['gyaku', 'age_uke', 'shuto_uke', 'empi', 'keage'].flatMap((id) => {
  const frames = getSeq(id, TECHS.find((t) => t.id === id).cat, 'chudan');
  const pose = frames.find((f) => f.kime).p;
  return [pose, mirror(pose)].map((p) => constrainJoints(solve(p)));
});
async function load(name) {
  const [gltf, metadata] = await loadTestModel(name);
  return createMpfbCharacter({ THREE, scene: new THREE.Scene(), root: gltf.scene, metadata });
}
const point = (mesh, i) =>
  mesh.boneTransform(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld);

// Compare lengths of actual triangle edges across the twist rings. Exclude
// the hand transition and use a ratio so this detects local pinches at any scale.
const sensei = await load('sensei');
const skin = sensei.group.getObjectByName('MPFB_Human');
const {
  index,
  attributes: { position },
} = skin.geometry;
const bind = Array.from({ length: position.count }, (_, i) => point(skin, i));
const edges = [];
for (const side of ['l', 'r']) {
  const origin = sensei.bones.get('lowerarm_' + side).getWorldPosition(new THREE.Vector3());
  const axis = sensei.bones
    .get('hand_' + side)
    .getWorldPosition(new THREE.Vector3())
    .sub(origin);
  const onArm = bind.map((p) => {
    const t = p.clone().sub(origin).dot(axis) / axis.lengthSq();
    return t > 0.55 && t < 0.84 && p.distanceTo(origin.clone().addScaledVector(axis, t)) < 0.07;
  });
  for (let i = 0; i < index.count; i += 3)
    for (let k = 0; k < 3; k++) {
      const a = index.getX(i + k),
        b = index.getX(i + ((k + 1) % 3));
      if (a < b && onArm[a] && onArm[b]) edges.push([a, b, bind[a].distanceTo(bind[b])]);
    }
}
assert.ok(edges.length > 200);
let min = Infinity,
  max = 0;
for (const pose of poses) {
  sensei.draw(pose, 1);
  for (const [a, b, length] of edges) {
    const ratio = point(skin, a).distanceTo(point(skin, b)) / length;
    min = Math.min(min, ratio);
    max = Math.max(max, ratio);
  }
}
console.log(
  'Forearm edge lengths',
  edges.length,
  'edges,',
  poses.length,
  'poses,',
  min.toFixed(3),
  'to',
  max.toFixed(3),
  'of bind',
);
assert.ok(min > 0.65 && max < 1.5);

// The jacket has duplicate seam points on either side of the UV cut.
const kento = await load('kento');
const jacket = kento.group.getObjectByName('Object_229');
const seams = [
  [6250, 4447],
  [6261, 5396],
];
for (const pose of poses) {
  kento.draw(pose, 1);
  for (const [a, b] of seams)
    assert.ok(point(jacket, a).distanceTo(point(jacket, b)) < 0.0001, 'split shoulder seam');
}
