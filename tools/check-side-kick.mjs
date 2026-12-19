import assert from 'node:assert/strict';
import { KATA_CATALOG } from '../public/js/data/kata-catalog.js';
import { getSeq } from '../public/js/core/techniques.js';
import { fitSupportFoot } from '../public/js/scene/mpfb-feet.js';
import { evalSeq, seqDuration } from '../public/js/core/animation.js';
import { solve } from '../public/js/core/kinematics.js';
import { mirror } from '../public/js/core/poses.js';
import { hipAngles, hipDirection, hipNeutralHinge } from '../public/js/core/hip-motion.js';
import { constrainJoints, jointViolations, measureJoints } from '../public/js/core/joint-limits.js';
import { fitConstrainedMpfbArms } from '../public/js/scene/mpfb-arm-fit.js';
import { rotate, len, sub, nrm, dot } from '../public/js/core/math.js';

// Known cardinal and combined rotations must round-trip in joint coordinates.
// A 90° flexed hip with 30° abduction is not 90° of pure abduction.
for (const sign of [-1, 1])
  for (const [flexion, abduction, rotation] of [
    [0, 0, 0],
    [90, 0, 0],
    [0, 30, 0],
    [90, 30, -40],
    [110, 40, 35],
    [-20, -15, 20],
  ]) {
    const upper = hipDirection(flexion, abduction, sign);
    const hinge = rotate(
      hipNeutralHinge(flexion, abduction, sign),
      upper,
      (sign * rotation * Math.PI) / 180,
    );
    const shin = rotate(upper, hinge, Math.PI / 3);
    const measured = hipAngles(upper, shin, sign);
    for (const [axis, expected] of Object.entries({ flexion, abduction, rotation }))
      assert.ok(
        Math.abs(measured[axis] - expected) < 1e-8,
        `${sign} ${axis} coordinate round-trip`,
      );
  }
const kata = KATA_CATALOG.find((k) => k.id === 'heian-nidan');
const step = kata.model.steps[7];
const frames = kata.model.frames;
let samples = 0;
for (const flipped of [false, true]) {
  const side = flipped ? 'L' : 'R',
    support = flipped ? 'R' : 'L';
  const evaluate = (time) => {
    const pose = evalSeq(frames, time).pose;
    return solve(flipped ? mirror(pose) : pose);
  };
  const raw = evaluate(step.tA);
  assert.deepEqual(jointViolations(raw), [], 'reference endpoint fits ROM before projection');
  for (const rig of [raw, constrainJoints(raw), fitConstrainedMpfbArms(raw)]) {
    const values = measureJoints(rig);
    const kick = nrm(sub(rig['foot' + side].p, rig.pel));
    const horizontalKick = nrm([kick[0], 0, kick[2]]);
    assert.ok(
      dot(horizontalKick, rig['foot' + support].d) < Math.cos((95 * Math.PI) / 180) &&
        dot(horizontalKick, rig['foot' + support].d) > Math.cos((120 * Math.PI) / 180),
      'support toes turn just beyond perpendicular to the kick',
    );
    assert.ok(
      Math.abs(rig['foot' + side].d[1]) < 0.02,
      'kicking toes stay horizontal on both renderers',
    );
    assert.ok(
      dot(nrm(rig.lean), horizontalKick) < -0.9,
      'torso counterbalances away from the kick',
    );
    const leanAngle =
      (Math.atan2(Math.hypot(rig.lean[0], rig.lean[2]), rig.S[1] - rig.pel[1]) * 180) / Math.PI;
    assert.ok(
      leanAngle > 20 && leanAngle < 35,
      'moderate counterlean matches the lower-kick reference',
    );
    const gaze = [Math.sin((rig.head * Math.PI) / 180), 0, Math.cos((rig.head * Math.PI) / 180)];
    assert.ok(
      dot(gaze, horizontalKick) > Math.cos((25 * Math.PI) / 180) &&
        dot(gaze, horizontalKick) < Math.cos((8 * Math.PI) / 180),
      'face keeps a small sideways angle toward the kick',
    );
    assert.ok(
      rig['h' + side].w[1] > rig.S[1] + 0.13,
      'uraken reaches upper level instead of dropping below the shoulder',
    );
    assert.ok(
      rig['foot' + side].p[1] > rig.pel[1] + 0.15,
      'middle-level snap kick rises above the belt',
    );
    assert.ok(
      rig['hip' + side][1] > rig['hip' + support][1] + 0.1,
      'pelvic tilt lifts the kicking hip',
    );

    const knee = values.find((v) => v.joint === 'knee' && v.axis === 'flexion' && v.side === side);
    const standing = values.find(
      (v) => v.joint === 'knee' && v.axis === 'flexion' && v.side === support,
    );
    assert.ok(
      knee.value < 35,
      'strike extends the kicking knee instead of folding it to 90 degrees',
    );
    assert.ok(standing.value < 30, 'supporting leg stands tall');
    const supportHip = sub(rig['hip' + support], rig['foot' + support].p),
      supportKnee = sub(rig['knee' + support], rig['foot' + support].p),
      facing = [Math.sin((rig.T * Math.PI) / 180), 0, Math.cos((rig.T * Math.PI) / 180)];
    assert.ok(
      dot(supportHip, horizontalKick) > -0.01 && dot(supportHip, horizontalKick) < 0.08,
      'support hip stays above the ankle or slightly toward the kick',
    );
    assert.ok(
      dot(supportKnee, horizontalKick) > -0.04,
      'support knee does not slope far behind the ankle',
    );
    assert.ok(
      dot(rig.lean, facing) > 0.015 && dot(rig.lean, facing) < 0.1,
      'torso has a small forward component in its own facing direction',
    );
    assert.ok(rig['foot' + side].p[1] > rig.pel[1], 'kick retains its authored height');
    assert.ok(
      len(sub(rig['foot' + side].p, raw['foot' + side].p)) < 1e-6,
      'limits preserve strike reach',
    );
    for (const v of values.filter((v) => ['hip', 'knee', 'ankle'].includes(v.joint)))
      assert.ok(
        v.value >= v.range[0] - 0.01 && v.value <= v.range[1] + 0.01,
        `${v.side} ${v.joint}.${v.axis}`,
      );
  }
  let previous;
  for (let time = step.tB; time < kata.model.steps[8].tA; time += 0.004) {
    const source = evaluate(time),
      rig = fitConstrainedMpfbArms(source);
    assert.deepEqual(jointViolations(rig), []);
    assert.ok(
      len(sub(rig['foot' + support].p, source['foot' + support].p)) < 1e-5,
      'support ankle remains planted through the kick',
    );
    if (previous)
      for (const s of ['L', 'R']) {
        const direction = (j) => nrm(sub(j['knee' + s], j['hip' + s]));
        assert.ok(
          dot(direction(rig), direction(previous)) > Math.cos(12 * 0.004),
          'continuous final knee path',
        );
      }
    previous = rig;
    samples++;
  }
  // Both sides of the boundaries must use the same bend plane and foot frame.
  for (let index = step.first; index <= kata.model.steps[8].last; index++) {
    for (const boundary of [frames[index].t0, frames[index].ta]) {
      const a = evaluate(boundary - 1e-7),
        b = evaluate(boundary + 1e-7);
      for (const s of ['L', 'R']) {
        assert.ok(
          len(sub(a['knee' + s], b['knee' + s])) < 1e-4,
          'no knee snap at transition/hold boundary',
        );
        assert.ok(dot(a['foot' + s].u, b['foot' + s].u) > 0.99999, 'no foot flip at boundary');
      }
    }
  }
}
console.log(
  `Side-kick checks passed: joint coordinates, extended Nidan 7, both sides, planted support ankle, fixed strike target and ${samples} transition samples.`,
);

