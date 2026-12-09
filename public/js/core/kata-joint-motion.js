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
export function interpolateKataJoints(pose, from, to, t, turns) {
  for (const side of ['L', 'R']) {
    const start = from[side + 'H'],
      end = to[side + 'H'];
    const a = start.kataJoint,
      b = end.kataJoint;
    if (!a || !b) continue;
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
    const fore = rotate(upper, hinge, a.flex + (b.flex - a.flex) * t);
    const thumb = rotate(cross(hinge, fore), fore, a.roll + (b.roll - a.roll) * rollT);
    pose[side + 'H'].kataJointTarget = { upper, fore, thumb };
  }
  return pose;
}

export function kataJointTarget(key) {
  const fore = rotate(key.upper, key.hinge, key.flex);
  return { upper: key.upper, fore, thumb: rotate(cross(key.hinge, fore), fore, key.roll) };
}
