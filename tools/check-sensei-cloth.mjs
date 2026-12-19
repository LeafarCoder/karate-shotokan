import { collisionTest } from './mesh-intersections.mjs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadTestModel } from './load-test-model.mjs';
import { createMpfbCharacter } from '../public/js/scene/character-mpfb.js';
import { constrainJoints } from '../public/js/core/joint-limits.js';
import { mirror } from '../public/js/core/poses.js';
import { solve } from '../public/js/core/kinematics.js';
import { getSeq } from '../public/js/core/techniques.js';
import { evalSeq, seqDuration } from '../public/js/core/animation.js';
import { TECHS } from '../public/js/data/techniques.js';
import { KATA_CATALOG } from '../public/js/data/kata-catalog.js';

// Test actual triangles in the viewer, independently of the garment's fit
// parameters. Three r128 boneTransform alone would ignore the crease morphs.
const [gltf, metadata] = await loadTestModel('sensei');
const model = createMpfbCharacter({ THREE, scene: new THREE.Scene(), root: gltf.scene, metadata });
const belt = [];
let jacket, trousers, human;
model.group.traverse((mesh) => {
  if (mesh.name === 'MPFB_Human') human = mesh;
  if (mesh.userData.hemAnchor) jacket = mesh;
  if (mesh.morphTargetDictionary?.hip_l !== undefined) trousers = mesh;
  if (mesh.isSkinnedMesh && mesh.name.startsWith('Obi_')) belt.push(mesh);
});
assert.equal(belt.filter((m) => m.userData.obiSide).length, 2);
assert.equal(belt.filter((m) => m.userData.obiKnot).length, 3);

function surface(mesh) {
  const { geometry, skeleton } = mesh;
  const { position, skinWeight, skinIndex } = geometry.attributes;
  const vertices = Array.from({ length: position.count }, () => new THREE.Vector3());
  const bones = skeleton.bones.map(() => new THREE.Matrix4());
  const temp = new THREE.Vector3(),
    v = new THREE.Vector3();
  const triangles = [];
  const used = new Set();
  for (let i = 0; i < geometry.index.count; i += 3) {
    const ids = [0, 1, 2].map((offset) => geometry.index.getX(i + offset));
    // In the exported A-pose, both forearms and hands sit beyond
    // the masked upper arms. Skip the head and feet in this pass.
    if (mesh === human && ids.every((id) => Math.abs(position.getX(id)) < 0.35)) continue;
    for (const id of ids) used.add(id);
    triangles.push(ids.map((id) => vertices[id]));
  }
  if (mesh === jacket) {
    const cut = geometry.attributes._cut;
    for (let i = 0; i < vertices.length; i++) vertices[i].row = Math.abs(cut.getX(i));
  }
  const active = Array.from(used);
  assert.ok(active.length);
  return () => {
    skeleton.bones.forEach((b, i) =>
      bones[i].multiplyMatrices(b.matrixWorld, skeleton.boneInverses[i]),
    );
    for (const i of active) {
      v.fromBufferAttribute(position, i);
      for (const [k, target] of (geometry.morphAttributes.position || []).entries()) {
        v.addScaledVector(temp.fromBufferAttribute(target, i), mesh.morphTargetInfluences[k]);
      }
      v.applyMatrix4(mesh.bindMatrix);
      const result = vertices[i].set(0, 0, 0);
      for (let j = 4 * i; j < 4 * i + 4; j++) {
        const w = skinWeight.array[j];
        if (w) result.addScaledVector(temp.copy(v).applyMatrix4(bones[skinIndex.array[j]]), w);
      }
      result.applyMatrix4(mesh.bindMatrixInverse).applyMatrix4(mesh.matrixWorld);
    }
    return triangles;
  };
}

const uwagi = surface(jacket),
  zubon = surface(trousers),
  arms = surface(human),
  tapes = belt.map(surface);
let samples = 0,
  cuffs;
