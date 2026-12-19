import { poseKick } from './kick-motion.js';
import { solve } from './kinematics.js';
import { legKey, constrainJoints } from './joint-limits.js';
import { add, rotY } from './math.js';
import { FRONT_STANCE as FRONT } from '../data/posture.js';
import { frontStance } from './front-stance.js';
import {
  LV,
  KAMAE,
  punchHands,
  punchL,
  punchR,
  ARMS,
  maeFoot,
  mirrorHands,
} from './technique-targets.js';
import { prepareFrontStancePose } from './posture-motion.js';
import { setHandRollKeys } from './arm-motion.js';
import {
  B,
  SHOMEN,
  LEFT_HANMI,
  ft,
  H,
  W,
  HK,
  YOI,
  OPEN_SIDE,
  GUARD_L,
  GUARD_R,
  P,
} from './poses.js';

/* ================= stances ================= */
const zenL = (zf = FRONT.frontZ, yaw = LEFT_HANMI) => frontStance({ frontZ: zf, torsoYaw: yaw });
const KIBA = {
  pel: [0, 0.72, 0, 0],
  L: ft(0.42, 0, -5),
  R: ft(-0.42, 0, 5),
  LK: [1, 0, 0.5],
  RK: [-1, 0, 0.5],
};
const HACHI = { pel: [0, 0.91, 0, 0], L: ft(0.15, 0, 20), R: ft(-0.15, 0, -20) };
const ST = {
  heisoku: { pel: [0, 0.92, 0, 0], L: ft(0.05, 0, 0), R: ft(-0.05, 0, 0), hands: 'open' },
  musubi: { pel: [0, 0.92, 0, 0], L: ft(0.04, 0, 30), R: ft(-0.04, 0, -30), hands: 'open' },
  heiko: { pel: [0, 0.91, 0, 0], L: ft(0.13, 0, 0), R: ft(-0.13, 0, 0), hands: 'yoi' },
  hachiji: { ...HACHI, hands: 'yoi' },
  zenkutsu: frontStance({ torsoYaw: 0 }),
  kokutsu: {
    pel: [0, 0.72, -0.16, LEFT_HANMI],
    L: ft(0.04, 0.38, 0),
    R: ft(-0.04, -0.4, -90),
    RK: [-1, 0, 0.3],
    LK: [0, 0, 1],
  },
  kiba: { ...KIBA },
  neko: {
    pel: [-0.02, 0.76, -0.08, -40],
    L: ft(0.04, 0.26, 0, { y: 0.16, pitch: 35 }),
    R: ft(-0.06, -0.12, -40),
    LK: [-0.2, 0, 1],
    RK: [-0.6, 0, 1],
  },
  sanchin: {
    pel: [0, 0.84, 0, 0],
    L: ft(0.12, 0.15, -20),
    R: ft(-0.12, -0.15, 20),
    LK: [-0.4, 0, 1],
    RK: [0.4, 0, 1],
  },
  fudo: {
    pel: [0, 0.7, 0, -30],
    L: ft(0.12, 0.42, -5),
    R: ft(-0.12, -0.45, -45),
    LK: [0.5, 0, 1],
    RK: [-1, 0, 0.6],
  },
  hangetsu: {
    pel: [0, 0.78, 0, 0],
    L: ft(0.18, 0.28, -25),
    R: ft(-0.18, -0.28, 25),
    LK: [-0.5, 0, 1],
    RK: [0.5, 0, 1],
  },
};
const F = (p, t, h, o = {}) => ({ p, t, h, e: o.e || 'io', kime: !!o.kime });
// With a straight arm the elbow axis is undefined; borrow it from the nearest bent keyframe so it never flips.
function fixAxes(fr) {
  const returnsToStart = fr[0].p === fr.at(-1).p;
  fr = fr.map((f) => ({ ...f, p: { ...f.p, LH: { ...f.p.LH }, RH: { ...f.p.RH } } }));
  for (const k of ['LH', 'RH']) {
    const bent = fr.map((f, i) => (f.p[k].straight ? -1 : i)).filter((i) => i >= 0);
    if (!bent.length) continue;
    fr.forEach((f, i) => {
      if (!f.p[k].straight || f.p[k].fixedAxis || f.p.frontStance) return;
      let best = bent[0];
      for (const b of bent)
        if (
          Math.abs(b - i) < Math.abs(best - i) ||
          (Math.abs(b - i) === Math.abs(best - i) && b < i)
        )
          best = b;
      f.p[k].e = fr[best].p[k].e;
    });
  }
  // A repeated opening pose must use the same bend direction on both sides
  // of the loop, even if its nearest bent keyframes are different.
  if (returnsToStart) fr.at(-1).p = fr[0].p;
  return fr;
}
function getSeq(id, cat, lv) {
  const postures = new Map();
  const authored = cat === 'dachi' ? stanceSeq(id) : SEQ[id](lv);
  const frames = fixAxes(
    authored.map((f) => {
      if (!postures.has(f.p)) postures.set(f.p, prepareFrontStancePose(f.p));
      return { ...f, p: postures.get(f.p) };
    }),
  );
  // Blend rotations, including the roll around the forearm. Blending
  // opposite thumb vectors through zero can flip the palm in one frame.
  if (cat === 'dachi' || ['choku', 'age_uke', 'shuto_uchi', 'shuto_uke', 'uraken'].includes(id)) {
    for (const frame of frames) frame.jointArms = true;
  } else {
    for (const { p } of frames) setHandRollKeys(p);
  }
  if (['choku', 'gyaku', 'oi', 'age', 'ura'].includes(id)) {
    for (const frame of frames) frame.closeChamber = true;
  }
  return frames;
}

