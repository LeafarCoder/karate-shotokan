import { H, W, HK } from './poses.js';
import { mirrorHands, ARMS } from './technique-targets.js';
import { heianHands } from './heian-targets.js';

const clone = (pose) => structuredClone(pose);
const mirrored = (arms, side) => (side === 'R' ? { ...arms, ...mirrorHands(arms) } : arms);

// Intermediate landmarks are part of the technique. They are deliberately
// authored independently of the final wrist positions, rather than inferred
// by a straight blend between counted positions.
export function preparationHands(move) {
  const sets = {
    gedan: ARMS.gedanPrep,
    age: ARMS.agePrep,
    shuto: ARMS.shutoPrep,
    uchi: {
      LH: W([-0.16, 0.21, 0.17], [0.6, -0.5, 0.4], [0, 0, -1]),
      RH: W([0.06, 0.5, 0.39], [-0.5, -0.5, 0.2], [1, 0, 0]),
    },
    morote: {
      LH: W([-0.08, 0.265, 0.235], [0.6, -0.5, 0.4], [0, 1, 0]),
      RH: W([-0.22, 0.19, 0.16], [-0.5, -0.5, 0.2], [0, 1, 0]),
    },
    kakiwake: {
      LH: W([-0.035, 0.62, 0.28], [0.6, -0.7, 0.3], [-1, 0, 0]),
      RH: W([0.035, 0.65, 0.41], [-0.6, -0.7, 0.3], [1, 0, 0]),
    },
    'shuto-high': {
      // Allow the tucked rear thumb to pass in front of the jacket.
      LH: W([0.18, 0.04, 0.35], [0.7, -0.5, 0.1], [-1, 0, 0], { open: true }),
      RH: W([-0.18, 0.16, 0.16], [-0.6, -0.5, -0.2], [0, 1, 0], { open: true }),
    },
    osae: {
      LH: W([-0.01, 0.645, 0.29], [0.7, -0.5, 0.3], [-1, 0, 0], { open: true }),
      RH: W([0.01, 0.69, 0.44], [-0.7, -0.5, 0.3], [1, 0, 0], { open: true }),
    },
    uraken: {
      LH: W([0.03, 0.76, 0.16], [0.7, -0.4, 0.1], [0, 0, -1]),
      RH: HK(-1),
    },
  };
  return sets[move.tech] ? { ...mirrored(sets[move.tech], move.active), kihonArms: true } : null;
}

export function stampLift(raw, move) {
  const p = clone(raw),
    side = move.active,
    support = side === 'L' ? 'R' : 'L';
  p.pel[0] = p[support].p[0];
  p.pel[1] = 0.94;
  p[side].p = [p[support].p[0] + (side === 'L' ? 0.13 : -0.13), 0.51, p[support].p[2] + 0.04];
  Object.assign(p, heianHands('koshi'));
  return p;
}

export function jumpPhases(raw) {
  const crouch = clone(raw),
    tuck = clone(raw),
    descent = clone(raw);
  crouch.pel[1] = 0.61;
  tuck.pel[1] = 1.22;
  tuck.L.p = [0.13, 0.9, -0.12];
  tuck.R.p = [-0.13, 0.88, -0.12];
  tuck.LH.p[1] += 0.275;
  tuck.RH.p[1] += 0.135;
  tuck.L.d = tuck.R.d = [0, -0.8, 0.6];
  tuck.L.u = tuck.R.u = [0, 0.6, 0.8];
  tuck.LK = tuck.RK = [0, 0, 1];
  descent.pel[1] = 0.89;
  descent.L.p[1] = 0.33;
  descent.R.p[1] = 0.29;
  return [crouch, tuck, descent];
}

export function wristEscape(raw) {
  const p = clone(raw);
  // The right spear-hand has been caught: turn the wrist and bring it behind
  // the lower back before the left hammer-fist completes the turn.
  p.RH = H([-0.18, 0.16, -0.2], [-0.8, -0.4, -0.5], [0, 1, 0], { open: true });
  p.LH = W([0.04, 0.5, 0.23], [0.6, -0.5, 0.2], [0, 1, 0]);
  p.kihonArms = true;
  return p;
}