const errors = [];
function check(label) {
  const top = uwagi();
  const hitsTrousers = collisionTest(zubon(), true),
    hitsJacket = collisionTest(top);
  if (hitsTrousers.crossed) errors.push(label + ' trouser self-contact');
  if (hitsTrousers(top)) errors.push(label + ' jacket / trousers');
  // The sleeve rows run from the armhole to the turned cuff. Check
  // both forearms against the upper arms and torso across the elbow.
  if (!cuffs) cuffs = top.filter(([a, b, c]) => Math.min(a.row, b.row, c.row) >= 33);
  if (hitsJacket(cuffs, (a, b, c) => Math.max(a.row, b.row, c.row) > 18))
    errors.push(label + ' forearm / upper jacket');
  if (hitsJacket(arms(), (a, b, c) => Math.min(a.row, b.row, c.row) < 33))
    errors.push(label + ' cuff / skin');
  tapes.forEach((tape, i) => {
    const triangles = tape();
    if (hitsTrousers(triangles)) errors.push(label + ' trousers / ' + belt[i].name);
    // The wraps and knot are intentionally attached to the jacket.
    if (belt[i].userData.obiSide && hitsJacket(triangles))
      errors.push(label + ' jacket / ' + belt[i].name);
  });
  samples++;
}
const fps = 60;
for (const technique of TECHS.filter(
  (t) =>
    (t.cat === 'geri' && t.levels.includes('jodan')) ||
    ['gyaku', 'age_uke', 'shuto_uke', 'empi'].includes(t.id),
)) {
  const frames = getSeq(
    technique.id,
    technique.cat,
    technique.levels.includes('jodan') ? 'jodan' : 'chudan',
  );
  for (const mirrored of [false, true]) {
    const label = technique.id + (mirrored ? ' left' : ' right');
    for (let i = 0; i < seqDuration(frames) * fps; i++) {
      const pose = evalSeq(frames, i / fps).pose;
      model.draw(constrainJoints(solve(mirrored ? mirror(pose) : pose)), i ? 1 / fps : 1);
      check(label + ' ' + i);
    }
  }
  console.log(technique.id, samples, 'frames checked so far,', errors.length, 'intersections');
}
// Follow the lead-in to each elevated kick so the springs are moving
// when the knee passes the sleeves. Skip long stretches of footwork.
for (const { id, model: kata } of KATA_CATALOG) {
  let previous = -Infinity;
  for (let i = 0; i < seqDuration(kata.frames) * fps; i++) {
    const joints = constrainJoints(solve(evalSeq(kata.frames, i / fps).pose));
    const height = Math.max(joints.footL.p[1], joints.footR.p[1]) - joints.pel[1];
    if (height < -0.38) continue;
    model.draw(joints, previous === i - 1 ? 1 / fps : 1);
    previous = i;
    if (height >= -0.12) check(id + ' ' + i);
  }
}
// Each kata enters shutō-uke from a different guard. Track moving sleeves
// through the preparation as well as the actual block.
let blocks = 0;
for (const { id, model: kata, info } of KATA_CATALOG) {
  for (const { k, tA, tB } of kata.steps) {
    if (!/shutō-uke/i.test(info[k]?.rom)) continue;
    blocks++;
    for (let i = 0; i < (tA - tB) * fps; i++) {
      const pose = evalSeq(kata.frames, tB + i / fps).pose;
      model.draw(constrainJoints(solve(pose)), i ? 1 / fps : 1);
      check(id + ' shutō-uke ' + k + ' frame ' + i);
    }
  }
}
assert.ok(blocks >= 14, 'include all Heian knife-hand blocks');
// In Sandan the pressing hand passes the other cuff as the spear hand
// withdraws behind the waist. Check both sides of that change of direction.
const sandan = KATA_CATALOG.find(({ id }) => id === 'heian-sandan').model;
const nukite = sandan.steps.find(({ k }) => k === 8);
const escape = sandan.steps.find(({ k }) => k === 9);
const first = Math.floor(nukite.tB * fps);
const finish = Math.ceil((escape.tB + sandan.frames[escape.first].t) * fps);
for (let i = first; i <= finish; i++) {
  const pose = evalSeq(sandan.frames, i / fps).pose;
  model.draw(constrainJoints(solve(pose)), i === first ? 1 : 1 / fps);
  check('Sandan nukite and wrist escape ' + i);
}
// The leading thumb passes the opposite cuff twice as the crossed
// wrists rise into jūji-uke and turn over into the pressing block.
const godan = KATA_CATALOG.find(({ id }) => id === 'heian-godan').model;
const rise = godan.steps.find(({ k }) => k === 9);
const press = godan.steps.find(({ k }) => k === 10);
const startRise = Math.floor(rise.tB * fps);
for (let i = startRise; i <= Math.ceil(press.tA * fps); i++) {
  const pose = evalSeq(godan.frames, i / fps).pose;
  model.draw(constrainJoints(solve(pose)), i === startRise ? 1 : 1 / fps);
  check('Godan crossed wrists ' + i);
}
// Also include all levels, closed stances and turns. Sample each key
// directly (including those with zero hold) and the midpoint on entry.
function checkSequence(label, frames) {
  let start = 0;
  for (const [i, frame] of frames.entries()) {
    if (i && frame.t) {
      const midpoint = evalSeq(frames, start + frame.t / 2).pose;
      model.draw(constrainJoints(solve(midpoint)), 1);
      check(label + ' transition ' + i);
    }
    model.draw(constrainJoints(solve(frame.p)), 1);
    check(label + ' key ' + i);
    start += frame.t + frame.h;
  }
}
for (const { id, cat, levels } of TECHS)
  for (const level of levels.length ? levels : ['chudan'])
    checkSequence(id + ' ' + level, getSeq(id, cat, level));
for (const { id, model: kata } of KATA_CATALOG) checkSequence(id, kata.frames);
assert.deepEqual(errors, []);
console.log('Sensei cloth clearance passed across ' + samples + ' poses.');