function stanceSeq(key) {
  const s = ST[key];
  const hands =
    s.hands === 'open'
      ? { LH: OPEN_SIDE(1), RH: OPEN_SIDE(-1) }
      : s.hands === 'yoi'
        ? { LH: YOI(1), RH: YOI(-1) }
        : { LH: HK(1), RH: HK(-1) };
  const fin = P({ ...s, ...hands, label: 'Posição final' });
  if (key === 'kiba') {
    const st = P({ ...HACHI, LH: YOI(1), RH: YOI(-1), label: 'Shizentai' });
    const mid = P({
      pel: [0.14, 0.82, 0, 0],
      L: ft(0.42, 0, -5),
      R: ft(-0.15, 0, -20),
      LK: [1, 0, 0.5],
      LH: HK(1),
      RH: HK(-1),
      label: 'Passo para o lado',
    });
    return [
      F(st, 0, 0.5),
      F(mid, 0.45, 0),
      F(fin, 0.45, 1.6, { kime: 1 }),
      F(mid, 0.45, 0),
      F(st, 0.45, 0),
    ];
  }
  let st;
  if (key === 'hachiji')
    st = P({ ...ST.musubi, LH: OPEN_SIDE(1), RH: OPEN_SIDE(-1), label: 'Musubi-dachi' });
  else if (['heisoku', 'musubi', 'heiko'].includes(key))
    st = P({ ...HACHI, LH: YOI(1), RH: YOI(-1), label: 'Shizentai' });
  else {
    const z = s.R.p[2];
    st = P({
      pel: [0, 0.91, z, 0],
      L: ft(0.15, z, 20),
      R: ft(-0.15, z, -20),
      LH: YOI(1),
      RH: YOI(-1),
      label: 'Shizentai',
    });
  }
  return [F(st, 0, 0.6), F(fin, 0.6, 1.8, { kime: 1 }), F(st, 0.6, 0)];
}

