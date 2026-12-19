import { air, B, H, W, HK, shoulderOffset } from './poses.js';

const LV = {
  jodan: { rom: 'Jōdan', kj: '上段', kana: 'じょうだん', pt: 'cara e queixo', y: 0.66, z: 0.5 },
  chudan: { rom: 'Chūdan', kj: '中段', kana: 'ちゅうだん', pt: 'plexo solar', y: 0.45, z: 0.52 },
  gedan: { rom: 'Gedan', kj: '下段', kana: 'げだん', pt: 'baixo-ventre', y: 0.14, z: 0.38 },
};
const KAMAE = {
  LH: { ...W([0.13, 0.045, 0.45], [0.15, -1, 0.15], [-1, 0, 0]), lowGuard: true },
  RH: HK(-1),
}; // left gedan-barai, right hikite
const punchR = (lv) => H([0, LV[lv].y, LV[lv].z], [-0.3, -1, 0], [1, 0, 0]);
const punchL = (lv) => H([0, LV[lv].y, LV[lv].z], [0.3, -1, 0], [-1, 0, 0]);

export function punchHands(side, level) {
  return side === 'L' ? { LH: punchL(level), RH: HK(-1) } : { LH: HK(1), RH: punchR(level) };
}

function maeEmpiHands() {
  const protraction = 10;
  const [shoulderX, , shoulderZ] = shoulderOffset(1, protraction);
  const elbowX = 0.2143;
  const elbowZ = shoulderZ + Math.sqrt(B.upper ** 2 - (elbowX - shoulderX) ** 2);
  // Opposing wrist directions on parallel lines. Their perpendicular spacing
  // is the combined thickness of the two tapered sleeves where they meet.
  const sine = 0.07434 / (2 * elbowX);
  const wristX = elbowX - B.fore * Math.sqrt(1 - sine ** 2);
  const wristDepth = B.fore * sine;
  const pole = [0, 0, 1];
  return {
    LH: {
      ...H([wristX, B.shY, elbowZ - wristDepth], pole, [0, 0, -1]),
      shoulderProtraction: protraction,
      gripInset: 0.013,
      fixedAxis: true,
    },
    RH: {
      ...H([-wristX, B.shY, elbowZ + wristDepth], pole, [0, 1, 0], { open: true }),
      palmContact: 1,
      shoulderProtraction: protraction,
      fixedAxis: true,
    },
  };
}

const ARMS = {
  gedanPrep: {
    LH: W([-0.08, 0.62, 0.1], [0.3, -1, 0.5], [0, 0, -1]),
    RH: W([-0.04, 0.16, 0.36], [-0.3, -1, 0], [1, 0, 0]),
  },
  agePrep: {
    RH: W([0.02, 0.64, 0.4], [-0.5, -1, 0], [1, 0, 0]),
    LH: W([-0.12, 0.28, 0.22], [1, -0.5, 0.3], [-1, 0, 0]),
  },
  age: {
    LH: W([0.05, 0.8, 0.34], [1, -0.2, 0.6], [0, -1, 0.3]),
    RH: HK(-1),
  },
  uchi: {
    LH: W([0.18, 0.55, 0.36], [0.3, -1, 0.2], [1, 0, 0]),
    RH: HK(-1),
  },
  shuto: {
    LH: W([0.12, 0.36, 0.45], [0.4, -1, 0], [0, 1, 0], { open: 1 }),
    RH: H([-0.065, 0.305, 0.213], [-1, -0.55, 0.3], [0, 0, 1], { open: 1 }),
  },
  shutoPrep: {
    LH: H([-0.095, 0.64, 0.215], [0.7, -0.9, 1], [0, 0, -1], { open: 1 }),
    RH: H([0.016, 0.32, 0.484], [-1, -1, 0], [1, 0, 0], { open: 1 }),
  },
  maeEmpi: maeEmpiHands(),
  nukite: {
    RH: H([0, 0.45, 0.54], [-0.3, -1, 0], [0, 1, 0], { open: 1, gesture: 'nukite' }),
    LH: H([0.02, 0.3, 0.3], [1, -0.4, -0.3], [0, 0, -1], { open: 1 }),
  },
  oiPrep: {
    LH: W([0.06, 0.42, 0.46], [1, -0.5, 0], [-1, 0, 0]),
    RH: HK(-1),
  },
  jujiHigh: {
    LH: H([-0.04, 0.8, 0.24], [1, -0.4, 0.3], [0.9, 0.4, 0], { open: 1 }),
    RH: H([0.04, 0.78, 0.37], [-1, -0.4, 0.3], [-0.9, 0.4, 0], { open: 1 }),
  },
  jujiLow: {
    LH: H([-0.03, 0.12, 0.32], [1, -0.5, 0], [-1, 0, 0]),
    RH: H([0.03, 0.15, 0.32], [-1, -0.5, 0], [1, 0, 0]),
  },
};
// Airborne ankle offsets from the supporting foot, in the direction of travel.
export function maeFoot(level, chamber, side, support) {
  const [height, reach] = chamber
    ? [0.48, 0.17]
    : {
        chudan: [0.92, 0.75],
        jodan: [1.26, 0.63],
        gedan: [0.52, 0.71],
      }[level];
  const ankle = [support.p[0] + (side === 'L' ? 0.23 : -0.23), height, support.p[2] + reach];
  return chamber
    ? air(ankle, [0, -0.6, 0.8], [0, 0.8, 0.6], 36)
    : air(ankle, [0, 0.7, 0.72], [0, 0.72, -0.7], 68);
}

// Mirror raw authoring vectors before P converts elbow directions into hinge axes.
export function mirrorHands({ LH, RH }) {
  const flip = ([x, y, z]) => [-x, y, z];
  const hand = (h) => ({ ...h, p: flip(h.p), e: flip(h.e), t: flip(h.t) });
  return { LH: hand(RH), RH: hand(LH) };
}

export { LV, KAMAE, punchL, punchR, ARMS };
