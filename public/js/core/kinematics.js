import { clearKataArms } from './kata-arm-clearance.js';
import { add, sub, mul, cross, len, nrm, lerp, ortho, anyPerp, rotY } from './math.js';
import { B } from './poses.js';

/* ================= kinematics ================= */
function ik2(a, t, l1, l2, pole, fb) {
  let d = sub(t, a),
    L = len(d);
  const mx = l1 + l2 - 1e-3,
    mn = Math.abs(l1 - l2) + 0.02;
  if (L > mx) {
    d = mul(d, mx / L);
    L = mx;
  }
  if (L < mn) {
    d = mul(nrm(d), mn);
    L = mn;
  }
  const u = mul(d, 1 / L),
    x = (l1 * l1 + L * L - l2 * l2) / (2 * L),
    h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  let p = ortho(nrm(pole), u);
  const q = len(p);
  // when the pole points along the limb the bend side is ambiguous: blend toward an anatomical default
  if (fb && q < 0.45) {
    const f = ortho(nrm(fb), u),
      w = 1 - q / 0.45;
    p = add(mul(q > 1e-4 ? nrm(p) : [0, 0, 0], 1 - w), mul(len(f) > 1e-4 ? nrm(f) : [0, 0, 0], w));
  }
  p = len(p) < 1e-4 ? anyPerp(u) : nrm(p);
  return { mid: add(add(a, mul(u, x)), mul(p, h)), end: add(a, d), short: len(sub(t, a)) - mx };
}
// keeps a wrist (torso frame, relative to the pelvis) from passing through the trunk during transitions
function clearBody(p) {
  if (p[1] < -0.12 || p[1] > 0.6) return p;
  const ex = 0.165,
    ez = 0.13,
    v = (p[0] / ex) ** 2 + (p[2] / ez) ** 2;
  if (v >= 1.1) return p;
  if (v < 1e-4) return [p[0], p[1], ez * 1.05];
  const s = Math.sqrt(1.1 / v);
  return [p[0] * s, p[1], p[2] * s];
}
// a wrist cannot fold onto its own shoulder: paths that pass too close are bent around the front of it
function clearShoulder(p, s) {
  const S = [s * B.shW, B.shY, 0],
    d = sub(p, S),
    r = 0.26,
    L = len(d);
  if (L >= r) return p;
  const dir = nrm(add(d, [0, 0, (r - L) * 2.4]));
  return add(S, mul(dir, lerp(L, r, 0.85)));
}
function solve(ps) {
  const pel = [ps.pel[0], ps.pel[1], ps.pel[2]],
    yaw = ps.pel[3],
    T = yaw + ps.cy;
  const hipL = add(pel, rotY([B.hipW, 0, 0], yaw)),
    hipR = add(pel, rotY([-B.hipW, 0, 0], yaw));
  const kneePole = (h, f, A) => cross(nrm(sub(f, h)), nrm(rotY(A, yaw)));
  const lL = ik2(hipL, ps.L.p, B.thigh, B.shin, kneePole(hipL, ps.L.p, ps.LK)),
    lR = ik2(hipR, ps.R.p, B.thigh, B.shin, kneePole(hipR, ps.R.p, ps.RK));
  const S = add(add(pel, [0, B.shY, 0]), ps.lean);
  const shL = add(S, rotY([B.shW, 0, 0], T)),
    shR = add(S, rotY([-B.shW, 0, 0], T));
  const wl = add(pel, rotY(clearShoulder(clearBody(ps.LH.p), 1), T)),
    wr = add(pel, rotY(clearShoulder(clearBody(ps.RH.p), -1), T));
  const elbowPole = (sh, w, A) => cross(nrm(sub(w, sh)), nrm(rotY(A, T)));
  const aL = ik2(shL, wl, B.upper, B.fore, elbowPole(shL, wl, ps.LH.e)),
    aR = ik2(shR, wr, B.upper, B.fore, elbowPole(shR, wr, ps.RH.e));
  const hand = (el, w, h) => {
    const f = nrm(sub(w, el));
    let t = ortho(rotY(h.t, T), f);
    t = len(t) < 1e-3 ? anyPerp(f) : nrm(t);
    return { w, f, t, open: h.open };
  };
  const joints = {
    pel,
    yaw,
    T,
    hipL,
    hipR,
    kneeL: lL.mid,
    kneeR: lR.mid,
    footL: { p: lL.end, d: ps.L.d, u: ps.L.u },
    footR: { p: lR.end, d: ps.R.d, u: ps.R.u },
    S,
    shL,
    shR,
    elL: aL.mid,
    elR: aR.mid,
    hL: hand(aL.mid, aL.end, ps.LH),
    hR: hand(aR.mid, aR.end, ps.RH),
    head: ps.head,
    lean: ps.lean,
    short: Math.max(lL.short, lR.short, aL.short, aR.short),
  };
  return ps.kataClearance ? clearKataArms(joints, ps) : joints;
}
function strikePoint(j, key) {
  if (key === 'RH' || key === 'LH') {
    const h = key === 'RH' ? j.hR : j.hL;
    return add(h.w, mul(h.f, h.open ? 0.15 : 0.06));
  }
  if (key === 'RE') return j.elR;
  if (key === 'LE') return j.elL;
  const f = key === 'RF' ? j.footR : j.footL;
  return add(add(f.p, mul(f.d, 0.07)), mul(f.u, -0.045));
}

export { ik2, clearBody, clearShoulder, solve, strikePoint };
