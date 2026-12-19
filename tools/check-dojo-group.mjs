import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createDojoGroup } from '../public/js/scene/dojo-group.js';
import { dojoProfiles, fitDojoBuild } from '../public/js/scene/dojo-build.js';
import {
  DOJO_GROUP_STUDENTS,
  sampleDojoGroupStudent,
} from '../public/js/scene/dojo-group-motion.js';
import {
  DOJO_PARTNER_STUDENTS,
  sampleDojoPartner,
} from '../public/js/scene/dojo-partner-motion.js';
import { B } from '../public/js/core/poses.js';
import { len, sub } from '../public/js/core/math.js';

const solo = DOJO_GROUP_STUDENTS;
const paired = DOJO_PARTNER_STUDENTS;
const students = [...solo, ...paired];
assert.equal(solo.length, 4);
assert.equal(paired.length, 4);
assert(
  new Set(paired.map((student) => student.belt)).size >= 4,
  'partner group has visibly different belt colours',
);
for (const index of [0, 2]) {
  assert.equal(paired[index].yaw, 0);
  assert.equal(paired[index + 1].yaw, Math.PI, 'partners face one another');
}
let distinctSoloFrames = 0,
  distinctPairFrames = 0,
  contactChecks = 0;
function worldHand(sample, config, side) {
  return new THREE.Vector3(...sample.joints['h' + side].w)
    .multiplyScalar(config.scale)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), config.yaw || 0)
    .add(new THREE.Vector3(...config.position));
}
for (let time = 0; time <= 60; time += 0.15) {
  const individual = solo.map((_, index) => sampleDojoGroupStudent(index, time));
  const partners = paired.map((_, index) => sampleDojoPartner(index, time));
  if (new Set(individual.map((sample) => sample.phase)).size >= 3) distinctSoloFrames++;
  if (partners[0].phase !== partners[2].phase) distinctPairFrames++;
  for (const index of [0, 2]) {
    assert.equal(
      partners[index].localTime,
      partners[index + 1].localTime,
      'attack and defence share a clock',
    );
    assert.equal(
      partners[index].phase,
      partners[index + 1].phase,
      'blocks correspond to the attack phase',
    );
    if (partners[index].phase === 'attack-block' && !partners[index].moving) {
      const fist = worldHand(partners[index], paired[index], 'R');
      const block = worldHand(partners[index + 1], paired[index + 1], 'L');
      assert(
        fist.distanceTo(block) < 0.25 && fist.distanceTo(block) > 0.08,
        'attack reaches the matching guard with a small non-contact gap',
      );
      contactChecks++;
    }
  }
  for (const [index, { joints: j }] of [...individual, ...partners].entries()) {
    const fit = fitDojoBuild(j, dojoProfiles[students[index].id]);
    for (const side of ['L', 'R']) {
      assert.deepEqual(fit['h' + side].w, j['h' + side].w, 'build preserves wrist targets');
      assert.deepEqual(fit['foot' + side], j['foot' + side], 'build preserves foot placement');
      for (const [a, b, expected] of [
        ['hip' + side, 'knee' + side, B.thigh],
        ['sh' + side, 'el' + side, B.upper],
      ])
        assert(
          Math.abs(len(sub(j[a], j[b])) - expected) < 1e-5,
          'anatomical segment lengths remain fixed',
        );
      assert(Math.abs(len(sub(j['knee' + side], j['foot' + side].p)) - B.shin) < 1e-5);
      assert(Math.abs(len(sub(j['el' + side], j['h' + side].w)) - B.fore) < 1e-5);
    }
  }
}
assert(
  distinctSoloFrames > 100 && distinctPairFrames > 100,
  'students and separate pairs stay visibly out of sync',
);
assert(contactChecks > 40, 'both drills reach their held attack/block poses repeatedly');
const previousDocument = globalThis.document;
globalThis.document = { hidden: false };
try {
  const group = new THREE.Group();
  const practice = createDojoGroup({
    THREE,
    envGroup: group,
    std: (options) => new THREE.MeshStandardMaterial(options),
  });
  assert.equal(group.getObjectByName('dojo-practice-group').children.length, 4);
  assert.equal(group.getObjectByName('dojo-partner-group').children.length, 4);
  const shadows = group.getObjectByName('dojo-group-shadows');
  assert.equal(shadows.count, 16);
  const instance = new THREE.Matrix4();
  const point = new THREE.Vector3();
  let triangles = 0;
  group.traverse((mesh) => {
    if (mesh.isMesh)
      triangles += (mesh.geometry.index?.count || mesh.geometry.attributes.position.count) / 3;
  });
  assert(triangles < 100000, 'eight background figures have a bounded geometry budget');
  for (let frame = 0; frame < 100; frame++) {
    practice.update(0.21);
    group.updateMatrixWorld(true);
    group.traverse((mesh) => {
      assert(mesh.matrixWorld.elements.every(Number.isFinite));
      if (mesh === shadows) {
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, instance);
          point.setFromMatrixPosition(instance);
          assert(
            point.y > 0 && point.y < 0.005 && Math.hypot(point.x, point.z) > 5.8,
            'student shadows stay on the perimeter floor',
          );
        }
        return;
      }
      if (!mesh.isMesh) return;
      const positions = mesh.geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
        assert(
          point.y > -0.015,
          `figures stay above the floor: frame=${frame}, actor=${mesh.parent.parent.name}, part=${mesh.parent.children.indexOf(mesh)}, point=${point.toArray()}`,
        );
        assert(
          Math.abs(point.x) < 8.8 && Math.abs(point.z) < 8.8,
          'limbs stay inside the dojo walls',
        );
        assert(
          Math.hypot(point.x, point.z) > 5.8,
          `students keep the central practice area clear: ${point.toArray()}`,
        );
      }
    });
    for (const pair of ['high', 'middle']) {
      const attackFeet = group
        .getObjectByName(`dojo-partner-${pair}-attacker`)
        .children[0].children.slice(-4);
      const defenceFeet = group
        .getObjectByName(`dojo-partner-${pair}-defender`)
        .children[0].children.slice(-4);
      for (const a of attackFeet)
        for (const b of defenceFeet) {
          assert(
            !new THREE.Box3().setFromObject(a).intersectsBox(new THREE.Box3().setFromObject(b)),
            'partners keep their feet clear at the closer distance',
          );
        }
    }
  }
  const snapshot = () => {
    const matrices = [];
    group.traverse((mesh) => {
      if (mesh.isMesh) matrices.push(mesh.matrix.toArray());
    });
    return matrices;
  };
  let before = snapshot();
  document.hidden = true;
  practice.update(1);
  assert.deepEqual(snapshot(), before, 'hidden tabs pause group animation');
  document.hidden = false;
  const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 40);
  camera.position.set(0, 2, 4);
  camera.lookAt(0, 1, 20);
  practice.prepare(camera);
  practice.update(1);
  assert.deepEqual(snapshot(), before, 'offscreen groups do no animation work');
  camera.position.set(0, 4, 0);
  camera.lookAt(-6, 1, -5);
  practice.prepare(camera, true);
  before = snapshot();
  practice.update(1);
  assert.deepEqual(snapshot(), before, 'reduced motion keeps students in static guards');
  console.log(
    `Dojo group passed: eight students, ${triangles} triangles; offset solo drills, matching paired attacks/blocks, coloured belts, full wall/floor/kata clearance, hidden/offscreen pauses and reduced motion.`,
  );
} finally {
  if (previousDocument === undefined) delete globalThis.document;
  else globalThis.document = previousDocument;
}