// A valid final pose can hide an abrupt knee swivel on the way to it.
// Mirror the keys before evaluating, as the technique player does.
for (const level of ['chudan', 'jodan']) {
  for (const flipped of [false, true]) {
    const sequence = getSeq('kekomi', 'geri', level).map((frame) =>
      flipped ? { ...frame, p: mirror(frame.p) } : frame,
    );
    const side = flipped ? 'L' : 'R',
      support = flipped ? 'R' : 'L',
      sign = flipped ? -1 : 1;
    const planted = sequence[0].p[support].p;
    const impact = sequence.findIndex((frame) => frame.kime);
    const fps = 240;
    let last;
    for (let i = 0; i < seqDuration(sequence) * fps; i++) {
      const { pose, idx, kime } = evalSeq(sequence, i / fps);
      const raw = solve(pose);
      const label = 'kekomi ' + level + ' ' + side + ' frame ' + i;
      assert.deepEqual(
        jointViolations(raw).filter(({ joint }) => ['hip', 'knee', 'ankle'].includes(joint)),
        [],
        label + ' leg path needs limit correction',
      );
      const j = constrainJoints(raw);
      const base = fitSupportFoot(j, support);
      const pivot = sign * Math.atan2(base.d[0], base.d[2]);
      const ankle = j['foot' + side].p;
      const knee = j['knee' + support];
      assert.ok(len(sub(base.p, planted)) < 1e-6 && base.u[1] > 0.999, label + ' support drift');
      if (kime) {
        assert.ok(pivot > Math.PI / 3, label + ' unfinished pivot');
        assert.ok(ankle[1] > (level === 'jodan' ? 1.2 : 1), label + ' target height');
      }
      const velocity = last && sub(ankle, last.ankle).map((x) => x * fps);
      if (last) {
        const direction = idx <= impact ? 1 : -1;
        assert.ok(direction * (pivot - last.pivot) > -1e-6, label + ' pivot reversed');
        assert.ok(len(sub(knee, last.knee)) * fps < 1.2, label + ' support knee jerk');
        if (idx === impact || idx === impact + 1) {
          assert.ok(direction * velocity[1] >= -1e-5, label + ' heel dips');
          assert.ok(direction * sign * velocity[0] <= 1e-5, label + ' heel doubles back');
        }
        if (last.velocity)
          assert.ok(
            len(sub(velocity, last.velocity)) < 0.35,
            label + ' abrupt ankle velocity change',
          );
      }
      last = { ankle, knee, pivot, velocity };
    }
  }
}
console.log('Kekomi pivot, thrust and recoil passed on both sides at both heights.');
