import { ik2 } from './kinematics.js';
import { B } from './poses.js';
import { add, sub, mul, nrm, len, cross, dot, rotY, lerp3 } from './math.js';
const rotate = (v, axis, a) =>
  add(
    add(mul(v, Math.cos(a)), mul(cross(axis, v), Math.sin(a))),
    mul(axis, dot(axis, v) * (1 - Math.cos(a))),
  );
const signed = (a, b, axis) => Math.atan2(dot(cross(a, b), axis), dot(a, b));
export function captureKataJoint(j, side) {
  const upper = rotY(nrm(sub(j['el' + side], j['sh' + side])), -j.T),
    fore = rotY(j['h' + side].f, -j.T),
    thumb = rotY(j['h' + side].t, -j.T);
  const hinge = nrm(cross(upper, fore));
  return {
    upper,
    hinge,
    flex: Math.max(0.22, Math.min(2.85, Math.acos(Math.max(-1, Math.min(1, dot(upper, fore)))))),
    roll: Math.max(-1.7, Math.min(1.7, signed(cross(hinge, fore), thumb, fore))),
  };
}
function wristOffset({ upper, fore }) {
  return add(mul(upper, B.upper), mul(fore, B.fore));
}
export function interpolateKataJoints(pose, from, to, progress, turns, leadingArm, armArc) {
  for (const side of ['L', 'R']) {
    const start = from[side + 'H'],
      end = to[side + 'H'];
    const a = start.kataJoint,
      b = end.kataJoint;
    if (!a || !b) continue;
    // A hand coming up from a closed chamber needs a head start to pass
    // in front of the fist. An already-open hand can move with the elbow.
    const lead = start.open ? 1.5 : 4.5;
    // Let the right forearm pass first when uncrossing the hands.
    const stagger = (armArc?.stagger ?? 0) * Math.sin(Math.PI * progress);
    const t =
      side === leadingArm
        ? 1 - (1 - progress) ** lead
        : progress + (side === 'L' ? -stagger : stagger);
    const rollT = turns?.[side] ?? t;
    if (to.closeChamber && (start.hikite || end.hikite)) {
      // Interpolating shoulder rotations alone swings the wrist out in a wide arc.
      const wrist = lerp3(wristOffset(start.kataJointTarget), wristOffset(end.kataJointTarget), t);
      const pole = lerp3(a.upper, b.upper, t);
      pole[0] *= 1 - 0.4 * Math.sin(Math.PI * t);
      const arm = ik2([0, 0, 0], wrist, B.upper, B.fore, pole);
      const upper = nrm(arm.mid),
        fore = nrm(sub(arm.end, arm.mid));
      const bend = nrm(cross(upper, fore));
      pose[side + 'H'].kataJointTarget = {
        upper,
        fore,
        thumb: rotate(cross(bend, fore), fore, a.roll + (b.roll - a.roll) * rollT),
      };
      continue;
    }
    const tangent = cross(a.upper, b.upper),
      swing = Math.atan2(len(tangent), dot(a.upper, b.upper)),
      axis = len(tangent) > 1e-8 ? nrm(tangent) : a.hinge;
    const upper = rotate(a.upper, axis, swing * t),
      transported = rotate(a.hinge, axis, swing);
    const hinge = rotate(
      rotate(a.hinge, axis, swing * t),
      upper,
      signed(transported, b.hinge, b.upper) * t,
    );
    // A temporary reduction in elbow flexion (radians) clears the waist
    // during the wrist escape. Keep the elbow bent throughout the arc.
    const extension = armArc?.extension?.[side] ?? 0;
    const flex = a.flex + (b.flex - a.flex) * t - extension * Math.sin(Math.PI * t);
    const fore = rotate(upper, hinge, Math.max(0.22, flex));
    const thumb = rotate(cross(hinge, fore), fore, a.roll + (b.roll - a.roll) * rollT);
    // Let the receiving forearm unfold in front of the closing fist, then
    // settle onto the parallel contact pose. Reverse the arc on departure.
    const target = { upper, fore, thumb };
    const arc = leadingArm
      ? (leadingArm === 'L' ? 1 : -1) * (side === leadingArm ? 30 : 20)
      : armArc?.[side];
    if (arc) {
      const yaw = arc * Math.sin(Math.PI * progress);
      if (armArc?.shoulder) target.upper = rotY(upper, yaw);
      target.fore = rotY(fore, yaw);
      target.thumb = rotY(thumb, yaw);
    }
    pose[side + 'H'].kataJointTarget = target;
  }
  return pose;
}

export function kataJointTarget(key) {
  const fore = rotate(key.upper, key.hinge, key.flex);
  return { upper: key.upper, fore, thumb: rotate(cross(key.hinge, fore), fore, key.roll) };
}
