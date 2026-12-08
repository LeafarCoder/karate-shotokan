/* ================= math ================= */
const D2R = Math.PI / 180;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const nrm = (a) => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const ortho = (v, u) => sub(v, mul(u, dot(v, u)));
const anyPerp = (y) => (Math.abs(y[1]) < 0.9 ? nrm(cross(y, [0, 1, 0])) : nrm(cross(y, [1, 0, 0])));
function signedAngle(a, b, axis) {
  return Math.atan2(dot(cross(a, b), axis), dot(a, b));
}
function rotate(v, axis, radians) {
  const c = Math.cos(radians);
  return add(
    add(mul(v, c), mul(cross(axis, v), Math.sin(radians))),
    mul(axis, dot(axis, v) * (1 - c)),
  );
}
function rotY(v, deg) {
  const a = deg * D2R,
    c = Math.cos(a),
    s = Math.sin(a);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
}

export {
  D2R,
  add,
  sub,
  mul,
  dot,
  cross,
  len,
  nrm,
  lerp,
  lerp3,
  ortho,
  anyPerp,
  rotY,
  signedAngle,
  rotate,
};
