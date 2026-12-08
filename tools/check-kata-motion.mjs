import assert from 'node:assert/strict';
import { KATA_CATALOG } from '../public/js/data/kata-catalog.js';
import { evalSeq } from '../public/js/core/animation.js';
import { solve } from '../public/js/core/kinematics.js';
import { sub, add, mul, len, nrm, dot, rotY } from '../public/js/core/math.js';
import { kataArmIntrusion } from '../public/js/core/kata-arm-clearance.js';
const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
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
let samples = 0,
  worstIntrusion = 0,
  worstPalm = 0,
  worstElbow = 0;
for (const kata of KATA_CATALOG) {
  const frames = kata.model.frames;
  for (let index = 0; index < frames.length; index++) {
    const frame = frames[index],
      divisions = frame.t ? 96 : 1;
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
          const p = rotY(sub(add(mul(elbow, 1 - i / 24), mul(tip, i / 24)), j.pel), -j.T);
          assert.ok(
            Math.hypot(p[0], p[1] - 0.725, p[2]) > 0.145,
            `${kata.id} hand/forearm enters head`,
          );
          if (p[1] > -0.03 && p[1] < 0.5) {
            const chest = Math.max(0, Math.min(1, (p[1] - 0.18) / 0.16));
            assert.ok(
              Math.hypot(p[0] / (0.195 + 0.035 * chest), p[2] / (0.15 + 0.01 * chest)) > 0.98,
              `${kata.id} forearm enters rendered torso`,
            );
          }
        }
        assert.ok(Math.abs(len(sub(elbow, shoulder)) - 0.3) < 1e-8);
        assert.ok(Math.abs(len(sub(hand.w, elbow)) - 0.28) < 1e-8);
        const foot = j['foot' + side];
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
  `Kata motion passed: ${samples} poses; sleeve/head/torso clearance, fixed arms, rigid feet and bounded neck/joint motion. Max envelope overlap ${worstIntrusion.toFixed(4)}, elbow ${worstElbow.toFixed(1)} rad/s, palm ${worstPalm.toFixed(1)} rad/s.`,
);
