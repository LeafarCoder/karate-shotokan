import { cross, nrm, rotate, signedAngle } from './math.js';

const R = Math.PI / 180;
// Hip joint coordinates: flexion about the pelvic lateral axis, ab/adduction
// about the resulting floating axis, then axial rotation about the femur.
// Unlike rotation-vector components, these correspond to the cardinal ROM
// limits. Pelvic coordinates here are +X left, +Y up, +Z anterior.
// Convention: https://isbweb.org/standards/hip.pdf
export function hipSwing(upper, sign) {
  return {
    flexion: Math.atan2(upper[2], -upper[1]) / R,
    abduction: Math.asin(Math.max(-1, Math.min(1, sign * upper[0]))) / R,
  };
}
function orient(vector, flexion, abduction, sign) {
  return rotate(rotate(vector, [0, 0, 1], sign * abduction * R), [1, 0, 0], -flexion * R);
}
export const hipDirection = (flexion, abduction, sign) =>
  orient([0, -1, 0], flexion, abduction, sign);
export const hipNeutralHinge = (flexion, abduction, sign) =>
  orient([1, 0, 0], flexion, abduction, sign);
export function hipAngles(upper, shin, sign) {
  const swing = hipSwing(upper, sign);
  const neutral = hipNeutralHinge(swing.flexion, swing.abduction, sign);
  return {
    ...swing,
    rotation: (sign * signedAngle(neutral, nrm(cross(upper, shin)), upper)) / R,
  };
}
