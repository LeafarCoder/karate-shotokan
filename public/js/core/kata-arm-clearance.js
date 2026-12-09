import { HIKITE } from '../data/posture.js';
import { turnKataVector } from './kata-foot-motion.js';
import { add, sub, mul, len, nrm, rotY, ortho, cross, dot } from './math.js';
import { B } from './poses.js';
import { ik2 } from './kinematics.js';

// Envelope includes the gi sleeve, not just the skeletal centreline.
function bodyRadii(y) {
  if (y < -0.12 || y > 0.62) return null;
  const chest = Math.max(0, Math.min(1, (y - 0.18) / 0.16));
  const cap =
    y > 0.53
      ? Math.sqrt(Math.max(0, 1 - ((y - 0.53) / 0.09) ** 2))
      : y < 0
        ? Math.sqrt(Math.max(0, 1 - (y / 0.12) ** 2))
        : 1;
  return [(0.205 + 0.035 * chest) * cap, (0.165 + 0.01 * chest) * cap];
}
function intrusion(point, lean = [0, 0, 0]) {
  // The head and chest follow the authored torso lean, not a vertical column
  // above the pelvis. Keep collision checks in that same moving frame.
  const fraction = Math.max(0, Math.min(1, point[1] / B.shY));
  const p = sub(point, mul(lean, fraction));
  let value = 0;
  const radii = bodyRadii(p[1]);
  if (radii && radii[0] > 0.001)
    value = Math.max(0, 1 - Math.hypot(p[0] / radii[0], p[2] / radii[1]));
  const head = Math.hypot(p[0], p[1] - 0.725, p[2]);
  value = Math.max(value, 1 - head / 0.157);
  return Math.max(0, value);
}
function segmentIntrusion(a, b, from = 0, lean = [0, 0, 0]) {
  let worst = 0;
  for (let n = 0; n <= 16; n++) {
    const t = from + ((1 - from) * n) / 16;
    worst = Math.max(worst, intrusion(add(mul(a, 1 - t), mul(b, t)), lean));
  }
  return worst;
}
export function kataArmIntrusion(joints, side) {
  const local = (p) => rotY(sub(p, joints.pel), -joints.T);
  const lean = rotY(joints.lean, -joints.T);
  return Math.max(
    segmentIntrusion(local(joints['sh' + side]), local(joints['el' + side]), 0.48, lean),
    segmentIntrusion(
      local(joints['el' + side]),
      local(add(joints['h' + side].w, mul(joints['h' + side].f, 0.19))),
      0,
      lean,
    ),
  );
}
const smooth = (value) => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
};
function outside(wrist, side, hip) {
  const p = wrist.slice(),
    sign = side === 'L' ? 1 : -1;
  p[0] = sign * Math.max(-0.08, sign * p[0]);
  p[0] = sign * Math.max(0.27 * hip - 0.08 * (1 - hip), sign * p[0]);
  const vertical = smooth((p[1] + 0.12) / 0.12) * (1 - smooth((p[1] - 0.5) / 0.12));
  p[2] = Math.max(p[2], 0.01 + (0.28 - 0.24 * hip) * vertical);
  const limit = 0.19 ** 2 - p[0] ** 2 - (p[1] - 0.725) ** 2;
  if (limit > 0) p[2] = Math.max(p[2], Math.sqrt(limit));
  return p;
}

function clearArm(joints, side, source) {
  const sign = side === 'L' ? 1 : -1;
  const shoulder = rotY(sub(joints['sh' + side], joints.pel), -joints.T);
  const lean = rotY(joints.lean, -joints.T);
  const hand = source[side + 'H'];
  const joint = hand.kataJointTarget;
  const chamber = !joint && source.kihonArms && hand.hikite;
  // Keep the kihon arm solution whenever the authored pose already clears the gi.
  if (!joint && !chamber && source.kihonArms && kataArmIntrusion(joints, side) < 0.0005)
    return { elbow: joints['el' + side], hand: joints['h' + side] };
  const target = joint
    ? add(shoulder, add(mul(joint.upper, B.upper), mul(joint.fore, B.fore)))
    : hand.p;
  const hip =
    smooth((sign * target[0] + 0.02) / 0.16) *
    smooth((0.25 - target[1]) / 0.12) *
    smooth((0.18 - target[2]) / 0.1);
  let wrist = target;
  let pole = joint?.upper ?? [sign, 0, 0];
  if (chamber) {
    // Place the wrist beside the gi and let the elbow fold behind the shoulder.
    wrist = [sign * HIKITE.lateral, target[1], HIKITE.forward];
    pole = [sign * HIKITE.elbowLateral, HIKITE.elbowDown, HIKITE.elbowBack];
  } else if (!joint && source.kihonArms) {
    pole = rotY(sub(joints['el' + side], joints['sh' + side]), -joints.T);
    wrist = rotY(sub(joints['h' + side].w, joints.pel), -joints.T);
  } else if (!joint) {
    wrist = outside(target, side, hip);
  }
  let result;
  for (let pass = 0; pass < 32; pass++) {
    const reach = sub(wrist, shoulder),
      distance = len(reach);
    if (distance > 0.572) wrist = add(shoulder, mul(reach, 0.572 / distance));
    result = ik2(shoulder, wrist, B.upper, B.fore, pole);
    const tip = add(result.end, mul(nrm(sub(result.end, result.mid)), 0.19));
    const hit = Math.max(
      segmentIntrusion(shoulder, result.mid, 0.48, lean),
      segmentIntrusion(result.mid, tip, 0, lean),
    );
    if (hit < 0.0005) break;
    if (joint || source.kihonArms) pole = add(pole, [sign * hit, 0, 0]);
    wrist =
      joint || source.kihonArms
        ? add(wrist, [sign * 0.3 * hit, 0, 0.1 * hit])
        : outside(add(wrist, [sign * 0.3 * hit, 0, 0.03 * hit]), side, hip);
  }

  const elbow = add(joints.pel, rotY(result.mid, joints.T));
  const end = add(joints.pel, rotY(result.end, joints.T));
  const forward = nrm(sub(end, elbow));
  let thumb;
  if (joint) {
    const actual = rotY(forward, -joints.T),
      axis = cross(joint.fore, actual),
      delta = [...axis, 1 + dot(joint.fore, actual)],
      length = Math.hypot(...delta);
    thumb = rotY(
      turnKataVector(
        delta.map((v) => v / Math.max(1e-8, length)),
        joint.thumb,
      ),
      joints.T,
    );
  } else {
    thumb = ortho(rotY(hand.t, joints.T), forward);
    if (len(thumb) < 0.01) thumb = ortho(rotY([sign, 0, 0], joints.T), forward);
  }

  return { elbow, hand: { ...joints['h' + side], w: end, f: forward, t: nrm(thumb) } };
}
export function clearKataArms(joints, source) {
  const left = clearArm(joints, 'L', source),
    right = clearArm(joints, 'R', source);
  return {
    ...joints,
    elL: left.elbow,
    elR: right.elbow,
    hL: left.hand,
    hR: right.hand,
    head: joints.T + Math.max(-80, Math.min(80, joints.head - joints.T)),
  };
}
