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

// A triangle can overlap several 25 mm grid cells. Only test pairs that
// share at least one cell, including edges crossing the opposite surface.
function visit(triangles, callback) {
  for (const triangle of triangles) {
    const [a, b, c] = triangle;
    triangle.x0 = Math.min(a.x, b.x, c.x);
    triangle.x1 = Math.max(a.x, b.x, c.x);
    triangle.y0 = Math.min(a.y, b.y, c.y);
    triangle.y1 = Math.max(a.y, b.y, c.y);
    triangle.z0 = Math.min(a.z, b.z, c.z);
    triangle.z1 = Math.max(a.z, b.z, c.z);
    const minX = Math.floor(triangle.x0 * 40),
      maxX = Math.floor(triangle.x1 * 40);
    const minY = Math.floor(triangle.y0 * 40),
      maxY = Math.floor(triangle.y1 * 40);
    const minZ = Math.floor(triangle.z0 * 40),
      maxZ = Math.floor(triangle.z1 * 40);
    for (let x = minX; x <= maxX; x++)
      for (let y = minY; y <= maxY; y++)
        for (let z = minZ; z <= maxZ; z++)
          if (callback(x + 2048 * (y + 2048 * z), triangle)) return true;
  }
  return false;
}
const hit = new THREE.Vector3(),
  ray = new THREE.Ray();
function pierces(a, b, c, d, e) {
  ray.origin.copy(a);
  ray.direction.subVectors(b, a);
  const length = ray.direction.lengthSq();
  ray.direction.normalize();
  return ray.intersectTriangle(c, d, e, false, hit) && hit.distanceToSquared(a) < length;
}
function intersect(a, b, c, d, e, f) {
  return (
    pierces(a, b, d, e, f) ||
    pierces(b, c, d, e, f) ||
    pierces(c, a, d, e, f) ||
    pierces(d, e, a, b, c) ||
    pierces(e, f, a, b, c) ||
    pierces(f, d, a, b, c)
  );
}
function overlaps(t, candidates, skip, self) {
  const [a, b, c] = t;
  for (const other of candidates) {
    if (
      t.x0 > other.x1 ||
      t.x1 < other.x0 ||
      t.y0 > other.y1 ||
      t.y1 < other.y0 ||
      t.z0 > other.z1 ||
      t.z1 < other.z0
    )
      continue;
    const [d, e, f] = other;
    // Faces sharing a sewn vertex meet by construction. Check every
    // other pair, including folds within a single trouser leg.
    if (
      self &&
      (a === d ||
        a === e ||
        a === f ||
        b === d ||
        b === e ||
        b === f ||
        c === d ||
        c === e ||
        c === f)
    )
      continue;
    if (skip && skip(d, e, f)) continue;
    if (intersect(a, b, c, d, e, f)) return true;
  }
  return false;
}
function collisionTest(triangles, checkSelf = false) {
  const cells = new Map();
  let crossed = false;
  visit(triangles, (key, t) => {
    let list = cells.get(key);
    if (!list) cells.set(key, (list = []));
    else if (checkSelf && !crossed) crossed = overlaps(t, list, null, true);
    list.push(t);
  });
  const hits = (other, skip) =>
    visit(other, (key, t) => {
      const candidates = cells.get(key);
      return candidates && overlaps(t, candidates, skip, false);
    });
  hits.crossed = crossed;
  return hits;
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
    ['gyaku', 'age_uke', 'shuto_uke'].includes(t.id),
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
assert.deepEqual(errors, []);
console.log('Sensei cloth clearance passed across ' + samples + ' poses.');
