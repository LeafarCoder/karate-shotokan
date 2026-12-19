import { D2R, add, mul, rotate, rotY, lerp } from './math.js';
import { hipDirection, hipNeutralHinge } from './hip-motion.js';
import { pelvicVector } from './pelvis-frame.js';
import { B } from './poses.js';
import { orientFoot } from './joint-limits.js';

// For a free kick, interpolate in joint space. Blending ankle targets can
// pass through the hip and flip the IK solution as the leg crosses horizontal.
// The support ankle still uses the planted-foot solver.
export function poseKick(pose, side, key) {
  const [flex, abduction, twist, knee, rotation, pitch, roll] = key;
  const sign = side === 'L' ? 1 : -1;
  const yaw = pose.pel[3];
  const world = (v) => pelvicVector(v, yaw, pose.pelvicTilt);
  const thigh = hipDirection(flex, abduction, sign);
  const hinge = rotate(hipNeutralHinge(flex, abduction, sign), thigh, twist * sign * D2R);
  const shin = rotate(thigh, hinge, knee * D2R);
  const foot = orientFoot(shin, hinge, sign, rotation, pitch, roll);
  const offset = add([sign * B.hipW, 0, 0], add(mul(thigh, B.thigh), mul(shin, B.shin)));
  pose[side] = { p: add(pose.pel, world(offset)), d: world(foot.d), u: world(foot.u), kick: key };
  pose[side + 'K'] = rotY(world(hinge), -yaw);
  return pose;
}

export function interpolateKick(pose, from, to, t) {
  for (const side of ['L', 'R']) {
    const a = from[side].kick,
      b = to[side].kick;
    if (!a || !b) continue;
    const key = a.map((v, i) => lerp(v, b[i], t));
    // A quadratic through the authored midpoint works in either direction
    // and avoids a second easing stop halfway through a thrust.
    const arc = to[side].kickArc ?? from[side].kickArc;
    if (arc) for (let i = 0; i < key.length; i++) key[i] += 4 * t * (1 - t) * arc[i];
    // Fold the rear knee early enough to clear the floor as the hips
    // rise from a long front stance. Reverse that path on landing.
    if (Math.min(a[3], b[3]) < 10) key[3] += 18 * Math.sin(Math.PI * t);
    poseKick(pose, side, key);
  }
}
