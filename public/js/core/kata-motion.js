import { solve } from './kinematics.js';
import { captureKataJoint, kataJointTarget } from './kata-joint-motion.js';
import { kataMotionTimes } from '../data/kata-motion-times.js';

export function prepareKataMotion(model, id, { timing = true } = {}) {
  const frames = model.frames.map((frame) => ({
    ...frame,
    p: { ...frame.p, kataClearance: true, LH: { ...frame.p.LH }, RH: { ...frame.p.RH } },
  }));
  for (const frame of frames) {
    const joints = solve(frame.p);
    for (const side of ['L', 'R']) {
      const key = captureKataJoint(joints, side);
      frame.p[side + 'H'].kataJoint = key;
      frame.p[side + 'H'].kataJointTarget = kataJointTarget(key);
    }
  }
  for (const [index, duration] of Object.entries(timing ? kataMotionTimes[id] || {} : {}))
    frames[index].t = duration;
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
