import { add, rotY } from './math.js';
import { SHOMEN, LEFT_HANMI, ft, H, W, HK, YOI, OPEN_SIDE, P } from './poses.js';
import { F, fixAxes, KAMAE, punchL } from './techniques.js';

/* ================= kata: Heian Shodan ================= */
function placeIn(o, yaw, c) {
  const T = (v) => rotY(v, yaw),
    at = (v) => add(T(v), [c[0], 0, c[1]]);
  const rf = (f) => ({ p: at(f.p), d: T(f.d), u: T(f.u) });
  const rh = (h) => (h.w ? { ...h, p: T(h.p), e: T(h.e), t: T(h.t) } : h);
  const pp = at([o.pel[0], 0, o.pel[2]]);
  const r = {
    ...o,
    pel: [pp[0], o.pel[1], pp[2], o.pel[3] + yaw],
    L: rf(o.L),
    R: rf(o.R),
    LH: rh(o.LH),
    RH: rh(o.RH),
    head: (o.head || 0) + yaw,
  };
  if (o.LK) r.LK = T(o.LK);
  if (o.RK) r.RK = T(o.RK);
  if (o.lean) r.lean = T(o.lean);
  return r;
}
function mirrorIn(o) {
  const mx = (v) => v && [-v[0], v[1], v[2]];
  const mf = (f) => ({ p: mx(f.p), d: mx(f.d), u: mx(f.u) });
  const mh = (h) => ({ ...h, p: mx(h.p), e: mx(h.e), t: mx(h.t) });
  return {
    ...o,
    pel: [-o.pel[0], o.pel[1], o.pel[2], -o.pel[3]],
    L: mf(o.R),
    R: mf(o.L),
    LH: mh(o.RH),
    RH: mh(o.LH),
    LK: mx(o.RK),
    RK: mx(o.LK),
    lean: mx(o.lean),
    head: o.head ? -o.head : 0,
    cy: o.cy ? -o.cy : 0,
  };
}
const rotW = (h, y) => (h.w ? { ...h, p: rotY(h.p, y), e: rotY(h.e, y), t: rotY(h.t, y) } : h);
// stances, left foot forward; the right-foot versions are mirrored
const KS = {
  zen: { L: [0.13, 0.46, 0], R: [-0.13, -0.47, -30], pel: [0, 0.74, 0.1] },
  kok: {
    L: [0.04, 0.38, 0],
    R: [-0.04, -0.4, -90],
    pel: [0, 0.72, -0.16],
    LK: [0, 0, 1],
    RK: [-1, 0, 0.3],
  },
  hachi: { L: [0.15, 0, 20], R: [-0.15, 0, -20], pel: [0, 0.91, 0] },
};
// hand sets, left hand active; yaw = hip rotation relative to the facing direction
const KH = {
  gb: {
    prep: {
      yaw: -10,
      LH: W([-0.08, 0.62, 0.1], [0.3, -1, 0.5], [0, 0, -1]),
      RH: W([-0.04, 0.16, 0.36], [-0.3, -1, 0], [1, 0, 0]),
    },
    kime: { yaw: LEFT_HANMI, ...KAMAE },
  },
  oz: {
    prep: { yaw: -15, LH: HK(1), RH: H([-0.02, 0.45, 0.44], [-0.3, -1, 0], [1, 0, 0]) },
    kime: { yaw: SHOMEN, LH: punchL('chudan'), RH: HK(-1) },
  },
  au: {
    prep: {
      yaw: -15,
      RH: W([0.02, 0.6, 0.36], [-1, -0.6, 0], [1, 0, 0]),
      LH: W([-0.12, 0.28, 0.22], [1, -0.5, 0.3], [-1, 0, 0]),
    },
    kime: { yaw: LEFT_HANMI, LH: W([0.05, 0.8, 0.34], [1, -0.2, 0.6], [0, -1, 0.3]), RH: HK(-1) },
  },
  tt: {
    prep: {
      yaw: -5,
      LH: W([-0.08, 0.8, 0.1], [0.4, -1, 0.3], [0, 0, -1]),
      RH: W([-0.02, 0.4, 0.42], [-0.3, -1, 0], [1, 0, 0]),
    },
    kime: { yaw: LEFT_HANMI, LH: W([0.1, 0.48, 0.42], [1, -0.5, 0.1], [0, 1, 0]), RH: HK(-1) },
  },
  su: {
    prep: {
      yaw: -25,
      LH: W([-0.08, 0.64, 0.08], [0.3, -1, 0.5], [0, 0, -1], { open: 1 }),
      RH: W([0.02, 0.4, 0.44], [-0.3, -1, 0], [1, 0, 0], { open: 1 }),
    },
    kime: {
      yaw: LEFT_HANMI,
      LH: W([0.12, 0.36, 0.45], [0.4, -1, 0], [-1, 0, 0], { open: 1 }),
      RH: W([-0.02, 0.36, 0.16], [-1, -0.3, -0.3], [0, 0, 1], { open: 1 }),
    },
  },
  yoi: { kime: { yaw: 0, LH: YOI(1), RH: YOI(-1) } },
};
function kLocal(st, side, hs, ph, ex = {}) {
  const s = KS[st],
    h = KH[hs][ph];
  const o = {
    pel: [s.pel[0], s.pel[1], s.pel[2], h.yaw],
    L: ft(s.L[0], s.L[1], s.L[2]),
    R: ft(s.R[0], s.R[1], s.R[2]),
    LH: h.LH,
    RH: h.RH,
  };
  if (s.LK) o.LK = s.LK;
  if (s.RK) o.RK = s.RK;
  Object.assign(o, ex);
  return side === 'R' ? mirrorIn(o) : o;
}
// n, stance, front foot, technique, facing (yaw: 0 = front, + = turned left)
const HEIAN_MOVES = [
  [1, 'zen', 'L', 'gb', 90],
  [2, 'zen', 'R', 'oz', 90],
  [3, 'zen', 'R', 'gb', -90],
  [4, 'zen', 'R', 'tt', -90],
  [5, 'zen', 'L', 'oz', -90],
  [6, 'zen', 'L', 'gb', 0],
  [7, 'zen', 'R', 'au', 0],
  [8, 'zen', 'L', 'au', 0],
  [9, 'zen', 'R', 'au', 0],
  [10, 'zen', 'L', 'gb', 270],
  [11, 'zen', 'R', 'oz', 270],
  [12, 'zen', 'R', 'gb', 90],
  [13, 'zen', 'L', 'oz', 90],
  [14, 'zen', 'L', 'gb', 180],
  [15, 'zen', 'R', 'oz', 180],
  [16, 'zen', 'L', 'oz', 180],
  [17, 'zen', 'R', 'oz', 180],
  [18, 'kok', 'L', 'su', 450],
  [19, 'kok', 'R', 'su', 405],
  [20, 'kok', 'R', 'su', 270],
  [21, 'kok', 'L', 'su', 315],
];
function buildHeian() {
  const fr = [],
    steps = [];
  let yaw = 0,
    c = [0, 0];
  const musubi = (label) =>
    P({
      pel: [0, 0.91, 0, 0],
      L: ft(0.04, 0, 30),
      R: ft(-0.04, 0, -30),
      LH: OPEN_SIDE(1),
      RH: OPEN_SIDE(-1),
      label,
    });
  fr.push(F(musubi('Musubi-dachi'), 0, 0.35));
  fr.push(F(musubi('Rei · Oss'), 0.65, 0.65));
  fr.push(F(musubi('Voltar à posição vertical'), 0.65, 0.35));
  fr.push(F(musubi('Heian Shodan'), 0, 3));
  let pose = P(
    placeIn(kLocal('hachi', 'L', 'yoi', 'kime', { label: 'Hachiji-dachi · Yōi' }), 0, c),
  );
  fr.push(F(pose, 0.8, 0.8));
  steps.push({ k: 0, first: 0, last: 4, c: [0, 0] });
  let feet = { L: pose.L.p, R: pose.R.p };
  for (const [n, st, side, hs, ny] of HEIAN_MOVES) {
    const first = fr.length,
      kiai = n === 9 || n === 17,
      fast = n === 16 || n === 17,
      s = KS[st];
    let nc = c;
    if (hs === 'tt') {
      fr.push(
        F(
          P(
            placeIn(
              kLocal('zen', side, 'tt', 'prep', {
                L: ft(0.13, 0.08, 0),
                pel: [0, 0.78, -0.02, -5],
                label: 'Pé recua, punho sobe',
              }),
              ny,
              c,
            ),
          ),
          0.6,
          0,
        ),
      );
    } else {
      const piv = feet[side === 'L' ? 'R' : 'L'];
      const rear = side === 'L' ? [s.R[0], 0, s.R[1]] : [-s.R[0], 0, s.R[1]],
        rr = rotY(rear, ny);
      nc = [piv[0] - rr[0], piv[2] - rr[2]];
      if (n === 7) {
        const o = kLocal('zen', 'L', 'gb', 'kime', { label: 'Mão esquerda abre' });
        o.LH = W([0.03, 0.8, 0.3], [0.6, -1, 0.2], [-1, 0, 0], { open: 1 });
        o.pel = [o.pel[0], o.pel[1], o.pel[2], -30];
        fr.push(F(P(placeIn(o, yaw, c)), 0.5, 0.15));
      }
      const turn = ny - yaw,
        my = yaw + turn / 2,
        loc = kLocal(st, side, hs, 'prep'),
        sg = side === 'L' ? 1 : -1;
      const mv = add(piv, rotY([sg * 0.13, 0, 0.03], my));
      const Lp = side === 'L' ? mv : piv,
        Rp = side === 'L' ? piv : mv;
      const mid = {
        pel: [(Lp[0] + Rp[0]) / 2, 0.8, (Lp[2] + Rp[2]) / 2, my + loc.pel[3]],
        L: ft(Lp[0], Lp[2], my),
        R: ft(Rp[0], Rp[2], my),
        LH: rotW(loc.LH, my),
        RH: rotW(loc.RH, my),
        head: ny,
        label: Math.abs(turn) >= 90 ? 'Olhar e rodar' : 'Passo',
      };
      fr.push(
        F(P(mid), fast ? 0.3 : Math.abs(turn) >= 180 ? 0.75 : Math.abs(turn) >= 90 ? 0.6 : 0.45, 0),
      );
    }
    pose = P(placeIn(kLocal(st, side, hs, 'kime', { label: kiai ? 'Kiai!' : 'Kime' }), ny, nc));
    const f = F(pose, fast ? 0.26 : 0.35, kiai ? 1.1 : n === 16 ? 0.2 : 0.5, { kime: 1 });
    f.kiai = kiai;
    fr.push(f);
    if (hs === 'oz') {
      for (let i = first; i < fr.length; i++) fr[i].p.closeChamber = true;
    }
    steps.push({ k: n, first, last: fr.length - 1, c: nc });
    feet = { L: pose.L.p, R: pose.R.p };
    yaw = ny;
    c = nc;
  }
  const rr = rotY([-0.15, 0, 0], 360),
    yc = [feet.R[0] - rr[0], feet.R[2] - rr[2]];
  fr.push(F(P(placeIn(kLocal('hachi', 'L', 'yoi', 'kime', { label: 'Yame' }), 360, yc)), 0.9, 1.6));
  steps.push({ k: 22, first: fr.length - 1, last: fr.length - 1, c: yc });
  const frames = fixAxes(fr);
  let cum = 0;
  frames.forEach((f) => {
    f.t0 = cum;
    f.ta = cum + f.t;
    cum = f.ta + f.h;
  });
  steps.forEach((st) => {
    st.tB = frames[st.first].t0;
    st.tA = frames[st.last].ta;
  });
  const opening = {
    down: frames[1].t0,
    bowed: frames[1].ta,
    rise: frames[2].t0,
    upright: frames[2].ta,
    end: frames[4].ta,
    cues: [
      { time: frames[1].ta, text: 'おす', label: 'Rei · Oss' },
      { time: frames[3].ta, text: 'へいあん しょだん', label: 'Heian Shodan' },
      { time: frames[4].ta, text: 'ようい', label: 'Hachiji-dachi · Yōi' },
    ],
  };
  return { frames, steps, opening, total: cum };
}
const KATA = buildHeian();

export { placeIn, mirrorIn, rotW, KS, KH, kLocal, HEIAN_MOVES, buildHeian, KATA };
