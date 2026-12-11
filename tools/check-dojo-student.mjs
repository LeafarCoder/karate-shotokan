import assert from 'node:assert/strict';
import * as THREE from 'three';
import { B } from '../public/js/core/poses.js';
import { len, sub, nrm, dot, add, mul, ortho } from '../public/js/core/math.js';
import {
  sampleDojoPractice,
  DOJO_PRACTICE_DURATION,
  DOJO_REPETITION_DURATION,
  DOJO_STRETCH_START,
} from '../public/js/scene/dojo-student-motion.js';
import { createDojoStudent } from '../public/js/scene/dojo-student.js';
import { jointViolations } from '../public/js/core/joint-limits.js';

const near = (a, b, message) => assert(Math.abs(a - b) < 1e-6, message);
const at = (t) => sampleDojoPractice(t).joints;
assert.deepEqual(at(0), at(DOJO_PRACTICE_DURATION), 'loop closes in the same seiza pose');
assert.deepEqual(at(0.1), at(1.2), 'seated pause stays still');
assert(at(2.76).footL.p[1] > 0.1, 'kick begins as soon as the landing recovers');
for (let t = 0; t < DOJO_PRACTICE_DURATION; t += 1 / 120) {
  const j = at(t);
  for (const side of ['L', 'R']) {
    near(len(sub(j['hip' + side], j['knee' + side])), B.thigh, 'thigh length stays constant');
    near(len(sub(j['knee' + side], j['foot' + side].p)), B.shin, 'shin length stays constant');
    near(len(sub(j['sh' + side], j['el' + side])), B.upper, 'upper arm length stays constant');
    near(len(sub(j['el' + side], j['h' + side].w)), B.fore, 'forearm length stays constant');
  }
}
for (const t of [2, 2.1, 2.2, 2.3])
  for (const side of ['L', 'R'])
    assert(at(t)['foot' + side].p[1] > 0.18, 'both feet leave the mat during the jump');
for (const side of ['L', 'R']) {
  near(
    len(sub(at(2.4)['foot' + side].p, at(2.7)['foot' + side].p)),
    0,
    'landing feet stay planted',
  );
  near(
    len(sub(at(0)['foot' + side].p, at(1.85)['foot' + side].p)),
    0,
    'no foot slide before takeoff',
  );
}
assert(at(2.56).pel[1] < at(2.4).pel[1], 'knees absorb the landing');
assert(at(2.7).kneeL[0] > 0.42 && at(2.7).kneeR[0] < -0.42, 'kiba knees track outward');
const velocity = (a, b) => (at(b).pel[1] - at(a).pel[1]) / (b - a);
for (const boundary of [1.9, 2.4])
  assert(
    Math.abs(velocity(boundary - 0.0001, boundary) - velocity(boundary, boundary + 0.0001)) < 0.02,
    'vertical speed stays continuous across takeoff and touchdown',
  );
near(
  at(5.82).kneeR[1],
  at(6.52).kneeR[1],
  'supporting knee stays grounded while the other leg folds',
);
for (const side of ['L', 'R']) {
  const j = at(0);
  const thigh = nrm(sub(j['knee' + side], j['hip' + side]));
  const hand = j['h' + side];
  assert(dot(hand.f, thigh) > 0.99999, 'seated fingers follow the upper leg');
  const palm = add(hand.w, mul(hand.f, 0.085));
  assert(len(ortho(sub(palm, j['hip' + side]), thigh)) > 0.1, 'seated palms clear the thigh cloth');
}
const strike = at(3.35);
assert.deepEqual(
  jointViolations(strike).filter(({ joint }) => ['hip', 'knee', 'ankle', 'neck'].includes(joint)),
  [],
  'kick leg and gaze stay within joint limits',
);
assert(strike.footL.p[0] > strike.pel[0] + 0.85, 'left kick extends laterally');
assert(strike.footL.p[1] > strike.pel[1] + 0.1, 'kick reaches chudan');
assert(
  strike.head >= 80 && strike.head - strike.T <= 80,
  'gaze follows the kick within neck range',
);
assert(
  strike.footR.d[0] < -0.08 && strike.footR.d[0] > -0.55,
  'support toes pivot past perpendicular to the kick',
);
for (let t = 2.7; t < 4.02; t += 1 / 120)
  near(len(sub(at(t).footR.p, at(2.7).footR.p)), 0, 'support ankle stays planted through the kick');

