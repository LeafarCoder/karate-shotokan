import assert from 'node:assert/strict';
import { KATA_CATALOG } from '../public/js/data/kata-catalog.js';
import { evalSeq } from '../public/js/core/animation.js';
import { solve } from '../public/js/core/kinematics.js';
import { sub, add, mul, len, nrm, dot, cross, rotY } from '../public/js/core/math.js';
import { kataArmIntrusion } from '../public/js/core/kata-arm-clearance.js';
import { fitMpfbArms } from '../public/js/scene/mpfb-arm-fit.js';
const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
function kneeFlexion(joints, side) {
  const hip = joints['hip' + side],
    knee = joints['knee' + side],
    foot = joints['foot' + side],
    thigh = nrm(sub(knee, hip)),
    shin = nrm(sub(foot.p, knee));
  // Signed flexion against the toe/sole lateral axis, rather than the
  // unsigned angle between bones (which also accepts a backward knee).
  const sign = Math.sign(dot(cross(thigh, shin), nrm(cross(foot.u, foot.d)))) || 1;
  // Foot axial rotation changes the projection of the bend, not its magnitude.
  return sign * Math.acos(Math.max(-1, Math.min(1, dot(thigh, shin))));
}
{
  const { model } = KATA_CATALOG.find((kata) => kata.id === 'heian-yondan');
  const j = solve(evalSeq(model.frames, model.steps[12].tA).pose);
  assert.ok(kneeFlexion(j, 'R') > 0.9, 'Yondan 12 high kick must flex forward');
  assert.ok(j.kneeR[1] > j.hipR[1], 'Yondan 12 lifts the knee above the hip');
}
// Follow the returning wrist in the torso frame, including mirrored and turning steps.
{
  const { model } = KATA_CATALOG.find((kata) => kata.id === 'heian-shodan');
  for (const [step, side] of [
    [2, 'L'],
    [5, 'R'],
    [11, 'L'],
    [13, 'R'],
    [15, 'L'],
    [16, 'R'],
    [17, 'L'],
  ]) {
    const frame = model.frames[model.steps[step].last];
    for (let n = 0; n <= 48; n++) {
      const pose = solve(evalSeq(model.frames, frame.t0 + (frame.t * n) / 48).pose);
      for (const rig of [pose, fitMpfbArms(pose)]) {
        const wrist = rotY(sub(rig['h' + side].w, rig.pel), -rig.T);
        const elbow = rotY(sub(rig['el' + side], rig.pel), -rig.T);
        assert.ok(Math.abs(wrist[0]) < 0.25, 'Shodan ' + step + ': wrist swings wide');
        assert.ok(Math.abs(elbow[0]) < 0.38, 'Shodan ' + step + ': elbow swings wide');
        if (n === 48) {
          assert.ok(
            Math.abs(elbow[0]) < 0.33 && elbow[2] < -0.12,
            'Shodan ' + step + ': elbow flares at the hip',
          );
          assert.ok(Math.abs(wrist[2]) < 0.05, 'Shodan ' + step + ': wrist finishes ahead of hip');
        }
      }
    }
  }
}
// The same finish in two kata must survive turns and character-specific fitting.
for (const [step, otherKata, otherStep] of [
  [2, 'heian-sandan', 10],
  [18, 'heian-nidan', 8],
]) {
  const atFinish = (id, count) => {
    const { model } = KATA_CATALOG.find((k) => k.id === id);
    return solve(evalSeq(model.frames, model.steps[count].tA + 0.001).pose);
  };
  const shodan = atFinish('heian-shodan', step),
    other = atFinish(otherKata, otherStep);
  for (const [a, b] of [
    [shodan, other],
    [fitMpfbArms(shodan), fitMpfbArms(other)],
  ]) {
    const local = (rig, point) => rotY(sub(point, rig.pel), -rig.T);
    for (const side of ['L', 'R']) {
      assert.ok(len(sub(local(a, a['el' + side]), local(b, b['el' + side]))) < 1e-6);
      assert.ok(len(sub(local(a, a['h' + side].w), local(b, b['h' + side].w))) < 1e-6);
    }
  }
}
// Nidan 23 turns 270° left. The toes must follow that winding, rather than
// take the equivalent clockwise shortcut and twist against the knees.
{
  const { model } = KATA_CATALOG.find((kata) => kata.id === 'heian-nidan');
  const step = model.steps[23];
  for (const side of ['L', 'R']) {
    let previous,
      rotation = 0;
    for (let n = 0; n <= 120; n++) {
      const pose = evalSeq(model.frames, step.tB + ((step.tA - step.tB) * n) / 120).pose;
      const heading = Math.atan2(pose[side].d[0], pose[side].d[2]);
      if (previous !== undefined) {
        const change = Math.atan2(Math.sin(heading - previous), Math.cos(heading - previous));
        assert.ok(change >= -1e-8, `${side} foot reverses during Nidan 23`);
        rotation += change;
      }
      previous = heading;
    }
    assert.ok(
      Math.abs((rotation * 180) / Math.PI - 240) < 0.01,
      `${side} foot follows the 270° turn with its 30° stance adjustment`,
    );
  }
}
// Sandan 19 pivots around the right ankle; its old straight-line blend crossed
// the legs and an arm-path discontinuity inflated the count to sixteen seconds.
{
  const { model } = KATA_CATALOG.find((kata) => kata.id === 'heian-sandan');
  const step = model.steps[19];
  const anchor = model.frames[step.first - 1].p.R.p;
  assert.ok(step.tA - step.tB < 2, 'Sandan 19 must retain the quick source rhythm');
  for (let n = 0; n <= 240; n++) {
    const pose = evalSeq(model.frames, step.tB + ((step.tA - step.tB) * n) / 240).pose;
    const joints = solve(pose);
    assert.ok(len(sub(pose.R.p, anchor)) < 1e-8, 'Sandan 19 keeps the support ankle planted');
    const left = rotY(sub(joints.kneeL, joints.pel), -joints.yaw);
    const right = rotY(sub(joints.kneeR, joints.pel), -joints.yaw);
    assert.ok(left[0] - right[0] > 0.2, 'Sandan 19 knees must not cross during the pivot');
    assert.ok(
      len(sub(joints.footL.p, joints.footR.p)) > 0.65,
      'stepping foot stays clear of support leg',
    );
  }
}
let samples = 0,
  worstIntrusion = 0,
  worstPalm = 0,
  worstElbow = 0;
