import { add, sub, mul, nrm, len, cross, dot, rotY } from './math.js';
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
export function interpolateKataJoints(pose, from, to, t) {
  for (const side of ['L', 'R']) {
    const a = from[side + 'H'].kataJoint,
      b = to[side + 'H'].kataJoint;
    if (!a || !b) continue;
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
    const thumb = rotate(cross(hinge, fore), fore, a.roll + (b.roll - a.roll) * t);
    pose[side + 'H'].kataJointTarget = { upper, fore, thumb };
  }
  return pose;
}

export function kataJointTarget(key) {
  const fore = rotate(key.upper, key.hinge, key.flex);
  return { upper: key.upper, fore, thumb: rotate(cross(key.hinge, fore), fore, key.roll) };
}
