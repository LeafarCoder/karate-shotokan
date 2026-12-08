// Interpolate in the shoulder's frame. The elbow has one flexion angle and the
// hand has one roll angle around the forearm, including when palms face opposite ways.
import { add, sub, mul, nrm, cross, dot, len, rotY, lerp, signedAngle, rotate } from './math.js';
import { B } from './poses.js';
import { solve } from './kinematics.js';

const cache = new WeakMap();
function endpoint(pose) {
  if (cache.has(pose)) return cache.get(pose);
  const j = solve(pose),
    arms = {};
  for (const side of ['L', 'R']) {
    const local = (v) => rotY(nrm(v), -j.T);
    const upper = local(sub(j['el' + side], j['sh' + side]));
    const hand = j['h' + side],
      fore = local(hand.f),
      thumb = local(hand.t);
    const hinge = nrm(cross(upper, fore));
    const wrist = rotY(sub(hand.w, j['sh' + side]), -j.T);
    const chamber = pose[side + 'H'].hikite;
    arms[side] = {
      wrist,
      chamber,
      upper,
      hinge,
      flex: signedAngle(upper, fore, hinge),
      // In neutral rotation the thumb points toward the inside of the elbow.
      // Measure each endpoint on either side of that physical reference.
      roll: signedAngle(cross(hinge, fore), thumb, fore),
    };
  }
  cache.set(pose, arms);
  return arms;
}
// Cache roll endpoints after the elbow axes have been resolved. Wrist and elbow
// positions still come from the original pose during playback.
export function setHandRollKeys(pose) {
  const arms = endpoint(pose);
  for (const side of ['L', 'R']) pose[side + 'H'].roll = arms[side].roll;
}
function arm(a, b, t, side, closeChamber) {
  const tangent = cross(a.upper, b.upper);
  const swing = Math.atan2(len(tangent), dot(a.upper, b.upper));
  const axis = len(tangent) > 1e-8 ? nrm(tangent) : a.hinge;
  let upper = rotate(a.upper, axis, swing * t);
  const endHinge = rotate(a.hinge, axis, swing);
  let hinge = rotate(
    rotate(a.hinge, axis, swing * t),
    upper,
    signedAngle(endHinge, b.hinge, b.upper) * t,
  );
  let flex = lerp(a.flex, b.flex, t);
  if (Boolean(a.chamber) !== Boolean(b.chamber)) {
    const wrist = add(mul(a.wrist, 1 - t), mul(b.wrist, t));
    if (closeChamber) {
      const fromHip = a.chamber ? t : 1 - t;
      const hip = a.chamber ? a : b,
        extended = a.chamber ? b : a;
      // Keep the wrist in the hip's lateral lane early, then bring it to the
      // authored endpoint as the arm unfolds.
      wrist[0] = lerp(hip.wrist[0], extended.wrist[0], fromHip * fromHip);
      wrist[1] = lerp(hip.wrist[1], extended.wrist[1], fromHip * (1.4 - 0.4 * fromHip));
      wrist[2] = lerp(hip.wrist[2], extended.wrist[2], fromHip * (0.65 + 0.35 * fromHip));
      const cosine = (dot(wrist, wrist) - B.upper ** 2 - B.fore ** 2) / (2 * B.upper * B.fore);
      flex = Math.acos(Math.max(-1, Math.min(1, cosine)));
    } else {
      wrist[0] += (side === 'L' ? 1 : -1) * 0.13 * Math.sin(Math.PI * t);
    }
    const reach = nrm(wrist);
    hinge = nrm(cross(cross(reach, hinge), reach));
    // With flex prescribed, the upper arm makes this angle with the
    // shoulder-to-wrist line (the two links form a triangle).
    const offset = Math.atan2(B.fore * Math.sin(flex), B.upper + B.fore * Math.cos(flex));
    upper = rotate(reach, hinge, -offset);
  }
  const fore = rotate(upper, hinge, flex);
  // Pronation and supination share a bounded range. Wrapping the difference
  // onto the shortest circular arc could send the hand around the other side.
  const thumb = rotate(cross(hinge, fore), fore, lerp(a.roll, b.roll, t));
  return { upper, fore, thumb };
}
export function interpolateArms(pose, from, to, t, closeChamber) {
  const a = endpoint(from),
    b = endpoint(to);
  for (const s of ['L', 'R']) pose[s + 'H'].jointPath = arm(a[s], b[s], t, s, closeChamber);
  return pose;
}
