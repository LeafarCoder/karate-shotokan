import { writeFileSync } from 'node:fs';
import { KATA_DEFINITIONS } from '../public/js/data/kata-catalog.js';
import { evalSeq } from '../public/js/core/animation.js';
import { solve } from '../public/js/core/kinematics.js';
import { rotY, sub, nrm, dot } from '../public/js/core/math.js';
import { prepareKataMotion } from '../public/js/core/kata-motion.js';
const C = KATA_DEFINITIONS.map((k) => ({
  ...k,
  model: prepareKataMotion(k.model, k.id, { timing: false }),
}));

const result = {};
const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
for (const kata of C) {
  const overrides = {};
  for (let index = 5; index < kata.model.frames.length; index++) {
    const frame = kata.model.frames[index];
    if (!frame.t) continue;
    let previous,
      previousPose,
      ratio = 1;
    const steps = 160,
      dt = frame.t / steps;
    for (let n = 0; n <= steps; n++) {
      const pose = evalSeq(kata.model.frames, frame.t0 + (frame.t * n) / steps).pose;
      const j = solve(pose);
      if (previous) {
        for (const side of ['L', 'R']) {
          const shoulder = j['sh' + side],
            oldShoulder = previous['sh' + side];
          const upper = rotY(nrm(sub(j['el' + side], shoulder)), -j.T),
            oldUpper = rotY(nrm(sub(previous['el' + side], oldShoulder)), -previous.T);
          const hand = rotY(sub(j['h' + side].w, shoulder), -j.T),
            oldHand = rotY(sub(previous['h' + side].w, oldShoulder), -previous.T);
          ratio = Math.max(
            ratio,
            Math.hypot(...sub(hand, oldHand)) / dt / 7,
            angle(upper, oldUpper) / dt / 12,
            angle(rotY(j['h' + side].t, -j.T), rotY(previous['h' + side].t, -previous.T)) / dt / 18,
            angle(j['foot' + side].u, previous['foot' + side].u) / dt / 12,
            angle(
              rotY(nrm(sub(j['knee' + side], j['hip' + side])), -j.yaw),
              rotY(nrm(sub(previous['knee' + side], previous['hip' + side])), -previous.yaw),
            ) /
              dt /
              12,
          );
        }
        // A whole-body pivot is not spinal rotation. Keep the relative waist
        // turn bound separate from the faster pelvis heading seen in the videos.
        ratio = Math.max(
          ratio,
          (Math.abs(pose.cy - previousPose.cy) * Math.PI) / 180 / dt / 6,
          (Math.abs(j.yaw - previous.yaw) * Math.PI) / 180 / dt / 12,
        );
      }
      previous = j;
      previousPose = pose;
    }
    if (ratio > 1.01) overrides[index] = Math.ceil(frame.t * ratio * 1.15 * 1000) / 1000;
  }
  result[kata.id] = overrides;
  console.log(kata.name, Object.keys(overrides).length, 'slowed transitions');
}
const text =
  '// Generated from the dense motion audit; durations bound joint/foot/torso speeds.\nexport const kataMotionTimes = ' +
  JSON.stringify(result, null, 2) +
  ';\n';
writeFileSync(new URL('../public/js/data/kata-motion-times.js', import.meta.url), text);
