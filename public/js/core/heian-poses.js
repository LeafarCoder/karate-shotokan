import { ft, air, H, W, HK } from './poses.js';
import { mirrorIn } from './kata.js';

const STANCES = {
  zen: { pel: [0, 0.74, 0.1, 0], L: ft(0.13, 0.46), R: ft(-0.13, -0.47, -30) },
  kok: {
    pel: [0, 0.72, -0.16, -35],
    L: ft(0.04, 0.38),
    R: ft(-0.04, -0.4, -90),
    LK: [0, 0, 1],
    RK: [-1, 0, 0.3],
  },
  kiba: {
    pel: [0, 0.72, 0, 0],
    L: ft(0.43, 0),
    R: ft(-0.43, 0),
    LK: [0.65, 0, 1],
    RK: [-0.65, 0, 1],
  },
  closed: { pel: [0, 0.91, 0, 0], L: ft(0.04, 0), R: ft(-0.04, 0) },
  kosa: { pel: [0, 0.73, 0, 0], L: ft(0.04, -0.15, 65), R: ft(-0.06, 0.14, 0) },
  renoji: { pel: [0, 0.85, 0, 0], L: ft(0.06, 0.13), R: ft(-0.06, -0.13, -70) },
};
const hand = (p, open = false) => H(p, [p[0] >= 0 ? 1 : -1, -0.6, 0.2], [0, -1, 0], { open });
const flippedHand = (h) => ({
  ...h,
  p: [-h.p[0], h.p[1], h.p[2]],
  e: [-h.e[0], h.e[1], h.e[2]],
  t: [-h.t[0], h.t[1], h.t[2]],
});
export function heianHands(tech) {
  let LH = HK(1),
    RH = HK(-1);
  switch (tech) {
    case 'haiwan':
    case 'haiwan-open':
      LH = hand([0.26, 0.7, 0.18], tech.endsWith('open'));
      RH = hand([-0.04, 0.82, 0.22], tech.endsWith('open'));
      break;
    case 'tettsui-double':
      LH = hand([0.07, 0.72, 0.38]);
      RH = hand([-0.1, 0.49, 0.3]);
      break;
    case 'zuki':
    case 'grab-zuki':
      LH = hand([0.13, 0.45, 0.5]);
      break;
    case 'shuto':
      LH = hand([0.14, 0.42, 0.44], true);
      RH = hand([-0.02, 0.35, 0.19], true);
      break;
    case 'nukite':
      LH = hand([0.09, 0.45, 0.51], true);
      RH = hand([-0.03, 0.29, 0.34], true);
      break;
    case 'uchi':
      LH = hand([0.18, 0.54, 0.32]);
      break;
    case 'morote':
      LH = hand([0.17, 0.54, 0.31]);
      RH = hand([0.04, 0.36, 0.19]);
      break;
    case 'gedan':
      LH = hand([0.18, 0.02, 0.34]);
      break;
    case 'age':
      LH = hand([0.03, 0.82, 0.3]);
      break;
    case 'uchi-gedan':
      LH = hand([0.18, 0.54, 0.32]);
      RH = hand([-0.18, 0.02, 0.34]);
      break;
    case 'tettsui':
      LH = hand([0.43, 0.45, 0.2]);
      break;
    case 'koshi':
      break;
    case 'stamp-empi':
      LH = hand([0.08, 0.4, 0.08]);
      break;
    case 'uraken':
      LH = hand([0.12, 0.66, 0.4]);
      break;
    case 'back-empi':
      LH = hand([-0.04, 0.7, 0.16]);
      RH = hand([-0.13, 0.27, -0.12]);
      break;
    case 'juji-low':
      LH = hand([-0.03, 0.12, 0.32]);
      RH = hand([0.03, 0.16, 0.32]);
      break;
    case 'juji-high':
      LH = hand([-0.04, 0.8, 0.24], true);
      RH = hand([0.04, 0.76, 0.24], true);
      break;
    case 'chamber':
      LH = hand([-0.12, 0.2, 0.08]);
      RH = hand([-0.17, 0.13, 0.06]);
      break;
    case 'empi':
    case 'empi-palm':
      LH = hand([-0.08, 0.44, 0.28]);
      RH = hand([0.13, 0.42, 0.35], true);
      break;
    case 'shuto-high':
      LH = hand([0.03, 0.8, 0.24], true);
      RH = hand([-0.1, 0.65, 0.38], true);
      break;
    case 'kakiwake':
      LH = hand([0.24, 0.55, 0.26]);
      RH = hand([-0.24, 0.55, 0.26]);
      break;
    case 'hiza':
      LH = hand([0.13, 0.24, 0.31]);
      RH = hand([-0.13, 0.24, 0.31]);
      break;
    case 'mizu':
      LH = hand([0.24, 0.43, 0.12]);
      RH = hand([0.1, 0.4, 0.26]);
      break;
    case 'osae':
      LH = hand([0.05, 0.31, 0.4], true);
      RH = hand([-0.05, 0.31, 0.4], true);
      break;
    case 'gedan-side':
      LH = hand([0.43, 0.02, 0.04]);
      break;
    case 'haishu':
    case 'mikazuki':
      LH = hand([0.42, 0.51, 0.04], true);
      break;
    case 'tsuki-age':
      LH = hand([0.06, 0.82, 0.22]);
      RH = hand([-0.1, 0.4, 0.15]);
      break;
    case 'nagashi-gedan':
      LH = hand([0.16, 0.04, 0.33], true);
      RH = hand([-0.03, 0.8, 0.22], true);
      break;
    case 'manji':
      LH = hand([0.26, 0.72, -0.03]);
      RH = hand([-0.27, 0.02, 0.13]);
      break;
    default:
      LH = hand([0.12, 0.42, 0.28]);
      RH = hand([-0.1, 0.4, 0.25]);
  }
  return { LH, RH };
}
export function rawHeianPose(move, chamber = false) {
  const { tech, front, active } = move;
  let base = STANCES[move.stance] || STANCES.closed;
  if (front === 'R') base = mirrorIn({ ...base, LH: HK(1), RH: HK(-1) });
  let arms = heianHands(tech);
  if (active === 'R') arms = { LH: flippedHand(arms.RH), RH: flippedHand(arms.LH) };
  const pose = { ...base, ...arms, pel: base.pel.slice(), head: 0 };
  if (tech === 'zuki' || tech === 'grab-zuki') pose.pel[3] = 0;
  if (move.travel === 'kick') {
    const sign = active === 'L' ? 1 : -1;
    pose.pel = [0, 0.84, 0, 0];
    const support = ft(-sign * 0.1, 0);
    let target = [sign * 0.1, 0.94, 0.73];
    if (chamber || tech === 'chamber' || tech === 'hiza') target = [sign * 0.1, 0.46, 0.32];
    if (tech === 'mae-high' && !chamber) target = [sign * 0.1, 1.18, 0.64];
    if (tech === 'yoko-uraken') {
      pose.pel[3] = -sign * 90;
      pose.LH = active === 'L' ? W([0, 0.66, 0.5], [1, -0.4, 0], [0, -1, 0]) : HK(1);
      pose.RH = active === 'R' ? W([0, 0.66, 0.5], [-1, -0.4, 0], [0, -1, 0]) : HK(-1);
    }
    const raised = air(target, [0, 0.6, 0.8], [0, 0.8, -0.6]);
    pose.L = active === 'L' ? raised : support;
    pose.R = active === 'R' ? raised : support;
    pose.LK = pose.RK = [0, 0, 1];
    if (tech === 'mikazuki') {
      pose.LH = hand([0.12, 0.52, 0.45], true);
      if (!chamber) {
        raised.p = [sign * 0.1, 1.02, 0.58];
        raised.d = [0, 0, 1];
        raised.u = [0, 1, 0];
      }
    }
  }
  return pose;
}