assert(
  dot(strike.hL.f, [1, 0, 0]) > 0.9,
  'left arm strikes in the same direction as the left kick',
);
assert(strike.hL.w[0] > strike.pel[0] + 0.55, 'left arm extends along the kick line');
for (let repeat = 0; repeat < 3; repeat++) {
  const offset = repeat * DOJO_REPETITION_DURATION;
  assert.equal(sampleDojoPractice(offset + 3.35).repetition, repeat + 1);
  assert.equal(sampleDojoPractice(offset + 3.35).mode, 'practice');
  assert(at(offset + 3.35).footL.p[0] > 0.6, 'each repetition performs the side kick');
}
assert.equal(sampleDojoPractice(DOJO_STRETCH_START - 0.01).mode, 'practice');
assert.equal(
  sampleDojoPractice(DOJO_STRETCH_START + 0.01).mode,
  'stretch',
  'stretch starts after the third repeat',
);
const stretchAt = (t) => at(DOJO_STRETCH_START + t);
const upperBodyCenterZ = (j) => {
  const headZ = j.S[2] + 0.205 * Math.sin((j.bow * Math.PI) / 180);
  return (0.87 * (j.pel[2] + j.S[2])) / 2 + 0.13 * headZ;
};
assert(stretchAt(0.65).footL.p[0] > 0.68, 'stance widens substantially before the forward hinge');
for (let t = 0; t <= 0.65; t += 1 / 120) {
  near(stretchAt(t).torsoUp[1], 1, 'torso stays upright while the initial stance opens');
  near(stretchAt(t).pel[2], 0, 'initial widening stays centered over the feet');
}
assert(
  stretchAt(0.65).pel[1] < stretchAt(0).pel[1] - 0.12,
  'widening lowers the pelvis before reaching for the mat',
);
for (let t = 0; t < 1.8; t += 1 / 120) {
  const j = stretchAt(t);
  assert(
    upperBodyCenterZ(j) >= j.footL.p[2] - 0.055 && upperBodyCenterZ(j) <= j.footL.p[2] + 0.1,
    'reaching torso counterbalances over the feet before palm contact',
  );
}
for (let t = 1.8; t < 4; t += 1 / 120) {
  const j = stretchAt(t);
  for (const [side, sign] of [
    ['L', 1],
    ['R', -1],
  ]) {
    near(
      len(sub(j['h' + side].w, [sign * 0.18, 0.035, 0.6])),
      0,
      'palms stay planted during the opening descent',
    );
    near(j['h' + side].palmDrop, 0.033, 'open palms maintain floor contact');
  }
  assert(
    upperBodyCenterZ(j) >= j.footL.p[2] - 0.055 && upperBodyCenterZ(j) <= j.hL.w[2] + 0.17,
    'supported descent stays inside the feet-to-palms support span',
  );
}
for (const boundary of [0.65, 1.8, 4, 5]) {
  const before = stretchAt(boundary - 0.000001),
    after = stretchAt(boundary + 0.000001);
  for (const part of ['pel', 'S', 'elL', 'elR'])
    assert(
      len(sub(before[part], after[part])) < 0.00001,
      'stretch support changes connect without a joint pop',
    );
  for (const side of ['L', 'R'])
    assert(
      len(sub(before['h' + side].w, after['h' + side].w)) < 0.00001,
      'stretch support changes connect without a hand pop',
    );
}
assert.deepEqual(stretchAt(5.01), stretchAt(9.99), 'forearm-supported hold lasts five seconds');
assert.deepEqual(stretchAt(11.81), stretchAt(16.79), 'full forward fold lasts five seconds');
const split = stretchAt(12);
for (let t = 0; t < 23; t += 0.1)
  for (const side of ['L', 'R']) {
    const foot = stretchAt(t)['foot' + side];
    near(foot.d[1], 0, 'stretch toes stay horizontal');
    near(foot.d[2], 1, 'stretch feet point forward');
    near(foot.u[1], 1, 'stretch soles stay flat against the mat');
  }
