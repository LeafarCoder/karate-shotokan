import { cross, nrm, rotY } from './math.js';

// Turn around the planted ankle in the body's rotating frame. A straight
// world-space blend sends the stepping leg through the support leg on a half turn.
export function pivotKataFeet(pose, from, to, t, support) {
  // A jumping turn has no planted foot. In that case carry both
  // ankles around the moving pelvis, preserving their vertical arcs.
  const centered = support === 'pel';
  const start = centered ? from.pel : from[support].p;
  const end = centered ? to.pel : to[support].p;
  const anchor = start.slice(0, 3).map((v, i) => v + (end[i] - v) * t);
  const swing = support === 'L' ? 'R' : 'L';
  for (const key of ['pel', 'L', 'R']) {
    const a = key === 'pel' ? from.pel : from[key].p;
    const b = key === 'pel' ? to.pel : to[key].p;
    const localA = rotY(
      a.slice(0, 3).map((v, i) => v - start[i]),
      -from.pel[3],
    );
    const localB = rotY(
      b.slice(0, 3).map((v, i) => v - end[i]),
      -to.pel[3],
    );
    const offset = rotY(
      localA.map((v, i) => v + (localB[i] - v) * t),
      pose.pel[3],
    );
    const point = offset.map((v, i) => v + anchor[i]);
    if (key === 'pel') pose.pel = [...point, pose.pel[3]];
    else {
      if (centered) point[1] = pose[key].p[1];
      else if (key === swing && b[1] < 0.1) point[1] += 0.08 * Math.sin(Math.PI * t);
      pose[key].p = point;
    }
  }
}
export function kataBasisQuaternion(foot) {
  const z = nrm(foot.d),
    x = nrm(cross(foot.u, z)),
    y = cross(z, x);
  const m00 = x[0],
    m01 = y[0],
    m02 = z[0],
    m10 = x[1],
    m11 = y[1],
    m12 = z[1],
    m20 = x[2],
    m21 = y[2],
    m22 = z[2],
    trace = m00 + m11 + m22;
  if (trace > 0) {
    const s = 2 * Math.sqrt(trace + 1);
    return [(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, s / 4];
  }
  if (m00 > m11 && m00 > m22) {
    const s = 2 * Math.sqrt(1 + m00 - m11 - m22);
    return [s / 4, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s];
  }
  if (m11 > m22) {
    const s = 2 * Math.sqrt(1 + m11 - m00 - m22);
    return [(m01 + m10) / s, s / 4, (m12 + m21) / s, (m02 - m20) / s];
  }
  const s = 2 * Math.sqrt(1 + m22 - m00 - m11);
  return [(m02 + m20) / s, (m12 + m21) / s, s / 4, (m10 - m01) / s];
}
export function blendKataOrientation(a, b, t) {
  let cosine = a.reduce((sum, v, i) => sum + v * b[i], 0);
  if (cosine < 0) {
    b = b.map((v) => -v);
    cosine = -cosine;
  }
  let q;
  if (cosine > 0.9995) q = a.map((v, i) => v + (b[i] - v) * t);
  else {
    const angle = Math.acos(Math.min(1, cosine)),
      sine = Math.sin(angle);
    q = a.map((v, i) => (v * Math.sin((1 - t) * angle) + b[i] * Math.sin(t * angle)) / sine);
  }
  const length = Math.hypot(...q);
  return q.map((v) => v / length);
}
export function turnKataVector(q, v) {
  const [x, y, z, w] = q;
  const t = cross([x, y, z], v).map((n) => n * 2);
  const u = cross([x, y, z], t);
  return v.map((n, i) => n + w * t[i] + u[i]);
}
// Swing the foot as one rigid object, including airborne 180-degree turns.
// Interpolating toe/up vectors independently can flip or collapse the sole.
export function orientKataFeet(pose, from, to, t) {
  // Blend the stance adjustment relative to the hips, then restore their
  // authored heading. World-space slerp loses full turns (270° becomes -90°).
  const localFoot = (foot, yaw) => ({
    d: rotY(foot.d, -yaw),
    u: rotY(foot.u, -yaw),
  });
  for (const side of ['L', 'R']) {
    const q = blendKataOrientation(
      kataBasisQuaternion(localFoot(from[side], from.pel[3])),
      kataBasisQuaternion(localFoot(to[side], to.pel[3])),
      t,
    );
    pose[side] = {
      ...pose[side],
      d: rotY(turnKataVector(q, [0, 0, 1]), pose.pel[3]),
      u: rotY(turnKataVector(q, [0, 1, 0]), pose.pel[3]),
    };
  }
  return pose;
}
