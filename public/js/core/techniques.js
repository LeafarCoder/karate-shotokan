import { setHandRollKeys } from './arm-motion.js';
import {
  SHOMEN,
  LEFT_HANMI,
  ft,
  air,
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
const LV = {
  jodan: { rom: 'Jōdan', kj: '上段', kana: 'じょうだん', pt: 'cara e queixo', y: 0.66, z: 0.5 },
  chudan: { rom: 'Chūdan', kj: '中段', kana: 'ちゅうだん', pt: 'plexo solar', y: 0.45, z: 0.52 },
  gedan: { rom: 'Gedan', kj: '下段', kana: 'げだん', pt: 'baixo-ventre', y: 0.14, z: 0.38 },
};
const zenL = (zf = 0.45, yaw = LEFT_HANMI) => ({
  pel: [0, 0.74, zf - 0.35, yaw],
  L: ft(0.13, zf, 0),
  R: ft(-0.13, zf - 0.93, -30),
});
const KAMAE = {
  LH: { ...W([0.15, 0.1, 0.36], [1, -0.3, -0.4], [-1, 0, 0]), lowGuard: true },
  RH: HK(-1),
}; // left gedan-barai, right hikite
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
  zenkutsu: { pel: [0, 0.74, 0.1, 0], L: ft(0.13, 0.45, 0), R: ft(-0.13, -0.48, -30) },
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
      if (!f.p[k].straight) return;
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
  const frames = fixAxes(cat === 'dachi' ? stanceSeq(id) : SEQ[id](lv));
  if (id === 'gyaku') {
    for (const { p } of frames) setHandRollKeys(p);
  }
  if (id === 'choku' || id === 'age_uke' || id === 'shuto_uchi') {
    for (const frame of frames) frame.jointArms = true;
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
const punchR = (lv) => H([0, LV[lv].y, LV[lv].z], [-0.3, -1, 0], [1, 0, 0]);
const punchL = (lv) => H([0, LV[lv].y, LV[lv].z], [0.3, -1, 0], [-1, 0, 0]);

const SEQ = {
  choku(lv) {
    const A = P({ ...HACHI, LH: punchL(lv), RH: HK(-1), label: 'Hidari: kime' });
    const Bp = P({ ...HACHI, RH: punchR(lv), LH: HK(1), label: 'Migi: kime' });
    return [F(A, 0, 0.55), F(Bp, 0.4, 0.55, { kime: 1 }), F(A, 0.4, 0)];
  },
  oi(lv) {
    const A = P({ ...zenL(0), ...KAMAE, label: 'Kamae' });
    const M = P({
      pel: [0, 0.74, 0, -20],
      L: ft(0.13, 0, 0),
      R: ft(-0.03, 0, 0),
      LH: W([0.06, 0.42, 0.46], [1, -0.5, 0], [-1, 0, 0]),
      RH: HK(-1),
      label: 'Passo em meia-lua',
    });
    const K = P({
      pel: [0, 0.74, 0.52, SHOMEN],
      L: ft(0.13, 0, 30),
      R: ft(-0.13, 0.87, 0),
      LH: HK(1),
      RH: punchR(lv),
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
    const K = P({ ...z, pel: [0, 0.74, 0.12, SHOMEN], LH: HK(1), RH: punchR(lv), label: 'Kime' });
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
      ...z,
      pel: [0, 0.74, 0.12, SHOMEN],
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
      ...z,
      pel: [0, 0.74, 0.14, SHOMEN],
      LH: HK(1),
      RH: H([0, 0.54, 0.16], [0, 0, 1], [1, 0, 0]),
      label: 'Kime',
    });
    return [F(A, 0, 0.7), F(K, 0.28, 0.8, { e: 'out', kime: 1 }), F(A, 0.6, 0)];
  },
  nukite() {
    const z = zenL();
    const A = P({ ...z, ...KAMAE, label: 'Kamae' });
    const K = P({
      ...z,
      pel: [0, 0.74, 0.12, SHOMEN],
      RH: H([0, 0.45, 0.54], [-0.3, -1, 0], [0, 1, 0], { open: 1 }),
      LH: H([0.02, 0.3, 0.3], [1, -0.4, -0.3], [0, 0, -1], { open: 1 }),
      label: 'Kime',
    });
    return [F(A, 0, 0.7), F(K, 0.3, 0.9, { e: 'out', kime: 1 }), F(A, 0.7, 0)];
  },
  gedan_barai() {
    const z = zenL();
    const K = P({ ...z, ...KAMAE, label: 'Kamae' });
    const A = P({
      ...z,
      pel: [0, 0.74, 0.1, -10],
      LH: W([-0.08, 0.62, 0.1], [0.3, -1, 0.5], [0, 0, -1]),
      RH: W([-0.04, 0.16, 0.36], [-0.3, -1, 0], [1, 0, 0]),
      label: 'Preparação',
    });
    const Kk = { ...K, label: 'Kime' };
    return [F(K, 0, 0.5), F(A, 0.5, 0.12), F(Kk, 0.3, 1, { e: 'out', kime: 1 })];
  },
  age_uke() {
    const z = zenL();
    const K0 = P({ ...z, ...KAMAE, label: 'Kamae' });
    const A = P({
      ...z,
      pel: [0, 0.74, 0.1, -15],
      RH: W([0.02, 0.64, 0.4], [-0.5, -1, 0], [1, 0, 0]),
      LH: W([-0.12, 0.28, 0.22], [1, -0.5, 0.3], [-1, 0, 0]),
      label: 'Braços cruzam',
    });
    const K = P({
      ...z,
      pel: [0, 0.74, 0.1, LEFT_HANMI],
      LH: W([0.05, 0.8, 0.34], [1, -0.2, 0.6], [0, -1, 0.3]),
      RH: HK(-1),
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
      ...z,
      pel: [0, 0.74, 0.1, -10],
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
      ...z,
      pel: [0, 0.74, 0.1, -10],
      LH: W([-0.18, 0.16, 0.18], [1, -0.3, 0.5], [0, 0, 1]),
      RH: W([0, 0.45, 0.5], [-0.3, -1, 0], [1, 0, 0]),
      label: 'Preparação',
    });
    const K = P({
      ...z,
      LH: W([0.18, 0.55, 0.36], [0.3, -1, 0.2], [1, 0, 0]),
      RH: HK(-1),
      label: 'Kime',
    });
    return [F(K0, 0, 0.5), F(A, 0.45, 0.12), F(K, 0.3, 1, { e: 'out', kime: 1 }), F(K0, 0.6, 0)];
  },
  shuto_uke() {
    const s = ST.kokutsu;
    const K = P({
      ...s,
      LH: W([0.12, 0.36, 0.45], [0.4, -1, 0], [-1, 0, 0], { open: 1 }),
      RH: W([-0.02, 0.36, 0.16], [-1, -0.3, -0.3], [0, 0, 1], { open: 1 }),
      label: 'Posição final',
    });
    const A = P({
      ...s,
      pel: [0, 0.72, -0.16, -25],
      LH: W([-0.08, 0.64, 0.08], [0.3, -1, 0.5], [0, 0, -1], { open: 1 }),
      RH: W([0.02, 0.4, 0.44], [-0.3, -1, 0], [1, 0, 0], { open: 1 }),
      label: 'Preparação',
    });
    return [
      F(K, 0, 0.5),
      F(A, 0.5, 0.12),
      F({ ...K, label: 'Kime' }, 0.3, 1, { e: 'out', kime: 1 }),
    ];
  },
  juji_uke(lv) {
    const z = zenL(0.45, 0);
    const A = P({ ...z, LH: HK(1), RH: HK(-1), label: 'Hikite' });
    const K =
      lv === 'jodan'
        ? P({
            ...z,
            LH: H([-0.04, 0.8, 0.24], [1, -0.4, 0.3], [0.9, 0.4, 0], { open: 1 }),
            RH: H([0.04, 0.78, 0.24], [-1, -0.4, 0.3], [-0.9, 0.4, 0], { open: 1 }),
            label: 'Kime',
          })
        : P({
            ...z,
            LH: H([-0.03, 0.12, 0.32], [1, -0.5, 0], [-1, 0, 0]),
            RH: H([0.03, 0.15, 0.32], [-1, -0.5, 0], [1, 0, 0]),
            label: 'Kime',
          });
    return [F(A, 0, 0.6), F(K, 0.3, 1, { e: 'out', kime: 1 }), F(A, 0.6, 0)];
  },
  mae(lv) {
    const R0 = P({ ...zenL(), ...KAMAE, label: 'Kamae' });
    const C = P({
      pel: [0.04, 0.8, 0.36, -20],
      L: ft(0.13, 0.45, 0),
      R: air([-0.1, 0.48, 0.62], [0, -0.6, 0.8], [0, 0.8, 0.6], 36),
      RA: [1, 0, 0],
      ...KAMAE,
      label: 'Joelho em cima',
    });
    const pos = { chudan: [-0.1, 0.92, 1.2], jodan: [-0.1, 1.26, 1.08], gedan: [-0.1, 0.52, 1.16] }[
      lv
    ];
    const E = P({
      pel: [0.04, 0.8, 0.4, SHOMEN],
      L: ft(0.13, 0.45, 0),
      R: air(pos, [0, 0.7, 0.72], [0, 0.72, -0.7], 68),
      RA: [1, 0, 0],
      ...KAMAE,
      label: 'Kime',
    });
    // Carry the resting arm with the torso as the hips turn. Its initial
    // world-space target belongs to the opening stance only.
    C.LH = E.LH = R0.LH;
    return [
      F(R0, 0, 0.5),
      F(C, 0.28, 0),
      F(E, 0.16, 0.2, { e: 'out', kime: 1 }),
      F({ ...C, label: 'Hiki-ashi (recolher)' }, 0.2, 0),
      F({ ...R0, label: 'Pousar' }, 0.4, 0),
    ];
  },
  mawashi(lv) {
    const R0 = P({ ...zenL(), ...KAMAE, label: 'Kamae' });
    const C = P({
      pel: [0.08, 0.82, 0.36, 45],
      L: ft(0.13, 0.45, 45),
      R: air([-0.5, 0.78, 0.4], [-0.53, -0.21, -0.82], [0.84, 0, -0.54]),
      RK: [0, 0.25, 1],
      LH: GUARD_L,
      RH: GUARD_R,
      label: 'Joelho ao lado',
    });
    const pos = { chudan: [0.05, 0.95, 1.25], jodan: [0.05, 1.32, 1.15] }[lv];
    const E = P({
      pel: [0.1, 0.84, 0.35, 80],
      lean: [0.05, -0.02, -0.04],
      L: ft(0.13, 0.45, 100),
      R: air(pos, [0, 0, 1], [1, 0, 0]),
      RK: [1, 0.3, 0],
      LH: GUARD_L,
      RH: GUARD_R,
      label: 'Kime',
    });
    return [
      F(R0, 0, 0.5),
      F(C, 0.32, 0),
      F(E, 0.16, 0.35, { e: 'out', kime: 1 }),
      F({ ...C, label: 'Hiki-ashi (recolher)' }, 0.2, 0),
      F({ ...R0, label: 'Pousar' }, 0.45, 0),
    ];
  },
  keage(lv) {
    const K0 = P({ ...KIBA, head: -90, LH: HK(1), RH: HK(-1), label: 'Kiba-dachi' });
    const C = P({
      pel: [0.3, 0.8, 0, 15],
      head: -80,
      L: ft(0.42, 0, 30),
      R: air([0.1, 0.5, 0.06], [0, -0.4, 1], [1, 0, 0]),
      LK: [1, 0, 0.4],
      RK: [-0.3, 0.5, 1],
      LH: HK(1),
      RH: HK(-1, 0.3),
      label: 'Joelho em cima',
    });
    const pos = { chudan: [-0.56, 0.94, 0.1], jodan: [-0.46, 1.28, 0.1] }[lv];
    const E = P({
      pel: [0.3, 0.8, 0, 20],
      lean: [0.1, -0.03, 0],
      head: -80,
      L: ft(0.42, 0, 55),
      R: air(pos, [0, -0.2, 1], [1, 0, 0]),
      RK: [0, 0, 1],
      LK: [1, 0, 0.4],
      LH: HK(1),
      RH: HK(-1, 0.3),
      label: 'Kime (estalo)',
    });
    return [
      F(K0, 0, 0.5),
      F(C, 0.32, 0),
      F(E, 0.14, 0.12, { e: 'out', kime: 1 }),
      F({ ...C, label: 'Hiki-ashi (recolher)' }, 0.16, 0),
      F({ ...K0, label: 'Pousar' }, 0.4, 0),
    ];
  },
  kekomi(lv) {
    const K0 = P({ ...KIBA, head: -90, LH: HK(1), RH: HK(-1), label: 'Kiba-dachi' });
    const C = P({
      pel: [0.3, 0.8, 0, 15],
      head: -80,
      L: ft(0.42, 0, 30),
      R: air([0.1, 0.5, 0.06], [0, -0.4, 1], [1, 0, 0]),
      LK: [1, 0, 0.4],
      RK: [-0.3, 0.5, 1],
      LH: HK(1),
      RH: HK(-1, 0.3),
      label: 'Joelho em cima',
    });
    const pos = { chudan: [-0.6, 0.92, 0.02], jodan: [-0.5, 1.25, 0.04] }[lv];
    const E = P({
      pel: [0.32, 0.8, 0, 25],
      lean: [0.14, -0.04, 0],
      head: -80,
      L: ft(0.42, 0, 70),
      R: air(pos, [0, -0.35, 1], [1, 0, 0]),
      RK: [0, 0, 1],
      LK: [1, 0, 0.4],
      LH: HK(1),
      RH: HK(-1, 0.3),
      label: 'Kime (empurrar)',
    });
    return [
      F(K0, 0, 0.5),
      F(C, 0.32, 0),
      F(E, 0.2, 0.4, { e: 'out', kime: 1 }),
      F({ ...C, label: 'Hiki-ashi (recolher)' }, 0.22, 0),
      F({ ...K0, label: 'Pousar' }, 0.4, 0),
    ];
  },
  ushiro(lv) {
    const R0 = P({ ...zenL(), ...KAMAE, label: 'Kamae' });
    const C = P({
      pel: [0.23, 0.8, 0.42, -180],
      head: -280,
      L: ft(0.13, 0.45, -120),
      R: air([0.31, 0.48, 0.38], [0, -1, -0.2], [0, 0.2, -1]),
      RK: [0, 0.4, -1],
      LH: GUARD_L,
      RH: GUARD_R,
      label: 'Rodar e olhar',
    });
    const pos = { chudan: [0.3, 0.95, 1.24], jodan: [0.3, 1.25, 1.12] }[lv];
    const E = P({
      pel: [0.23, 0.82, 0.4, -180],
      lean: [0, -0.05, -0.15],
      head: -280,
      L: ft(0.13, 0.45, -165),
      R: air(pos, [0, -1, -0.15], [0, 0.15, -1]),
      RK: [0, -1, 0.15],
      LH: GUARD_L,
      RH: GUARD_R,
      label: 'Kime',
    });
    return [
      F(R0, 0, 0.5),
      F(C, 0.4, 0),
      F(E, 0.18, 0.4, { e: 'out', kime: 1 }),
      F({ ...C, label: 'Hiki-ashi (recolher)' }, 0.22, 0),
      F({ ...R0, label: 'Voltar' }, 0.55, 0),
    ];
  },
};

export { LV, zenL, KAMAE, KIBA, HACHI, ST, F, fixAxes, getSeq, stanceSeq, punchR, punchL, SEQ };