/* ================= technique sequences ================= */
const SEQ = {
  choku(lv) {
    const A = P({ ...HACHI, ...punchHands('L', lv), label: 'Hidari: kime' });
    const Bp = P({ ...HACHI, ...punchHands('R', lv), label: 'Migi: kime' });
    return [F(A, 0, 0.55), F(Bp, 0.4, 0.55, { kime: 1 }), F(A, 0.4, 0)];
  },
  oi(lv) {
    const A = P({ ...zenL(0), ...KAMAE, label: 'Kamae' });
    const M = P({
      pel: [0, 0.74, 0, -20],
      L: ft(0.13, 0, 0),
      R: ft(-0.03, 0, 0),
      ...ARMS.oiPrep,
      label: 'Passo em meia-lua',
    });
    const K = P({
      ...frontStance({ front: 'R', frontZ: FRONT.frontZ - FRONT.rearZ, torsoYaw: SHOMEN }),
      ...punchHands('R', lv),
      label: 'Kime',
    });
    return [
      F(A, 0, 0.6),
      F(M, 0.38, 0),
      F(K, 0.3, 0.9, { e: 'out', kime: 1 }),
      F(M, 0.5, 0),
      F(A, 0.45, 0.1),
    ];
  },
  gyaku(lv) {
    const z = zenL();
    const A = P({ ...z, ...KAMAE, label: 'Kamae' });
    const K = P({ ...zenL(undefined, SHOMEN), ...punchHands('R', lv), label: 'Kime' });
    return [F(A, 0, 0.7), F(K, 0.32, 0.9, { e: 'out', kime: 1 }), F(A, 0.7, 0)];
  },
  kizami(lv) {
    const st = { L: ft(0.12, 0.3, -5), R: ft(-0.12, -0.45, -35) };
    const A = P({
      ...st,
      pel: [0, 0.76, 0, -50],
      LH: H([0.1, 0.6, 0.32], [0.4, -1, 0], [0, 1, 0]),
      RH: H([-0.06, 0.42, 0.22], [-0.6, -1, 0], [0, 1, 0]),
      label: 'Kamae',
    });
    const K = P({
      ...st,
      pel: [0, 0.76, 0.06, -65],
      LH: W([0.03, LV[lv].y, LV[lv].z + 0.18], [0.3, -1, 0], [-1, 0, 0]),
      RH: H([-0.06, 0.42, 0.22], [-0.6, -1, 0], [0, 1, 0]),
      label: 'Kime',
    });
    return [F(A, 0, 0.7), F(K, 0.2, 0.45, { e: 'out', kime: 1 }), F(A, 0.35, 0)];
  },
  age() {
    const z = zenL();
    const A = P({ ...z, ...KAMAE, label: 'Kamae' });
    const K = P({
      ...zenL(undefined, SHOMEN),
      LH: HK(1),
      RH: H([0, 0.62, 0.4], [-0.2, -1, 0.4], [1, 0.3, 0]),
      label: 'Kime',
    });
    return [F(A, 0, 0.7), F(K, 0.32, 0.9, { e: 'out', kime: 1 }), F(A, 0.7, 0)];
  },
  ura() {
    const st = { pel: [0, 0.88, 0, 0], L: ft(0.13, 0, 0), R: ft(-0.13, 0, 0) };
    const A = P({ ...st, LH: HK(1), RH: HK(-1), label: 'Hikite' });
    const K = P({
      ...st,
      LH: HK(1),
      RH: H([-0.02, 0.38, 0.34], [-0.4, -1, 0], [-1, 0, 0]),
      label: 'Kime',
    });
    return [F(A, 0, 0.6), F(K, 0.24, 0.8, { e: 'out', kime: 1 }), F(A, 0.5, 0)];
  },
  uraken() {
    const A = P({
      ...KIBA,
      head: -90,
      LH: HK(1),
      RH: H([0.12, 0.4, 0.14], [-0.2, -0.4, 1], [0, 1, 0]),
      label: 'Preparação',
    });
    const K = P({
      ...KIBA,
      head: -90,
      LH: HK(1),
      RH: H([-0.72, 0.66, 0.06], [0, -1, -0.2], [0, 1, 0]),
      label: 'Kime',
    });
    return [F(A, 0, 0.7), F(K, 0.18, 0.35, { e: 'out', kime: 1 }), F(A, 0.35, 0)];
  },
  shuto_uchi() {
    const A = P({
      ...KIBA,
      head: -90,
      LH: HK(1),
      RH: H([0.1, 0.64, 0.1], [-0.3, -0.6, 1], [0, 0, -1], { open: 1 }),
      label: 'Preparação',
    });
    const K = P({
      ...KIBA,
      head: -90,
      LH: HK(1),
      RH: H([-0.72, 0.62, 0.12], [0, -1, -0.3], [0, 0, 1], { open: 1 }),
      label: 'Kime',
    });
    return [F(A, 0, 0.7), F(K, 0.24, 0.7, { e: 'out', kime: 1 }), F(A, 0.5, 0)];
  },
  empi() {
    const z = zenL();
    const A = P({ ...z, ...KAMAE, label: 'Kamae' });
    const K = P({
      ...zenL(undefined, SHOMEN),
      ...mirrorHands(ARMS.maeEmpi),
      label: 'Kime',
    });
    return [F(A, 0, 0.7), F(K, 0.28, 0.8, { e: 'out', kime: 1 }), F(A, 0.6, 0)];
  },
  nukite() {
    const z = zenL();
    const A = P({ ...z, ...KAMAE, label: 'Kamae' });
    const K = P({
      ...zenL(undefined, SHOMEN),
      ...ARMS.nukite,
      label: 'Kime',
    });
    return [F(A, 0, 0.7), F(K, 0.3, 0.9, { e: 'out', kime: 1 }), F(A, 0.7, 0)];
  },
  gedan_barai() {
    const z = zenL();
    const K = P({ ...z, ...KAMAE, label: 'Kamae' });
    const A = P({
      ...zenL(undefined, -10),
      ...ARMS.gedanPrep,
      label: 'Preparação',
    });
    const Kk = { ...K, label: 'Kime' };
    return [F(K, 0, 0.5), F(A, 0.5, 0.12), F(Kk, 0.3, 1, { e: 'out', kime: 1 })];
  },
  age_uke() {
    const z = zenL();
    const K0 = P({ ...z, ...KAMAE, label: 'Kamae' });
    const A = P({
      ...zenL(undefined, -15),
      ...ARMS.agePrep,
      label: 'Braços cruzam',
    });
    const K = P({
      ...zenL(undefined, LEFT_HANMI),
      ...ARMS.age,
      label: 'Kime',
    });
    return [
      F(K0, 0, 0.5),
      F(A, 0.45, 0.08),
      F(K, 0.26, 0.72, { e: 'out', kime: 1 }),
      F(K0, 0.82, 0),
    ];
  },
  soto_uke() {
    const z = zenL();
    const K0 = P({ ...z, ...KAMAE, label: 'Kamae' });
    const A = P({
      ...zenL(undefined, -10),
      LH: W([0.34, 0.62, -0.04], [1, -1, 0], [0, 0, 1]),
      RH: W([0, 0.45, 0.5], [-0.3, -1, 0], [1, 0, 0]),
      label: 'Preparação',
    });
    const K = P({
      ...z,
      LH: W([0.16, 0.55, 0.36], [0.3, -1, 0.2], [1, 0, 0]),
      RH: HK(-1),
      label: 'Kime',
    });
    return [F(K0, 0, 0.5), F(A, 0.45, 0.12), F(K, 0.3, 1, { e: 'out', kime: 1 }), F(K0, 0.6, 0)];
  },
  uchi_uke() {
    const z = zenL();
    const K0 = P({ ...z, ...KAMAE, label: 'Kamae' });
    const A = P({
      ...zenL(undefined, -10),
      LH: W([-0.18, 0.16, 0.18], [1, -0.3, 0.5], [0, 0, 1]),
      RH: W([0, 0.45, 0.5], [-0.3, -1, 0], [1, 0, 0]),
      label: 'Preparação',
    });
    const K = P({
      ...z,
      ...ARMS.uchi,
      label: 'Kime',
    });
    return [F(K0, 0, 0.5), F(A, 0.45, 0.12), F(K, 0.3, 1, { e: 'out', kime: 1 }), F(K0, 0.6, 0)];
  },
  shuto_uke() {
    const s = ST.kokutsu;
    const K = P({
      ...s,
      ...ARMS.shuto,
      label: 'Posição final',
    });
    const A = P({
      ...s,
      pel: [0, 0.72, -0.16, -25],
      ...ARMS.shutoPrep,
      label: 'Preparação',
    });
    return [
      F(K, 0, 0.5),
      F(A, 0.5, 0.12),
      F({ ...K, label: 'Kime' }, 0.3, 1, { e: 'out', kime: 1 }),
    ];
  },
  juji_uke(lv) {
    const z = zenL(undefined, 0);
    const A = P({ ...z, LH: HK(1), RH: HK(-1), label: 'Hikite' });
    const K = P({ ...z, ...(lv === 'jodan' ? ARMS.jujiHigh : ARMS.jujiLow), label: 'Kime' });
    return [F(A, 0, 0.6), F(K, 0.3, 1, { e: 'out', kime: 1 }), F(A, 0.6, 0)];
  },
  mae(lv) {
    const R0 = P({ ...zenL(), ...KAMAE, label: 'Kamae' });
    const support = R0.L;
    const high = lv === 'jodan';
    // Rise over the planted leg before extending. Give the raised thigh room
    // in front of the pelvis so the hip limit never forces a sideways swivel.
    const balance = {
      pel: [support.p[0] - B.hipW, high ? 0.96 : 0.94, support.p[2] - (high ? 0.15 : 0.08), SHOMEN],
      L: support,
      LA: [1, 0, 0],
      RA: [1, 0, 0],
      ...KAMAE,
    };
    const C = P({
      ...balance,
      pelvicTilt: [0, 0, high ? -0.26 : 0],
      lean: [0, 0, high ? -0.035 : 0],
      R: maeFoot(lv, true, 'R', support),
      label: 'Joelho em cima',
    });
    const E = P({
      ...balance,
      pelvicTilt: [0, 0, high ? -0.5 : 0],
      lean: [0, 0, high ? -0.08 : 0],
      R: maeFoot(lv, false, 'R', support),
      label: 'Kime',
    });
    // The guard follows the shoulders as the torso leans back on the high kick.
    for (const pose of [C, E]) {
      pose.LH = { ...R0.LH, p: add(R0.LH.p, pose.lean) };
      pose.RH = { ...pose.RH, p: add(pose.RH.p, pose.lean) };
    }
    return [
      F(R0, 0, 0.5),
      F(C, 0.28, 0),
      F(E, 0.16, 0.2, { e: 'out', kime: 1 }),
      F({ ...C, label: 'Hiki-ashi (recolher)' }, 0.2, 0),
      F({ ...R0, label: 'Pousar' }, 0.4, 0),
    ];
  },
  mawashi(lv) {
    const high = lv === 'jodan';
    const start = P({ ...zenL(), ...KAMAE, label: 'Kamae' });
    const pivot = (yaw) => ft(start.L.p[0], start.L.p[2], yaw);
    const chamber = kickPose(
      {
        pel: [0.09, 0.93, 0.4, 45],
        pelvicTilt: [0.18, 0, -0.43],
        lean: [0.035, -0.01, -0.07],
        L: pivot(55),
        LH: GUARD_L,
        RH: GUARD_R,
        label: 'Joelho ao lado',
      },
      [51, 42, 26, 111, 0, -27, 0],
    );
    const strike = kickPose(
      {
        pel: [0.125, 1.01, 0.415, 73],
        pelvicTilt: [0, 0, high ? -1.57 : -0.92],
        lean: [0.065, -0.055, high ? -0.26 : -0.175],
        L: pivot(105),
        LH: GUARD_L,
        RH: GUARD_R,
        label: 'Kime',
      },
      [17, 44, 5, 16, 0, -45, 0],
    );
    return kickSequence(start, chamber, strike, 0.32, 0.2, 0.35, 0.23, 0.45);
  },
  keage(lv) {
    return sideSnap(lv);
  },
  kekomi(lv) {
    return sideThrust(lv);
  },
  ushiro(lv) {
    const high = lv === 'jodan';
    const start = P({ ...zenL(), ...KAMAE, label: 'Kamae' });
    const pivot = (yaw) => ft(start.L.p[0], start.L.p[2], yaw);
    const chamber = kickPose(
      {
        pel: [0.23, 0.91, 0.42, -180],
        head: -260,
        L: pivot(-140),
        LH: GUARD_L,
        RH: GUARD_R,
        label: 'Rodar e olhar',
      },
      [63, 7, 0, 122, 0, -12, 0],
    );
    const strike = kickPose(
      {
        pel: [0.23, 0.94, 0.42, -180],
        head: -260,
        pelvicTilt: [0, 0, high ? -2.8 : -1.38],
        lean: [0, high ? -0.17 : -0.09, high ? -0.39 : -0.28],
        L: pivot(-165),
        LH: GUARD_L,
        RH: GUARD_R,
        label: 'Kime',
      },
      [-28, 0, 0, 16, 0, 9, 0],
    );
    return kickSequence(start, chamber, strike, 0.45, 0.25, 0.4, 0.29, 0.55);
  },
};