assert(
  dot(nrm(sub(split.kneeL, split.hipL)), nrm(sub(split.kneeR, split.hipR))) < -0.99999,
  'full split opens the legs into a 180 degree line',
);
assert(split.S[1] < 0.105 && split.bow === 90, 'torso folds fully forward to the floor');
for (const side of ['L', 'R']) {
  near(stretchAt(7)['el' + side][1], 0.033, 'forearm hold places elbows on the mat');
  near(stretchAt(7)['h' + side].w[1], 0.035, 'forearm hold places wrists at floor support height');
  assert(
    dot(nrm(sub(stretchAt(7)['el' + side], stretchAt(7)['sh' + side])), [0, -1, 0]) > 0.98,
    'upper arms stay nearly vertical above the supporting elbows',
  );
  for (let t = 19.25; t < 21.6; t += 0.1)
    near(
      len(sub(stretchAt(t)['h' + side].w, [side === 'L' ? 0.18 : -0.18, 0.035, 0.2])),
      0,
      'palms remain planted as the hips push up and legs close',
    );
}
assert(stretchAt(20).pel[1] > stretchAt(18).pel[1] + 0.15, 'palm support raises the hips');
assert(
  stretchAt(19.6).footL.p[0] < stretchAt(19.2).footL.p[0],
  'feet begin closing during the hand press',
);
for (let t = 18; t < 19.2; t += 0.1) {
  near(
    stretchAt(t).pel[1],
    stretchAt(18).pel[1],
    'legs remain on the floor while torso rises first',
  );
  near(
    stretchAt(t).footL.p[0],
    stretchAt(18).footL.p[0],
    'split stays open during the initial torso rise',
  );
}
for (let t = 19.25; t < 21.6; t += 0.05) {
  const j = stretchAt(t);
  for (const side of ['L', 'R']) {
    const upper = nrm(sub(j['knee' + side], j['hip' + side]));
    const lower = nrm(sub(j['foot' + side].p, j['knee' + side]));
    assert(
      dot(upper, lower) > Math.cos((13 * Math.PI) / 180),
      'knees stay mostly straight through the supported lift',
    );
    assert(
      dot(nrm(sub(j['el' + side], j['sh' + side])), nrm(sub(j['h' + side].w, j['el' + side]))) >
        Math.cos((16 * Math.PI) / 180),
      'arms remain nearly extended over the planted palms',
    );
  }
  if (j.pel[1] > 0.25) {
    // A geometric torso/head mass proxy should project inside the palm contact.
    const centerZ = upperBodyCenterZ(j);
    assert(
      centerZ >= j.hL.w[2] - 0.02 && centerZ <= j.hL.w[2] + 0.19,
      'upper-body weight projection stays over the hand support',
    );
  }
}
assert(stretchAt(21.59).pel[1] > 0.88, 'hands stay down until the hips are nearly upright');
for (let t = 21.6; t < 23; t += 0.05) {
  const j = stretchAt(t);
  assert(
    dot(nrm(sub(j.kneeL, j.hipL)), nrm(sub(j.footL.p, j.kneeL))) > Math.cos((20 * Math.PI) / 180),
    'legs stay long while torso rises to standing',
  );
}
assert(stretchAt(23 - 0.0001).pel[1] > 0.9, 'press finishes tall before the kneeling reset');
near(
  len(sub(stretchAt(23 - 0.000001).pel, stretchAt(23 + 0.000001).pel)),
  0,
  'standing press connects continuously to the next reset',
);
let lastWidth = stretchAt(18).footL.p[0];
for (let t = 18.05; t < 23; t += 0.05) {
  const width = stretchAt(t).footL.p[0];
  assert(width <= lastWidth, 'feet draw inward gradually throughout recovery');
  lastWidth = width;
}
for (const t of [5.22, 5.82, 6.52]) {
  const before = at(t - 0.0001).hL.w,
    middle = at(t).hL.w,
    after = at(t + 0.0001).hL.w;
  const incoming = mul(sub(middle, before), 10000),
    outgoing = mul(sub(after, middle), 10000);
  assert(len(sub(outgoing, incoming)) < 0.005, 'settling arms continue through kneeling phases');
}

