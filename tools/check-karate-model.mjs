import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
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

const sensei = process.argv.includes('--sensei');
const [gltf, metadata] = await loadTestModel(sensei ? 'sensei' : 'karate-prototype');
const scene = new THREE.Scene();
const model = createMpfbCharacter({ THREE, scene, root: gltf.scene, metadata });
scene.updateMatrixWorld(true);
assert.equal(model.group.name, sensei ? 'character-sensei' : 'character-karate');
let baseline, jacket, jacketBind;
const correctives = new Map(),
  belt = new Map();
if (sensei) {
  const [original, bind] = await loadTestModel('karate-prototype');
  assert.deepEqual(metadata.bones, bind.bones);
  baseline = createMpfbCharacter({ THREE, scene, root: original.scene, metadata: bind });
  model.group.traverse((mesh) => {
    if (!mesh.isSkinnedMesh) return;
    if (mesh.userData.hemAnchor) {
      jacket = mesh;
      jacketBind = mesh.geometry.attributes.position.array.slice();
    }
    if (mesh.userData.obiSide) {
      const positions = mesh.geometry.attributes.position.array;
      belt.set(mesh.userData.obiSide, { positions, rest: positions.slice(), moved: false });
    }
    for (const [name, index] of Object.entries(mesh.morphTargetDictionary || {})) {
      const offsets = mesh.geometry.morphAttributes.position[index].array;
      assert.ok(offsets.every((x) => Number.isFinite(x) && Math.abs(x) < 0.04));
      assert.ok(offsets.some((x) => Math.abs(x) > 0.005));
      correctives.set(name, { mesh, index, min: 1, max: 0 });
    }
  });
  assert.deepEqual([...correctives.keys()].sort(), [
    'elbow_l',
    'elbow_r',
    'hip_l',
    'hip_r',
    'knee_l',
    'knee_r',
    'shoulder_l',
    'shoulder_r',
  ]);
  assert.deepEqual([...belt.keys()].sort(), ['L', 'R']);
  assert.ok(jacket, 'the jacket exports its waist attachment');
}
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
  const joints = constrainJoints(solve(pose));
  if (sensei) {
    baseline.draw(joints, 0.1);
  }
  model.draw(joints, 0.1);
  if (sensei) {
    for (const [name, bone] of model.bones) {
      // The denser Sensei web needs a different thumb tuck. Its local
      // attachments must still match the prototype at all three joints.
      // check-hand-library also checks the axes and angles on each mesh.
      const reference = baseline.bones.get(name);
      assert.ok(
        name.startsWith('thumb_')
          ? bone.position.distanceTo(reference.position) < 1e-6
          : bone.matrixWorld.equals(reference.matrixWorld),
        name + ' deviated from the original rig at sample ' + samples,
      );
    }
    for (const fold of correctives.values()) {
      const value = fold.mesh.morphTargetInfluences[fold.index];
      assert.ok(value >= 0 && value <= 1);
      fold.min = Math.min(fold.min, value);
      fold.max = Math.max(fold.max, value);
    }
    for (const end of belt.values()) {
      end.moved ||= end.positions.some((value, i) => Math.abs(value - end.rest[i]) > 0.05);
    }
  }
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
    if (sensei)
      for (const frame of frames) {
        check(frame.p);
        check(mirror(frame.p));
      }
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
for (const kata of KATA_CATALOG) {
  const frames = kata.model.frames;
  for (const frame of frames) check(frame.p);
  if (sensei) for (let t = 0; t < seqDuration(frames); t += 0.2) check(evalSeq(frames, t).pose);
}
for (const [name, fold] of correctives)
  assert.ok(fold.max - fold.min > 0.25, name + ' responds to flexion');