// Hip flexion, abduction and rotation, knee bend, shin rotation,
// ankle pitch and roll, all in degrees in the moving pelvis frame.
function kickPose(body, key) {
  const pose = P({ ...body, R: ft(0, 0) });

  return poseKick(pose, 'R', key);
}
function kickSequence(start, chamber, strike, lift, extend, hold, fold, land) {
  const entry = legKey(constrainJoints(solve(start)), 'R');
  poseKick(start, 'R', entry);
  return [
    F(start, 0, 0.5),
    F(chamber, lift, 0),
    F(strike, extend, hold, { kime: 1 }),
    F({ ...chamber, label: 'Hiki-ashi (recolher)' }, fold, 0),
    F({ ...start, label: 'Pousar' }, land, 0),
  ];
}

function sideSnap(lv) {
  const high = lv === 'jodan';
  const start = P({ ...KIBA, head: -80, LH: HK(1), RH: HK(-1), label: 'Kiba-dachi' });
  const guard = { head: -80, LH: HK(1), RH: HK(-1, 0.3) };
  const chamber = kickPose(
    {
      ...guard,
      pel: [0.32, 0.92, 0, 5],
      pelvicTilt: [0.27, 0, 0],
      lean: [0.075, 0, 0],
      L: ft(0.42, 0, 35),
      label: 'Joelho em cima',
    },
    [71, 31, 5, 132, -12, 0, 4],
  );
  const strike = kickPose(
    {
      ...guard,
      pel: [0.425, 1.01, 0, 10],
      pelvicTilt: [high ? 1.52 : 0.9, 0, 0],
      lean: [high ? 0.27 : 0.18, -0.055, 0],
      L: ft(0.42, 0, 70),
      label: 'Kime (estalo)',
    },
    [37, 44, 0, 29, 0, -12, 8],
  );
  return kickSequence(start, chamber, strike, 0.34, 0.18, 0.12, 0.19, 0.4);
}

