import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getSeq } from '../public/js/core/techniques.js';
import { mirror } from '../public/js/core/poses.js';
import { applyOpeningBow, openingBowAngle } from '../public/js/core/kata-opening.js';
import { solve } from '../public/js/core/kinematics.js';
import { constrainJoints } from '../public/js/core/joint-limits.js';
import { TECHS } from '../public/js/data/techniques.js';
import { KATA_CATALOG } from '../public/js/data/kata-catalog.js';
import { createMpfbCharacter } from '../public/js/scene/character-mpfb.js';
import { loadTestModel } from './load-test-model.mjs';

// check-thumb-motion exercises the skin through the entire range of closure.
// Check that every open key uses that same form, even when the wrist turns
// to receive an elbow or the two hands have different roles.
const keys = [];
function include(label, pose, bow = 0) {
  const sides = ['L', 'R'].filter((s) => pose[s + 'H'].open);
  if (!sides.length) return;
  const joints = constrainJoints(applyOpeningBow(solve(pose), bow));
  for (const s of sides) assert.ok(joints['h' + s].open, label + ' lost open hand ' + s);
  keys.push({ label, joints, sides });
}
for (const { id, cat, levels } of TECHS) {
  for (const level of levels.length ? levels : ['chudan']) {
    for (const [i, { p }] of getSeq(id, cat, level).entries()) {
      include(`${id} ${level} ${i}`, p);
      include(`${id} ${level} ${i} mirrored`, mirror(p));
    }
  }
}
for (const { id, model } of KATA_CATALOG)
  for (const [i, { p, ta }] of model.frames.entries())
    include(`${id} ${i}`, p, openingBowAngle(model.opening, ta));

function handProfile(bones, side) {
  const suffix = '_' + side.toLowerCase();
  const inverse = bones
    .get('hand' + suffix)
    .matrixWorld.clone()
    .invert();
  return ['thumb_01', 'thumb_02', 'thumb_03', 'index_01'].flatMap((part) =>
    inverse
      .clone()
      .multiply(bones.get(part + suffix).matrixWorld)
      .toArray(),
  );
}

let count = 0;
const reference = constrainJoints(solve(getSeq('shuto_uke', 'uke', 'chudan')[0].p));
assert.ok(reference.hL.open && reference.hR.open);
for (const name of ['sensei', 'karate-prototype', 'mpfb-human', 'kento']) {
  const [gltf, metadata] = await loadTestModel(name);
  const model = createMpfbCharacter({
    THREE,
    scene: new THREE.Scene(),
    root: gltf.scene,
    metadata,
  });
  // Check authored angles in the actual bone transforms, separately
  // from the neutral hand and the solved shoulder, elbow and forearm.
  const strike = getSeq('nukite', 'x', 'chudan').find((f) => f.kime).p;
  for (const [side, key] of [
    ['R', strike],
    ['L', mirror(strike)],
  ]) {
    const j = constrainJoints(solve(key));
    assert.equal(j['h' + side].gesture, 'nukite');
    const bone = (part) => model.bones.get(part + '_' + side.toLowerCase());
    const pos = (part) => bone(part).getWorldPosition(new THREE.Vector3());
    const angle = (a, b, c) =>
      THREE.MathUtils.radToDeg(
        pos(b)
          .sub(pos(a))
          .angleTo(pos(c).sub(pos(b))),
      );
    model.draw(j, 1);
    assert.ok(
      Math.abs(angle('middle_01', 'middle_02', 'middle_03') - 7) < 0.01,
      'nukite middle finger',
    );
    const wrist = pos('hand'),
      elbow = pos('lowerarm'),
      q = bone('hand').getWorldQuaternion(new THREE.Quaternion());
    const lengths = ['index', 'middle', 'ring', 'pinky'].map((d) =>
      pos(d + '_01').distanceTo(pos(d + '_02')),
    );
    const draw = (gesture) => model.draw({ ...j, ['h' + side]: { ...j['h' + side], gesture } }, 1);
    draw({ open: true, wrist: { flexion: 32 }, ring: { pip: 52 }, index: { pip: 210 } });
    assert.ok(
      pos('hand').distanceTo(wrist) < 1e-6 && pos('lowerarm').distanceTo(elbow) < 1e-6,
      'wrist flexion keeps arm anchors',
    );
    assert.ok(
      Math.abs(
        THREE.MathUtils.radToDeg(
          q.angleTo(bone('hand').getWorldQuaternion(new THREE.Quaternion())),
        ) - 32,
      ) < 0.01,
      'independent wrist flexion',
    );
    assert.ok(
      Math.abs(angle('ring_01', 'ring_02', 'ring_03') - 52) < 0.01,
      'independent ring curl',
    );
    assert.ok(
      Math.abs(angle('index_01', 'index_02', 'index_03') - 110) < 0.01,
      'finger flexion limit',
    );
    for (const [i, d] of ['index', 'middle', 'ring', 'pinky'].entries())
      assert.ok(
        Math.abs(pos(d + '_01').distanceTo(pos(d + '_02')) - lengths[i]) < 1e-6,
        'fixed phalanx length',
      );
    // Changing the tip angle cannot change the two upstream bones.
    // Turning the thumb base must carry both hinge frames with it.
    const localThumb = () =>
      ['thumb_01', 'thumb_02', 'thumb_03'].map((part) => bone(part).quaternion.clone().normalize());
    draw({ open: true });
    const [base, proximal, distal] = localThumb();
    draw({ open: true, thumb: { ip: -25 } });
    const bent = localThumb();
    assert.ok(bent[0].angleTo(base) < 1e-5 && bent[1].angleTo(proximal) < 1e-5);
    assert.ok(Math.abs(THREE.MathUtils.radToDeg(bent[2].angleTo(distal)) - 25) < 0.001);
    draw({ open: true, thumb: { roll: 20 } });
    const rolled = localThumb();
    assert.ok(Math.abs(THREE.MathUtils.radToDeg(rolled[0].angleTo(base)) - 20) < 0.001);
    assert.ok(rolled[1].angleTo(proximal) < 1e-5 && rolled[2].angleTo(distal) < 1e-5);
    draw({ open: true, index: { mcp: 90, spread: 20 } });
    const folded = pos('index_02').sub(pos('index_01')).normalize();
    assert.ok(Math.abs(folded.dot(new THREE.Vector3(...j['h' + side].t))) < 1e-5);
    draw({ open: true, wrist: { deviation: -50 } });
    assert.ok(
      Math.abs(
        THREE.MathUtils.radToDeg(
          q.angleTo(bone('hand').getWorldQuaternion(new THREE.Quaternion())),
        ) - 20,
      ) < 0.01,
      'wrist deviation limit',
    );
  }
  model.draw(reference, 1);
  const expected = { L: handProfile(model.bones, 'L'), R: handProfile(model.bones, 'R') };
  for (const { label, joints, sides } of keys) {
    model.draw(joints, 1);
    for (const side of sides) {
      const actual = handProfile(model.bones, side);
      assert.ok(
        actual.every((v, i) => Math.abs(v - expected[side][i]) < 1e-6),
        `${name} ${label} ${side} thumb changed relative to the palm`,
      );
      count++;
    }
  }
}
console.log(
  `Open hand checks passed for ${count} hands across ${keys.length} keys and four models.`,
);
