import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { loadTestModel } from './load-test-model.mjs';
import { createMpfbCharacter } from '../public/js/scene/character-mpfb.js';
import { constrainJoints } from '../public/js/core/joint-limits.js';
import { solve } from '../public/js/core/kinematics.js';
import { getSeq } from '../public/js/core/techniques.js';
import { evalSeq, seqDuration } from '../public/js/core/animation.js';
import { TECHS } from '../public/js/data/techniques.js';
import { KATA_CATALOG } from '../public/js/data/kata-catalog.js';

const [gltf, metadata] = await loadTestModel('karate-prototype');
const scene = new THREE.Scene();
const model = createMpfbCharacter({ THREE, scene, root: gltf.scene, metadata });
scene.updateMatrixWorld(true);
assert.equal(model.group.name, 'character-karate');
const sewn = [];
model.group.traverse((object) => {
  if (object.userData.connected_surface_components === 1) sewn.push(object);
});
assert.equal(sewn.length, 2, 'export has a sewn jacket and sewn trousers');
for (const garment of sewn) {
  // UV/material splits duplicate vertices in glTF. Weld identical bind positions
  // for this connectivity check, then follow triangle edges across those seams.
  const keys = new Map(),
    parents = [];
  const find = (i) => (parents[i] === i ? i : (parents[i] = find(parents[i])));
  function vertex(mesh, i) {
    const point = new THREE.Vector3()
      .fromBufferAttribute(mesh.geometry.attributes.position, i)
      .applyMatrix4(mesh.matrixWorld);
    const key = point
      .toArray()
      .map((v) => Math.round(v * 1e5))
      .join(',');
    if (!keys.has(key)) {
      keys.set(key, parents.length);
      parents.push(parents.length);
    }
    return keys.get(key);
  }
  garment.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const index = mesh.geometry.index;
    for (let i = 0; i < index.count; i += 3) {
      const triangle = [0, 1, 2].map((j) => vertex(mesh, index.getX(i + j)));
      for (const point of triangle.slice(1)) parents[find(point)] = find(triangle[0]);
    }
  });
  assert.equal(
    new Set(parents.map((_, i) => find(i))).size,
    1,
    garment.name + ' has actual connected triangle topology, not loose sleeve/leg islands',
  );
}
assert.ok(
  metadata.bodyMask.removedVertices > 2000,
  'covered anatomy is removed from the web asset',
);
const bind = Object.fromEntries(
  [...model.bones].map(([name, bone]) => [name, bone.matrixWorld.toArray()]),
);
let cloth = 0;
model.group.traverse((mesh) => {
  if (!mesh.isSkinnedMesh) return;
  if (/^(Gi|Obi)/.test(mesh.name)) cloth++;
  const weights = mesh.geometry.attributes.skinWeight;
  for (let i = 0; i < weights.count; i++) {
    const sum = weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i);
    assert.ok(Math.abs(sum - 1) < 1e-4, `${mesh.name} vertex ${i} has normalized weights`);
  }
});
assert.ok(cloth >= 6, 'connected jacket, trousers and belt have skinning');
assert.equal(model.bones.size, 65, '53 base bones plus 12 authored twist deformers');
for (const side of ['l', 'r']) {
  for (let i = 1; i <= 6; i++) {
    const helper = model.bones.get(`lowerarm_${side}_twist_${i}`);
    assert.ok(helper && helper.parent === model.bones.get(`lowerarm_${side}`));
    model.group.traverse((mesh) => {
      if (mesh.isSkinnedMesh) {
        assert.equal(
          mesh.skeleton.bones.filter((b) => b.name === helper.name).length,
          1,
          'reuse authored twist bone without adding a duplicate at runtime',
        );
      }
    });
  }
}
let samples = 0;
function check(pose) {
  model.draw(constrainJoints(solve(pose)), 0.1);
  scene.updateMatrixWorld(true);
  model.group.traverse((mesh) => {
    if (!mesh.isSkinnedMesh) return;
    mesh.skeleton.update();
    for (let i = 0; i < mesh.geometry.attributes.position.count; i += 71) {
      const p = mesh.boneTransform(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld);
      assert.ok(p.toArray().every(Number.isFinite), mesh.name + ' finite deformation');
      const pelvis = model.bones.get('pelvis').getWorldPosition(new THREE.Vector3());
      assert.ok(p.distanceTo(pelvis) < 2.5, mesh.name + ' no exploding weights');
    }
  });
  samples++;
}
const review = [];
for (const tech of TECHS) {
  for (const height of tech.levels.length ? tech.levels : ['chudan']) {
    const frames = getSeq(tech.id, tech.cat, height);
    for (let t = 0; t < seqDuration(frames); t += 0.7) check(evalSeq(frames, t).pose);
    if (['gyaku', 'age_uke', 'mae', 'keage', 'shuto_uke'].includes(tech.id)) {
      const frame = frames.find((f) => f.kime) || frames[Math.floor(frames.length / 2)];
      check(frame.p);
      review.push({
        name: tech.id + '-' + height,
        bones: Object.fromEntries([...model.bones].map(([n, b]) => [n, b.matrixWorld.toArray()])),
      });
    }
  }
}
for (const kata of KATA_CATALOG) for (const frame of kata.model.frames) check(frame.p);
if (process.argv.includes('--review'))
  writeFileSync('/private/tmp/karate-model-poses.json', JSON.stringify({ bind, poses: review }));
console.log(
  `Karate prototype: ${samples} technique/kata samples; 2 sewn surfaces; ${cloth} clothing meshes; 65 authored bones; masked anatomy; normalized weights and finite bounded deformation.`,
);
