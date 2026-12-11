import { B, ft } from '../core/poses.js';
import { ik2 } from '../core/kinematics.js';
import { add, sub, mul, nrm, ortho, len } from '../core/math.js';

export const DOJO_STRETCH_DURATION = 23;
export const STRETCH_FOREARM_HOLD = [5, 10];
export const STRETCH_FOLD_HOLD = [11.8, 16.8];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const blend = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const nativeFloor = (0.027 - 0.04) / 0.96;
const fullHip = 0.073;
const fullUp = nrm([0, 0.102 - fullHip, 0.52]);
const forearmShoulderY = 0.329;
const forearmPitch = (Math.acos((forearmShoulderY - fullHip) / B.shY) * 180) / Math.PI;
const fullPitch = (Math.acos(fullUp[1]) * 180) / Math.PI;
const stanceSpreadTime = 0.65;
const handPlantTime = 1.8;
const handPlantPitch = 80;
const descentPalmZ = 0.6;

// Counterbalance the reaching trunk over the feet until the palms take weight.
// This torso/head proxy is deliberately conservative about the forward lean.
function reachHipZ(pitch, progress) {
  const radians = (pitch * Math.PI) / 180;
  return (
    0.06 * progress - 0.565 * B.shY * Math.sin(radians) - 0.13 * 0.205 * Math.sin(radians * 0.78)
  );
}

// Exact two-link construction also supports a genuinely straight 180° split.
// The general lesson solver deliberately leaves its knees slightly bent.
function legMid(hip, ankle, pole) {
  const delta = sub(ankle, hip),
    distance = len(delta),
    axis = nrm(delta);
  const along = (B.thigh ** 2 - B.shin ** 2 + distance ** 2) / (2 * distance);
  const height = Math.sqrt(Math.max(0, B.thigh ** 2 - along ** 2));
  return add(add(hip, mul(axis, along)), mul(nrm(ortho(pole, axis)), height));
}

function supportedArm(shoulder, sign) {
  const wrist = [sign * 0.18, 0.035, descentPalmZ];
  return { elbow: ik2(shoulder, wrist, B.upper, B.fore, [0, 0, -1]).mid, wrist };
}

function forearmAnchor(sign) {
  const shoulderZ = Math.sqrt(B.shY ** 2 - (forearmShoulderY - fullHip) ** 2);
  const shoulder = [sign * B.shW, forearmShoulderY, shoulderZ];
  const elbow = [
    sign * 0.18,
    0.033,
    shoulderZ + Math.sqrt(B.upper ** 2 - 0.01 ** 2 - (forearmShoulderY - 0.033) ** 2),
  ];
  const wrist = [sign * 0.1, 0.035, elbow[2] + Math.sqrt(B.fore ** 2 - 0.08 ** 2 - 0.002 ** 2)];
  return { shoulder, elbow, wrist };
}

// Hip-to-shoulder and shoulder-to-palm circles give a supported trunk position
// while the pelvis rises. The upper branch starts upright and folds over hands.
function pressedShoulders(hipY, palm, torsoLength, armReach) {
  const hip = [0, hipY, 0];
  const target = [0, palm[1], palm[2]];
  const axis = nrm(sub(target, hip));
  const distance = len(sub(target, hip));
  const armYZ = Math.sqrt(armReach ** 2 - (B.shW - Math.abs(palm[0])) ** 2);
  const along = (torsoLength ** 2 - armYZ ** 2 + distance ** 2) / (2 * distance);
  const height = Math.sqrt(Math.max(0, torsoLength ** 2 - along ** 2));
  return add(add(hip, mul(axis, along)), mul(nrm(ortho([0, 1, 0], axis)), height));
}

