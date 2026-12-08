import { add, sub, mul, len, nrm, rotY, ortho } from '../core/math.js';
import { ik2 } from '../core/kinematics.js';
import { B } from '../core/poses.js';

// MPFB's clothed torso is wider than the original stick figure. The expanded
// envelope includes a forearm's radius, so clearing a wrist alone is not enough.
function bodyPoint(point, pose) {
  const relative = sub(point, pose.pel);
  const fraction = Math.max(0, Math.min(1, relative[1] / B.shY));
  return rotY(sub(relative, mul(pose.lean, fraction)), -pose.T);
}
function envelope(y) {
  if (y <= -0.16 || y >= 0.6) return null;
  const chest = Math.max(0, Math.min(1, (y - 0.14) / 0.22));
  // Round the shoulder/hip ends instead of cutting a cylinder off abruptly.
  // A hard upper edge let the optimizer jump an elbow above the collider.
  const cap =
    y > 0.36 ? Math.sqrt(1 - ((y - 0.36) / 0.24) ** 2) : y < 0 ? Math.sqrt(1 - (y / 0.16) ** 2) : 1;
  return { x: (0.21 + chest * 0.025) * cap, z: (0.178 + chest * 0.012) * cap };
}

function penetration(point, pose) {
  const p = bodyPoint(point, pose),
    radii = envelope(p[1]);
  if (!radii) return 0;
  return Math.max(0, 1 - Math.hypot(p[0] / radii.x, p[2] / radii.z));
}
function segmentPenetration(a, b, pose, from = 0, shoulderAllowance = 0) {
  let maximum = 0;
  for (let i = 0; i <= 12; i++) {
    const t = from + ((1 - from) * i) / 12;
    maximum = Math.max(
      maximum,
      penetration(add(mul(a, 1 - t), mul(b, t)), pose) - shoulderAllowance * (1 - t),
    );
  }
  return maximum;
}
export function armTorsoPenetration(pose, side) {
  return segmentPenetration(pose['el' + side], pose['h' + side].w, pose);
}
function projectWrist(wrist, pose, margin) {
  const p = bodyPoint(wrist, pose),
    radii = envelope(p[1]);
  if (!radii) return wrist.slice();
  const distance = Math.hypot(p[0] / radii.x, p[2] / radii.z);
  if (distance >= margin) return wrist.slice();
  if (distance < 0.05) {
    p[0] = 0;
    p[2] = radii.z * margin;
  } else {
    p[0] *= margin / distance;
    p[2] *= margin / distance;
  }
  const fraction = Math.max(0, Math.min(1, (wrist[1] - pose.pel[1]) / B.shY));
  return add(add(pose.pel, rotY(p, pose.T)), mul(pose.lean, fraction));
}
function fitArm(pose, side) {
  const shoulder = pose['sh' + side],
    oldElbow = pose['el' + side],
    hand = pose['h' + side];
  const sign = side === 'L' ? 1 : -1;
  const lateral = sign * bodyPoint(hand.w, pose)[0];
  const flank = Math.max(0, Math.min(1, (lateral - 0.09) / 0.12));
  const clearanceDirection = rotY([sign * (0.09 + 0.14 * flank), 0, 0.22 - 0.18 * flank], pose.T);
  const tucked = hand.chamberBlend ?? 0;
  const outward = rotY([sign, 0, 0], pose.T);
  let elbowOffset = 0;
  const maxPasses = tucked ? 72 : 12;
  let wrist = projectWrist(hand.w, pose, 1.035),
    solved;
  for (let pass = 0; pass < maxPasses; pass++) {
    const direction = nrm(sub(wrist, shoulder));
    const authored = ortho(sub(oldElbow, shoulder), direction);
    let pole = elbowOffset ? add(authored, mul(ortho(outward, direction), elbowOffset)) : authored;
    if (len(pole) < 0.001) pole = ortho(rotY([side === 'L' ? 1 : -1, 0, 0], pose.T), direction);
    solved = ik2(shoulder, wrist, B.upper, B.fore, pole);
    const overlap = Math.max(
      segmentPenetration(solved.mid, solved.end, pose),
      // The sleeve attaches to the torso. During a chamber transition let
      // the upper arm stay close there, tapering the allowance to zero at the elbow.
      segmentPenetration(shoulder, solved.mid, pose, 0.4, 0.3 * tucked),
    );
    if (overlap < 0.001) break;
    // A small elbow correction clears the ribs without carrying the fist
    // out with it. Move the wrist only as far as the remaining overlap needs.
    elbowOffset = Math.min(0.06, elbowOffset + 0.18 * overlap * tucked);
    wrist = projectWrist(
      add(wrist, mul(clearanceDirection, overlap * (1 - 0.65 * tucked))),
      pose,
      1.035,
    );
  }
  const elbow = solved.mid,
    end = solved.end;
  const forward = nrm(sub(end, elbow));
  let thumb = ortho(hand.t, forward);
  thumb = len(thumb) < 0.001 ? ortho(rotY([1, 0, 0], pose.T), forward) : thumb;
  return { elbow, hand: { ...hand, w: end, f: forward, t: nrm(thumb) } };
}

export function fitMpfbArms(pose) {
  const left = fitArm(pose, 'L'),
    right = fitArm(pose, 'R');
  return { ...pose, elL: left.elbow, elR: right.elbow, hL: left.hand, hR: right.hand };
}