function sideThrust(lv) {
  const high = lv === 'jodan';
  // Start with the knees already tracking inside the hip limits. Otherwise
  // the solver has to swivel the support thigh during the weight transfer.
  const start = P({
    ...KIBA,
    L: ft(0.42, 0, 3),
    R: ft(-0.42, 0, -3),
    LK: [0.95, 0, 1],
    RK: [-0.95, 0, 1],
    head: -80,
    LH: HK(1),
    RH: HK(-1),
    label: 'Kiba-dachi',
  });
  const guard = { head: -80, LH: HK(1), RH: HK(-1, 0.3) };
  const chamber = kickPose(
    {
      ...guard,
      pel: [0.375, 1, -0.065, 14],
      cy: -14,
      pelvicTilt: [0.55, 0, -0.19],
      lean: [0.1, 0, 0],
      L: ft(0.42, 0, 53),
      LA: rotY([1, 0, 0], 47),
      label: 'Joelho em cima',
    },
    [74, 37, -1, 122, -15, 11, 7],
  );
  // Turn the pelvis under the guard. Keep the planted knee's hinge distinct
  // from toe yaw so the pivot continues through extension at either height.
  const strike = kickPose(
    {
      ...guard,
      pel: high ? [0.407, 1.03, -0.046, 24] : [0.416, 1.025, -0.007, 17],
      cy: high ? -24 : -17,
      pelvicTilt: high ? [1.71, 0, 0.2] : [0.98, 0, -0.04],
      lean: [high ? 0.29 : 0.19, -0.055, 0],
      L: ft(0.42, 0, 70),
      LA: rotY([1, 0, 0], high ? 55 : 60),
      label: 'Kime (empurrar)',
    },
    high ? [2, 43, -13, 14, 5, 10, 9] : [0, 43, -8, 14, -1, 10, 9],
  );
  // Keep the knee high while the heel drives out. Retrace the same arc
  // during hiki-ashi, with no sudden stop at the chamber or impact.
  strike.R.kickArc = [17, 4, 20, 18, -12, 7.5, 0];
  const frames = kickSequence(start, chamber, strike, 0.43, 0.3, 0.35, 0.32, 0.43);
  // Release the loaded ankle pitch as the foot leaves the floor, before
  // the unloaded dorsiflexion limit takes effect. Offsets are midpoint degrees.
  start.R.kickArc = [0, 0, 0, 0, 0, -13, 0];
  for (const frame of frames.slice(1)) frame.dynamics = { kind: 'flow' };
  return frames;
}

export { LV, zenL, KAMAE, KIBA, HACHI, ST, F, fixAxes, getSeq, stanceSeq, punchR, punchL, SEQ };