export function sampleDojoStretch(elapsed, entry) {
  const widening = smooth(Math.max(0, Math.min(1, elapsed / stanceSpreadTime)));
  let opening = 1,
    lowering = 1,
    forearms = 0,
    fold = 0,
    phase;
  if (elapsed < handPlantTime) {
    opening = smooth(
      Math.max(0, (elapsed - stanceSpreadTime) / (handPlantTime - stanceSpreadTime)),
    );
    lowering = 0;
    phase = elapsed < stanceSpreadTime ? 'stretch-widen-stance' : 'stretch-hands-down';
  } else if (elapsed < 4) {
    lowering = smooth((elapsed - handPlantTime) / (4 - handPlantTime));
    phase = 'stretch-open-split';
  } else if (elapsed < 5) {
    forearms = smooth(elapsed - 4);
    phase = 'stretch-lower-forearms';
  } else if (elapsed < 10) {
    forearms = 1;
    phase = 'stretch-forearm-hold';
  } else if (elapsed < 11.8) {
    forearms = 1;
    fold = smooth((elapsed - 10) / 1.8);
    phase = 'stretch-fold-forward';
  } else if (elapsed < 16.8) {
    forearms = 1;
    fold = 1;
    phase = 'stretch-fold-hold';
  } else if (elapsed < 18) {
    forearms = 1;
    fold = 1 - smooth((elapsed - 16.8) / 1.2);
    phase = 'stretch-lift-chest';
  } else if (elapsed < 19.2) {
    phase = 'stretch-raise-torso';
  } else if (elapsed < 21.6) {
    phase = 'stretch-straight-leg-press';
  } else {
    phase = 'stretch-stand';
  }

  const recovery = elapsed >= 18;
  const raising = smooth(Math.max(0, Math.min(1, (elapsed - 18) / 1.2)));
  const pressing = smooth(Math.max(0, Math.min(1, (elapsed - 19.2) / 2.4)));
  const release = smooth(Math.max(0, Math.min(1, (elapsed - 21.6) / 1.4)));
  const hipY = recovery
    ? blend(blend(fullHip, 0.89, pressing), 0.91, release)
    : lowering > 0
      ? blend(0.4, fullHip, lowering)
      : blend(blend(0.72, 0.58, widening), 0.4, opening);
  const pitch = lowering > 0 ? blend(handPlantPitch, 40, lowering) : handPlantPitch * opening;
  const hipZ =
    recovery || elapsed >= 4 ? 0 : blend(reachHipZ(handPlantPitch * opening, opening), 0, lowering);
  const palm = mix(forearmAnchor(1).wrist, [0.18, 0.035, 0.2], raising);
  const torsoLength = recovery
    ? blend(blend(B.shY, B.shY + 0.015, raising), B.shY, release)
    : B.shY;
  const armReach = blend(
    len(sub(forearmAnchor(1).wrist, forearmAnchor(1).shoulder)),
    0.575,
    raising,
  );
  const pressTop = pressedShoulders(0.89, [0.18, 0.035, 0.2], B.shY + 0.015, 0.575);
  const pressTopUp = nrm(sub(pressTop, [0, 0.89, 0]));
  const pressTopPitch = (Math.atan2(pressTopUp[2], pressTopUp[1]) * 180) / Math.PI;
  let shoulders = recovery ? pressedShoulders(hipY, palm, torsoLength, armReach) : null;
  const bodyPitch = recovery
    ? release > 0
      ? blend(pressTopPitch, 0, release)
      : (Math.atan2(shoulders[2], shoulders[1] - hipY) * 180) / Math.PI
    : blend(blend(pitch, forearmPitch, forearms), fullPitch, fold);
  const radians = (bodyPitch * Math.PI) / 180;
  const up = [0, Math.cos(radians), Math.sin(radians)];
  const pelvis = [0, hipY, hipZ];
  shoulders = add(pelvis, mul(up, torsoLength));
  const j = {
    ...entry,
    pel: pelvis,
    S: shoulders,
    yaw: 0,
    T: 0,
    head: 0,
    torsoUp: up,
    torsoFront: [0, -up[2], up[1]],
    floorStretch: recovery ? 1 - release : (opening + lowering) / 2,
    lean: sub(mul(up, torsoLength), [0, B.shY, 0]),
    bow: recovery
      ? blend(45, bodyPitch * 0.78, raising)
      : blend(blend(bodyPitch * 0.78, 45, forearms), 90, fold),
  };

  const entryReach = len(sub(entry.footL.p, entry.hipL));
  // Open the stance with the trunk upright first: the lower pelvis brings the
  // floor within reach before the supported forward hinge begins.
  const wideReach = Math.hypot(0.7 - B.hipW, 0.58 - 0.07);
  const reach = blend(
    blend(blend(entryReach, wideReach, widening), 0.905, opening),
    B.thigh + B.shin,
    lowering,
  );
  const ankleY = recovery ? blend(fullHip, 0.07, release) : blend(0.07, fullHip, lowering);
  const longLegReach = blend(B.thigh + B.shin, 0.905, pressing);
  const ankleX = recovery
    ? blend(
        B.hipW +
          Math.sqrt(
            Math.max(0, longLegReach ** 2 - (blend(fullHip, 0.89, pressing) - fullHip) ** 2),
          ),
        entry.footL.p[0],
        release,
      )
    : B.hipW + Math.sqrt(Math.max(0, reach ** 2 - (hipY - ankleY) ** 2 - hipZ ** 2));
  const supportUp = [0, Math.cos((40 * Math.PI) / 180), Math.sin((40 * Math.PI) / 180)];
  const supportShoulders = add([0, fullHip, 0], mul(supportUp, B.shY));

  for (const [side, sign] of [
    ['L', 1],
    ['R', -1],
  ]) {
    const hip = [sign * B.hipW, hipY, hipZ];
    const foot = ft(sign * ankleX, 0, 0, { y: ankleY });
    // Keep soles flat and toes forward while the feet slide apart on the mat.
    const heelMin =
      ankleY -
      0.045 * foot.u[1] +
      0.0325 * foot.d[1] -
      0.0975 * Math.abs(foot.d[1]) -
      0.03 * Math.abs(foot.u[1]);
    const standingHeelGap = entry['foot' + side].p[1] - 0.075 - nativeFloor;
    foot.soleDrop =
      heelMin - nativeFloor - blend(standingHeelGap, 0.001, recovery ? 1 - release : opening);
    const initialPole = ortho(
      sub(entry['knee' + side], entry['hip' + side]),
      sub(entry['foot' + side].p, entry['hip' + side]),
    );
    const pole = recovery
      ? mix([0, 1, 0], nrm(initialPole), (1.01 - ankleX) / (1.01 - entry.footL.p[0]))
      : mix(nrm(initialPole), [0, 1, 0], (opening + lowering) / 2);
    j['hip' + side] = hip;
    j['foot' + side] = foot;
    j['knee' + side] = legMid(hip, foot.p, pole);
    const shoulder = add(shoulders, [sign * B.shW, 0, 0]);
    j['sh' + side] = shoulder;

    // Contact precedes the forward weight transfer. Keep the palms fixed while
    // the feet slide apart and the pelvis travels down and forward between them.
    const readyHand = add(entry['h' + side].w, [0, -0.14 * widening, 0]);
    let wrist = mix(readyHand, [sign * 0.18, 0.035, descentPalmZ], opening);
    let elbow = ik2(shoulder, wrist, B.upper, B.fore, [sign * 0.3 * (1 - opening), 0, -1]).mid;
    if (forearms > 0) {
      const support = supportedArm(add(supportShoulders, [sign * B.shW, 0, 0]), sign);
      const elbowX = blend(support.elbow[0], sign * 0.18, forearms);
      const elbowY =
        fold > 0
          ? blend(0.033, 0.055, fold)
          : shoulder[1] +
            blend(support.elbow[1] - supportShoulders[1], 0.033 - forearmShoulderY, forearms);
      const upperZ = Math.sqrt(
        Math.max(0, B.upper ** 2 - (elbowX - shoulder[0]) ** 2 - (elbowY - shoulder[1]) ** 2),
      );
      elbow = [elbowX, elbowY, shoulder[2] + upperZ];
      const wristX = blend(blend(sign * 0.18, sign * 0.1, forearms), sign * 0.18, fold);
      const foreZ = Math.sqrt(
        Math.max(0, B.fore ** 2 - (wristX - elbowX) ** 2 - (0.035 - elbowY) ** 2),
      );
      wrist = [wristX, 0.035, elbow[2] + foreZ];
    }
    if (recovery) {
      // Raise the torso over close palms before lifting the hips on long legs.
      // The palms stay grounded until the hips are nearly at standing height.
      const anchor = forearmAnchor(sign);
      wrist = [sign * palm[0], palm[1], palm[2]];
      if (release > 0) {
        const topShoulder = add(pressTop, [sign * B.shW, 0, 0]);
        const topOffset = sub([sign * 0.18, 0.035, 0.2], topShoulder);
        wrist = add(
          shoulder,
          mix(topOffset, sub(entry['h' + side].w, entry['sh' + side]), release),
        );
      }
      const pole = mix(
        mix(sub(anchor.elbow, anchor.shoulder), [sign * 0.3, 0, -1], raising),
        sub(entry['el' + side], entry['sh' + side]),
        release,
      );
      // Lift the elbows slightly while drawing the palms back underneath them.
      const replant = Math.max(0, Math.min(1, (elapsed - 18) / 1.2));
      pole[0] += sign * 0.2 * Math.sin(Math.PI * replant);
      elbow = ik2(shoulder, wrist, B.upper, B.fore, pole).mid;
    }
    j['el' + side] = elbow;
    j['h' + side] = {
      w: wrist,
      f: recovery
        ? nrm(mix([0, 0, 1], entry['h' + side].f, release))
        : nrm(mix(entry['h' + side].f, [0, 0, 1], opening)),
      t: recovery ? nrm(mix([sign, 0, 0], entry['h' + side].t, release)) : [sign, 0, 0],
      open: recovery ? release < 0.85 : opening > 0.15,
      palmDrop: 0.033 * (recovery ? 1 - release : opening),
    };
  }
  return { joints: j, phase };
}
