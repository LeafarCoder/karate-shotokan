import { P, H, W, ft, B } from '../core/poses.js';
import { solve, ik2 } from '../core/kinematics.js';
import { add, sub, mul, nrm, ortho, rotate, rotY } from '../core/math.js';
import { constrainJoints } from '../core/joint-limits.js';
import { sampleDojoStretch, DOJO_STRETCH_DURATION } from './dojo-student-stretch.js';

export const DOJO_REPETITION_DURATION = 8.2;
export const DOJO_STRETCH_START = 2 * DOJO_REPETITION_DURATION + 4.72;
export const DOJO_PRACTICE_DURATION = 3 * DOJO_REPETITION_DURATION + DOJO_STRETCH_DURATION;
const returnStart = 4.72;
const seatedAt = 7.57;
const kneeY = 0.065;
const kneeZ = 0.18;
const ankleY = 0.115;
const ankleZ = kneeZ - Math.sqrt(B.shin ** 2 - (ankleY - kneeY) ** 2);
const kneelingZ = (height) => kneeZ - Math.sqrt(B.thigh ** 2 - (height - kneeY) ** 2);
const seated = [0, 0.255, kneelingZ(0.255)];
const kneeling = [0, 0.49, kneelingZ(0.49)];
const launch = [0, 0.49, -0.1];
const rest = [0.14, -0.02, 0.23, 1];
const chamber = [0.225, 0.22, 0.025, 0];
const foldedL = [0.1, ankleY, ankleZ, 150];
const foldedR = [-0.1, ankleY, ankleZ, 150];
const standingL = [0.42, 0.07, 0, 0];
const standingR = [-0.42, 0.07, 0, 0];
const kickChamber = {
  pel: [-0.32, 1.015, 0],
  L: [0.04, 0.8, 0.08, 30],
  R: standingR,
  hand: chamber,
  head: 85,
  yaw: -15,
  twist: 30,
  tilt: [-0.9, 0, 0],
  lean: [-0.08, -0.015, 0.02],
  rightYaw: -15,
  leftRoll: 45,
  kick: 1,
  armStrike: 1,
  leftStrike: [0.32, 0.53, 0.1],
};
const kickExtension = {
  ...kickChamber,
  pel: [-0.32, 1.035, 0],
  L: [0.63, 1.15, 0.02, 0],
  tilt: [-1, 0, 0],
  lean: [-0.14, -0.025, 0.035],
  leftRoll: 90,
  leftStrike: [0.61, 0.54, 0.02],
};
// Times are seconds. Foot positions are explicit contact targets; the jump is
// ballistic, while the return steps one foot, then one knee, at a time.
const keys = [
  { t: 0, phase: 'seiza', pel: seated, L: foldedL, R: foldedR, hand: rest },
  { t: 1.35, phase: 'seiza', pel: seated, L: foldedL, R: foldedR, hand: rest },
  { t: 1.9, phase: 'takeoff', pel: launch, L: foldedL, R: foldedR, hand: [0.32, 0.62, 0.18, 1] },
  { t: 2.4, phase: 'landing', pel: [0, 0.75, 0], L: standingL, R: standingR, hand: chamber },
  {
    t: 2.56,
    phase: 'absorb',
    pel: [0, 0.665, 0],
    L: standingL,
    R: standingR,
    hand: chamber,
    head: 50,
  },
  {
    t: 2.7,
    phase: 'kiba-dachi',
    pel: [0, 0.72, 0],
    L: standingL,
    R: standingR,
    hand: chamber,
    head: 85,
  },
  { t: 3.1, phase: 'kick-chamber', ...kickChamber },
  { t: 3.31, phase: 'kick-extend', ...kickExtension },
  { t: 3.41, phase: 'kick-extend', ...kickExtension },
  { t: 3.63, phase: 'kick-rechamber', ...kickChamber },
  {
    t: 4.02,
    phase: 'kiba-return',
    pel: [0, 0.72, 0],
    L: standingL,
    R: standingR,
    hand: chamber,
    head: 85,
  },
  {
    t: 4.72,
    phase: 'side-kick-rest',
    pel: [0, 0.72, 0],
    L: standingL,
    R: standingR,
    hand: chamber,
  },
  {
    t: 5.22,
    phase: 'step-in',
    pel: [-0.1, 0.7, 0.03],
    L: [0.14, 0.07, 0.34, 0],
    R: standingR,
    hand: chamber,
  },
  {
    t: 5.82,
    phase: 'right-knee-down',
    pel: kneeling,
    L: [0.14, 0.07, 0.34, 0],
    R: foldedR,
    hand: rest,
  },
  { t: 6.52, phase: 'kneeling', pel: kneeling, L: foldedL, R: foldedR, hand: rest },
  { t: seatedAt, phase: 'sit-back', pel: seated, L: foldedL, R: foldedR, hand: rest },
  { t: DOJO_REPETITION_DURATION, phase: 'seiza', pel: seated, L: foldedL, R: foldedR, hand: rest },
];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const smooth = (t) => t * t * (3 - 2 * t);
const progress = (t, start, end) => Math.max(0, Math.min(1, (t - start) / (end - start)));
const bezier = (a, b, c, d, t) =>
  mix(mix(mix(a, b, t), mix(b, c, t), t), mix(mix(b, c, t), mix(c, d, t), t), t);