for (const [name, end] of belt) assert.ok(end.moved, name + ' belt end reacts to leg lift');
if (sensei) {
  const { position, normal } = jacket.geometry.attributes;
  const frames = getSeq('mae', TECHS.find((tech) => tech.id === 'mae').cat, 'jodan');
  const drawAt = (t, dt) => model.draw(constrainJoints(solve(evalSeq(frames, t).pose)), dt);
  drawAt(0, 1);
  const start = position.array.slice();
  let maxRise = 0,
    lag = 0;
  // Play a high kick in real time, then hold the kime and check that the
  // cloth relaxes to the same shape as seeking directly to that pose.
  const impact = frames[0].h + frames[1].t + frames[2].t;
  for (let t = frames[0].h; t < impact; t += 1 / 60) {
    drawAt(t, 1 / 60);
    for (let i = 0; i < position.count; i++) {
      if (jacket.geometry.attributes._cut.getX(i)) continue;
      const y = start[3 * i + 1];
      if (jacketBind[3 * i + 1] >= jacket.userData.hemAnchor) {
        assert.equal(position.getY(i), y, 'the jacket stays pinned above the obi');
      } else {
        maxRise = Math.max(maxRise, position.getY(i) - y);
      }
    }
  }
  assert.ok(maxRise > 0.08 && maxRise < 0.46, 'bounded lift across the kicking thigh');
  drawAt(impact, 1 / 60);
  const moving = position.array.slice();
  const pants = correctives.get('hip_l').mesh.geometry.attributes;
  const kicking = pants.position.array.slice();
  for (let i = 0; i < 36; i++) drawAt(impact, 1 / 60);
  const held = position.array.slice();
  const resting = pants.position.array.slice();
  drawAt(impact, 1);
  for (let i = 0; i < held.length; i++) {
    assert.ok(Math.abs(position.array[i] - held[i]) < 0.0001, 'hem settles after a kick');
    const index = Math.floor(i / 3);
    if (jacketBind[index * 3 + 1] < jacket.userData.hemAnchor) {
      lag = Math.max(lag, Math.abs(held[i] - moving[i]));
    }
  }
  assert.ok(lag > 0.0001, 'moving fabric trails the pose');
  assert.ok(normal.array.every(Number.isFinite), 'finite garment normals');
  assert.ok(pants.normal.array.every(Number.isFinite), 'finite trouser normals');
  // No crease morph reaches the turned trouser hems. Differences at
  // identical foot poses here measure only the cloth following the foot.
  let ankleLag = 0;
  for (let i = 0; i < pants.uv.count; i++) {
    if ((1 - pants.uv.getY(i)) / 23 > 0.145) continue;
    for (let j = i * 3; j < i * 3 + 3; j++) {
      assert.ok(
        Math.abs(resting[j] - pants.position.array[j]) < 0.0001,
        'trouser hem settles after impact',
      );
      ankleLag = Math.max(ankleLag, Math.abs(kicking[j] - resting[j]));
    }
  }
  assert.ok(
    ankleLag > 0.0001 && ankleLag < 0.03,
    'the trouser hem follows the kick with bounded lag',
  );

  // Measure sleeve inertia at an identical punch pose so arm movement
  // alone cannot satisfy the check. Seeking clears the fabric's momentum.
  const punch = getSeq('gyaku', TECHS.find((t) => t.id === 'gyaku').cat, 'jodan');
  const strike = punch[0].h + punch[1].t;
  function punchAt(t, dt) {
    model.draw(constrainJoints(solve(evalSeq(punch, t).pose)), dt);
  }
  punchAt(0, 1);
  for (let t = punch[0].h; t < strike; t += 1 / 60) punchAt(t, 1 / 60);
  punchAt(strike, 1 / 60);
  const extended = position.array.slice();
  punchAt(strike, 1);
  let shoulderLag = 0,
    cuffLag = 0;
  for (let i = 0; i < position.count; i++) {
    const row = Math.abs(jacket.geometry.attributes._cut.getX(i));
    const offset = Math.hypot(
      ...[0, 1, 2].map((j) => extended[3 * i + j] - position.array[3 * i + j]),
    );
    if (row > 2 && row < 18) shoulderLag = Math.max(shoulderLag, offset);
    if (row >= 42) cuffLag = Math.max(cuffLag, offset);
  }
  assert.ok(shoulderLag > 0.0001, 'shoulder pleats settle after the punch');
  assert.ok(cuffLag > 0.0001, 'cuffs settle after the punch');
  for (const [side, { positions }] of belt) {
    let bottom = Infinity;
    for (let i = 1; i < positions.length; i += 3) bottom = Math.min(bottom, positions[i]);
    assert.ok(bottom < 0.86, side + ' belt tip hangs below the knot during a punch');
  }
}
if (!sensei && process.argv.includes('--review'))
  writeFileSync('/private/tmp/karate-model-poses.json', JSON.stringify({ bind, poses: review }));
console.log(
  `${sensei ? 'Sensei (matched thumb anchors and all other bone matrices)' : 'Karate prototype'}: ${samples} technique/kata samples; 2 sewn surfaces; ${cloth} clothing meshes; 65 authored bones; masked anatomy; normalized weights and finite bounded deformation.`,
);
