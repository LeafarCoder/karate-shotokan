import { poseKick } from './kick-motion.js';
import { legKey } from './joint-limits.js';
import { applyKataRhythm } from './kata-rhythm.js';
import { solve } from './kinematics.js';
import { captureKataJoint, kataJointTarget } from './kata-joint-motion.js';
import { kataMotionTimes } from '../data/kata-motion-times.js';
import { sub, cross, nrm, rotY } from './math.js';

export function prepareKataMotion(model, id, { timing = true } = {}) {
  const frames = model.frames.map((frame) => ({
    ...frame,
    p: {
      ...frame.p,
      kataClearance: true,
      LH: { ...frame.p.LH },
      RH: { ...frame.p.RH },
      L: { ...frame.p.L },
      R: { ...frame.p.R },
    },
  }));
  for (const frame of frames) {
    const joints = solve(frame.p);
    for (const side of ['L', 'R']) {
      // Enter/leave an independently authored knee path at the actual solved
      // bend plane, including neighbours whose knees still follow their feet.
      frame.p[side + 'K'] = rotY(
        nrm(
          cross(
            sub(joints['knee' + side], joints['hip' + side]),
            sub(joints['foot' + side].p, joints['knee' + side]),
          ),
        ),
        -joints.yaw,
      );
      const key = captureKataJoint(joints, side);
      frame.p[side + 'H'].kataJoint = key;
      frame.p[side + 'H'].kataJointTarget = kataJointTarget(key);
    }
  }
  // Keep the outside arc and the palm contact on the same side of
  // the knee hinge. Capture the adjacent stances for a continuous landing.
  if (id === 'heian-godan') {
    const { first, last } = model.steps[15];
    const contact = [120, 9, -33, 80, -2, 13, 10];
    const keys = [
      legKey(solve(frames[first - 1].p), 'R'),
      [76, 12, 12, 114, 0, -8, 0],
      [106, 34, 3, 73, 0, 9, 0],
      contact,
      [105, 12, 17, 111, 0, 1, 0],
      legKey(solve(frames[last + 2].p), 'R'),
    ];
    keys.forEach((key, i) => {
      const pose = frames[first - 1 + i].p;
      pose.authoredLegAxes = true;
      poseKick(pose, 'R', key);
    });
  }
  applyKataRhythm(frames, model.steps, id);
  const extensions = new Map();
  for (const [index, duration] of Object.entries(timing ? kataMotionTimes[id] || {} : {})) {
    const frame = frames[index],
      count = model.steps.find(
        (s) => s.k > 0 && Number(index) > model.steps[s.k - 1].last && Number(index) <= s.last,
      );
    if (count)
      extensions.set(
        count.last,
        (extensions.get(count.last) || 0) + Math.max(0, duration - frame.t),
      );
    frame.t = duration;
  }
  // Use idle time before drifting from the source rhythm when a geometric
  // speed bound extends delivery. Never freeze a snap kick at full extension.
  for (const [index, extra] of extensions) frames[index].h = Math.max(0, frames[index].h - extra);
  let time = 0;
  frames.forEach((frame) => {
    frame.t0 = time;
    frame.ta = time + frame.t;
    time = frame.ta + frame.h;
  });
  const steps = model.steps.map((step) => ({
    ...step,
    tB: frames[step.first].t0,
    tA: frames[step.last].ta,
  }));
  return { ...model, frames, steps, total: time };
}