const pointSegmentDistance = (p, a, b) => {
  const direction = sub(b, a);
  const fraction = Math.max(0, Math.min(1, dot(sub(p, a), direction) / dot(direction, direction)));
  return len(sub(p, add(a, mul(direction, fraction))));
};
for (let t = 1.65; t <= 2.4; t += 1 / 120) {
  const j = at(t);
  for (const hand of [j.hL, j.hR])
    for (const reach of Array.from({ length: 11 }, (_, i) => -0.01 + i * 0.019)) {
      const p = add(hand.w, mul(hand.f, reach));
      for (const side of ['L', 'R']) {
        assert(
          pointSegmentDistance(p, j['hip' + side], j['knee' + side]) > 0.14,
          'hands clear both thighs throughout takeoff and flight',
        );
        assert(
          pointSegmentDistance(p, j['knee' + side], j['foot' + side].p) > 0.12,
          'hands clear both shins throughout takeoff and flight',
        );
      }
    }
}

const previousDocument = globalThis.document;
globalThis.document = { hidden: false };
try {
  const envGroup = new THREE.Group();
  const practice = createDojoStudent({
    THREE,
    envGroup,
    std: (o) => new THREE.MeshStandardMaterial(o),
  });
  const root = envGroup.getObjectByName('dojo-student');
  const model = envGroup.getObjectByName('dojo-woman-black-belt');
  const point = new THREE.Vector3();
  for (let frame = 0; frame < Math.round(DOJO_PRACTICE_DURATION * 120); frame++) {
    practice.update(1 / 120);
    envGroup.updateMatrixWorld(true);
    model.traverse((mesh) => {
      assert(mesh.matrixWorld.elements.every(Number.isFinite), 'finite animation transforms');
      if (!mesh.isMesh) return;
      const positions = mesh.geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
        root.worldToLocal(point);
        assert(
          point.y >= 0.027 - 1e-5,
          `body and feet stay above mat: t=${(frame + 1) / 120}, part=${model.children.indexOf(mesh)}, y=${point.y}`,
        );
        assert(
          Math.abs(point.x) < 1.05 && Math.abs(point.z) < 1.35,
          'practice stays within the mat',
        );
      }
    });
  }
  const snapshot = () => model.children.map((mesh) => mesh.matrix.toArray());
  const before = snapshot();
  document.hidden = true;
  practice.update(1);
  assert.deepEqual(snapshot(), before, 'hidden tabs pause practice');
  document.hidden = false;
  const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 30);
  camera.position.set(0, 2, 4);
  camera.lookAt(0, 2, 20);
  practice.prepare(camera);
  practice.update(1);
  assert.deepEqual(snapshot(), before, 'offscreen practice pauses');
  assert(root.position.x > 5 && root.position.z > 5, 'mat practice occupies the opposite corner');
  camera.position.set(root.position.x - 4.9, 2, root.position.z);
  camera.lookAt(root.position.x, 1, root.position.z);
  practice.prepare(camera);
  practice.update(2.1);
  assert.equal(model.userData.practicePhase, 'airborne');
  practice.prepare(camera, true);
  assert.equal(
    model.userData.practicePhase,
    'seiza',
    'enabling reduced motion returns to seated rest',
  );
} finally {
  if (previousDocument === undefined) delete globalThis.document;
  else globalThis.document = previousDocument;
}
console.log(
  'Dojo student passed: seated palm clearance, three side kick/arm strike repetitions, grounded split stretch and five-second holds, joint lengths, kick leg/gaze limits, mat clearance, planted support and hidden/offscreen pauses.',
);