for (const kata of KATA_CATALOG) {
  const frames = kata.model.frames;
  for (let index = 0; index < frames.length; index++) {
    const frame = frames[index],
      divisions = frame.t ? 96 : 1;
    if (index && frame.t) {
      const start = solve(frames[index - 1].p),
        after = solve(evalSeq(frames, frame.t0 + 1e-7).pose);
      for (const side of ['L', 'R']) {
        assert.ok(
          len(sub(after['foot' + side].p, start['foot' + side].p)) < 0.001,
          `${kata.id} frame ${index}: foot teleports at step start`,
        );
        assert.ok(
          len(sub(after['knee' + side], start['knee' + side])) < 0.001,
          `${kata.id} frame ${index}: knee teleports at step start`,
        );
      }
    }
    let previous;
    for (let n = 0; n <= divisions; n++) {
      const time = frame.t0 + (frame.t * n) / divisions;
      if (time >= kata.model.total) continue;
      const j = solve(evalSeq(frames, time).pose);
      assert.ok(Math.abs(j.head - j.T) <= 80.0001, 'neck rotation: ' + kata.id);
      for (const side of ['L', 'R']) {
        const hand = j['h' + side],
          elbow = j['el' + side],
          shoulder = j['sh' + side];
        const hit = kataArmIntrusion(j, side);
        worstIntrusion = Math.max(worstIntrusion, hit);
        assert.ok(
          hit < 0.005,
          `${kata.id} frame ${index} ${n} ${side}: sleeve/hand envelope penetration ${hit}`,
        );
        // Independent renderer-sized head and torso checks, including fingertips.
        const tip = add(hand.w, mul(hand.f, hand.open ? 0.19 : 0.1));
        for (let i = 0; i <= 24; i++) {
          const point = rotY(sub(add(mul(elbow, 1 - i / 24), mul(tip, i / 24)), j.pel), -j.T);
          // Match the chest/head frame to the renderer's authored torso lean.
          const fraction = Math.max(0, Math.min(1, point[1] / 0.52));
          const p = sub(point, mul(rotY(j.lean, -j.T), fraction));
          assert.ok(
            Math.hypot(p[0], p[1] - 0.725, p[2]) > 0.145,
            `${kata.id} hand/forearm enters head`,
          );
          if (p[1] > -0.03 && p[1] < 0.5) {
            const chest = Math.max(0, Math.min(1, (p[1] - 0.18) / 0.16));
            assert.ok(
              Math.hypot(p[0] / (0.195 + 0.035 * chest), p[2] / (0.15 + 0.01 * chest)) > 0.98,
              `${kata.id} frame ${index} sample ${n} ${side} forearm enters rendered torso: ${p}`,
            );
          }
        }
        assert.ok(Math.abs(len(sub(elbow, shoulder)) - 0.3) < 1e-8);
        assert.ok(Math.abs(len(sub(hand.w, elbow)) - 0.28) < 1e-8);
        const foot = j['foot' + side];
        const flexion = kneeFlexion(j, side);
        assert.ok(flexion >= -1e-8, `${kata.id} frame ${index} ${n} ${side}: backward knee`);
        assert.ok(flexion < (155 * Math.PI) / 180, `${kata.id} frame ${index}: knee overflexion`);
        assert.ok(Math.abs(len(sub(j['knee' + side], j['hip' + side])) - 0.46) < 1e-8);
        assert.ok(Math.abs(len(sub(foot.p, j['knee' + side])) - 0.45) < 1e-8);
        assert.ok(Math.abs(len(foot.d) - 1) < 1e-8 && Math.abs(len(foot.u) - 1) < 1e-8);
        assert.ok(Math.abs(dot(foot.d, foot.u)) < 1e-8, 'foot basis must not collapse');
        if (previous && frame.t && index > 4) {
          const dt = frame.t / divisions;
          const turn =
            angle(
              rotY(nrm(sub(elbow, shoulder)), -j.T),
              rotY(nrm(sub(previous['el' + side], previous['sh' + side])), -previous.T),
            ) / dt;
          const palm = angle(rotY(hand.t, -j.T), rotY(previous['h' + side].t, -previous.T)) / dt;
          worstElbow = Math.max(worstElbow, turn);
          worstPalm = Math.max(worstPalm, palm);
          const kneeTurn =
            angle(
              rotY(nrm(sub(j['knee' + side], j['hip' + side])), -j.yaw),
              rotY(nrm(sub(previous['knee' + side], previous['hip' + side])), -previous.yaw),
            ) / dt;
          assert.ok(kneeTurn < 16, `${kata.id} frame ${index}: knee snap ${kneeTurn}`);
          assert.ok(turn < 16, `${kata.id} frame ${index}: elbow snap ${turn}`);
          assert.ok(palm < 25, `${kata.id} frame ${index}: palm flip ${palm}`);
        }
      }
      previous = j;
      samples++;
    }
  }
}
console.log(
  `Kata motion passed: ${samples} poses; forward knee flexion, fixed limb lengths, sleeve/head/torso clearance, rigid feet and bounded neck/joint motion. Max envelope overlap ${worstIntrusion.toFixed(4)}, elbow ${worstElbow.toFixed(1)} rad/s, palm ${worstPalm.toFixed(1)} rad/s.`,
);
