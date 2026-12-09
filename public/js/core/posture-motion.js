import { constrainJoints } from './joint-limits.js';
import { solve } from './kinematics.js';
import { cross, nrm, sub, rotY } from './math.js';

// Resolve the standard posture with the same body-clearance policy used by
// kata, then keep those wrist/elbow/hand frames as the standalone keyframe.
// Animation can retain its own timing while the held posture stays identical.
export function prepareFrontStancePose(pose) {
  if (!pose.frontStance) return pose;
  const j = constrainJoints(solve({ ...pose, kataClearance: true, kihonArms: true }));
  const result = { ...pose };
  for (const side of ['L', 'R']) {
    const hand = j['h' + side],
      upper = nrm(sub(j['el' + side], j['sh' + side]));
    result[side + 'H'] = {
      ...pose[side + 'H'],
      p: rotY(sub(hand.w, j.pel), -j.T),
      e: rotY(nrm(cross(upper, hand.f)), -j.T),
      t: rotY(hand.t, -j.T),
      fixedAxis: true,
    };
  }
  return result;
}