export function sampleDojoRepetition(elapsed, tallRecovery = false) {
  const time =
    ((elapsed % DOJO_REPETITION_DURATION) + DOJO_REPETITION_DURATION) % DOJO_REPETITION_DURATION;
  const index = keys.findIndex((key) => key.t > time);
  const from = keys[index - 1];
  const to = keys[index];
  const u = (time - from.t) / (to.t - from.t);
  const launchVelocity = (0.75 - launch[1] + 0.5 * 9.81 * 0.5 ** 2) / 0.5;
  let s = smooth(u);
  if (to.phase === 'takeoff') {
    const power = (launchVelocity * (to.t - from.t)) / (to.pel[1] - from.pel[1]);
    s = u ** power;
  }
  if (to.phase === 'absorb') {
    const landingVelocity = 9.81 * 0.5 - launchVelocity;
    const power = (landingVelocity * (to.t - from.t)) / (from.pel[1] - to.pel[1]);
    s = 1 - (1 - u) ** power;
  }
  const fromPel = tallRecovery && from.phase === 'side-kick-rest' ? [0, 0.91, 0] : from.pel;
  const toPel = tallRecovery && to.phase === 'side-kick-rest' ? [0, 0.91, 0] : to.pel;
  const pel = mix(fromPel, toPel, s);
  const L = mix(from.L, to.L, s);
  const R = mix(from.R, to.R, s);
  let hand = mix(from.hand, to.hand, s);
  let lean = 0;

  if (to.phase === 'takeoff') {
    // Rock off the heels, then accelerate upward. Flatten the forward shift
    // before leaving the mat so takeoff has no horizontal direction snap.
    pel[2] = from.pel[2] + (to.pel[2] - from.pel[2]) * smooth(s);
    lean = 0.055 * Math.sin(Math.PI * u);
    // Let the arms lead the explosive hip rise, outside the folded-leg corridor.
    hand = mix(from.hand, to.hand, smooth(u));
  }
  if (to.phase === 'sit-back') {
    // Both knees and insteps stay planted as the hips settle onto the heels.
    pel[2] = kneelingZ(pel[1]);
  }
  if (from.phase === 'takeoff') {
    const flight = to.t - from.t;
    const t = u * flight;
    const gravity = 9.81;
    const velocity = (to.pel[1] - from.pel[1] + 0.5 * gravity * flight ** 2) / flight;
    pel[1] = from.pel[1] + velocity * t - 0.5 * gravity * t * t;
    // Tuck and spread the feet while airborne, then extend to meet the mat.
    L[1] += 0.34 * Math.sin(Math.PI * u);
    R[1] += 0.34 * Math.sin(Math.PI * u);
    const swing = Math.sin(Math.PI * u);
    hand = mix(hand, [0.34, 0.69, 0.19, 1], swing);
  }
  if (to.phase === 'step-in') L[1] += Math.sin(Math.PI * u) * 0.1;
  if (to.phase === 'right-knee-down') R[1] += Math.sin(Math.PI * u) * 0.12;
  if (to.phase === 'kneeling') L[1] += Math.sin(Math.PI * u) * 0.2;

  const scalar = (name) => (from[name] || 0) + ((to[name] || 0) - (from[name] || 0)) * s;
  const vector = (name) => mix(from[name] || [0, 0, 0], to[name] || [0, 0, 0], s);
  const foot = ([x, y, z, pitch], yaw = 0, roll = 0) => {
    const result = ft(x, z, yaw, { y, pitch });
    result.u = rotate(result.u, result.d, (roll * Math.PI) / 180);
    return result;
  };
  const hands = (sign) => {
    const armLift = Math.max(0, Math.min(1, (hand[1] - 0.25) / 0.4));
    const result = H(
      [sign * hand[0], hand[1], hand[2]],
      [sign * 0.3, -armLift, -1 + armLift],
      [sign, 0, 0],
      { open: hand[3] > 0.5 },
    );
    const strike = scalar('armStrike');
    if (sign !== 1 || strike === 0) return result;
    const target = mix(from.leftStrike || to.leftStrike, to.leftStrike || from.leftStrike, s);
    const torsoYaw = scalar('yaw') + scalar('twist');
    return W(
      mix(rotY(result.p, torsoYaw), target, strike),
      mix(rotY(result.e, torsoYaw), [0, -1, 0], strike),
      nrm(mix(rotY(result.t, torsoYaw), [0, 0, -1], strike)),
    );
  };
  const pose = P({
    pel: [...pel, scalar('yaw')],
    cy: scalar('twist'),
    // Recenter during the brief kiba-dachi pause.
    head:
      time >= 3.63 && time < 4.72 ? 85 * (1 - smooth(progress(time, 3.8, 4.62))) : scalar('head'),
    pelvicTilt: vector('tilt'),
    L: foot(L, 0, scalar('leftRoll')),
    R: foot(R, scalar('rightYaw')),
    LH: hands(1),
    RH: hands(-1),
    lean: add([0, 0, lean], vector('lean')),
  });
  const joints = solve(pose);
  // Seiza requires deep flexion beyond the standing lesson's knee cap. Keep
  // this isolated routine's anatomical segment lengths and planted contacts.
  for (const side of ['L', 'R']) {
    const target = pose[side];
    const sign = side === 'L' ? 1 : -1;
    const spread = Math.max(0, Math.min(1, (Math.abs(target.p[0]) - 0.1) / 0.32));
    const basePole = [sign * spread, -0.4, 1 - 0.45 * spread];
    const kickPole = side === 'L' ? [0, 0, 1] : target.d;
    const leg = ik2(
      joints['hip' + side],
      target.p,
      B.thigh,
      B.shin,
      mix(basePole, kickPole, scalar('kick')),
    );
    joints['knee' + side] = leg.mid;
    joints['foot' + side] = { ...target, p: leg.end };
  }
  const kickWeight = scalar('kick');
  if (kickWeight > 0) {
    // Swivel the knee bend planes into the standing hip limits while retaining
    // the planted support ankle and the kick target. Fade the correction in/out.
    const bounded = constrainJoints(joints);
    for (const side of ['L', 'R']) {
      const hip = joints['hip' + side];
      const pole = sub(mix(joints['knee' + side], bounded['knee' + side], kickWeight), hip);
      joints['knee' + side] = ik2(hip, joints['foot' + side].p, B.thigh, B.shin, pole).mid;
      const foot = joints['foot' + side];
      const d = nrm(mix(foot.d, bounded['foot' + side].d, kickWeight));
      foot.d = d;
      foot.u = nrm(ortho(mix(foot.u, bounded['foot' + side].u, kickWeight), d));
    }
  }
  const seatWeight =
    to.phase === 'seiza'
      ? 1
      : to.phase === 'takeoff'
        ? 1 - smooth(progress(u, 0, 0.65))
        : to.phase === 'sit-back'
          ? smooth(u)
          : 0;
  if (seatWeight > 0 || time >= returnStart) {
    for (const [side, sign] of [
      ['L', 1],
      ['R', -1],
    ]) {
      const hip = joints['hip' + side];
      const thigh = nrm(sub(joints['knee' + side], hip));
      const top = nrm(ortho([0, 1, 0], thigh));
      // Lay the entire open palm along the thigh, just above the cloth surface.
      const restWrist = add(add(hip, mul(thigh, 0.12)), mul(top, 0.103));
      const hand = joints['h' + side];
      let wrist = mix(hand.w, restWrist, seatWeight);
      let fingers = nrm(mix(hand.f, thigh, seatWeight));
      let elbowSpread = 0.2;
      if (time >= returnStart) {
        // One uninterrupted settling gesture across every kneeling keyframe.
        // Hands fall beside the hips, open and follow a shallow arc onto thighs.
        const settle = smooth(progress(time, returnStart, seatedAt));
        const seatedThigh = nrm([0, kneeY - seated[1], kneeZ - seated[2]]);
        const seatedTop = nrm(ortho([0, 1, 0], seatedThigh));
        const seatedWrist = add(
          add([sign * B.hipW, 0, 0], mul(seatedThigh, 0.12)),
          mul(seatedTop, 0.103),
        );
        const localWrist = bezier(
          [sign * chamber[0], chamber[1], chamber[2]],
          [sign * 0.245, 0.02, 0.08],
          [sign * 0.11, 0.07, 0.17],
          seatedWrist,
          settle,
        );
        wrist = add(joints.pel, rotY(localWrist, joints.T));
        const localFingers = nrm(
          bezier(rotY(hand.f, -joints.T), [0, -1, 0.1], [0, -0.8, 0.6], seatedThigh, settle),
        );
        fingers = rotY(localFingers, joints.T);
        elbowSpread = 0.3 - settle * 0.1;
      }
      const arm = ik2(joints['sh' + side], wrist, B.upper, B.fore, [sign * elbowSpread, 0, -1]);
      joints['el' + side] = arm.mid;
      joints['h' + side] = {
        ...hand,
        w: arm.end,
        f: fingers,
        t: nrm(ortho(hand.t, fingers)),
        open: time >= returnStart ? time > returnStart + 0.14 : true,
      };
    }
  }
  return { joints, phase: from.phase === 'takeoff' ? 'airborne' : to.phase, practiceTime: time };
}

const stretchEntry = sampleDojoRepetition(4.72).joints;
export function sampleDojoPractice(elapsed) {
  const time =
    ((elapsed % DOJO_PRACTICE_DURATION) + DOJO_PRACTICE_DURATION) % DOJO_PRACTICE_DURATION;
  if (time < DOJO_STRETCH_START) {
    const repetition = Math.floor(time / DOJO_REPETITION_DURATION) + 1;
    return { ...sampleDojoRepetition(time), repetition, mode: 'practice' };
  }
  const stretchTime = time - DOJO_STRETCH_START;
  if (stretchTime < DOJO_STRETCH_DURATION)
    return {
      ...sampleDojoStretch(stretchTime, stretchEntry),
      repetition: 3,
      mode: 'stretch',
      practiceTime: 4.72,
    };
  return {
    ...sampleDojoRepetition(4.72 + stretchTime - DOJO_STRETCH_DURATION, true),
    repetition: 3,
    mode: 'recovery',
  };
}
