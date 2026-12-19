import { handForm } from './hand-gestures.js';
import { pelvicVector, tiltVector } from './pelvis-frame.js';
import { clearKataArms } from './kata-arm-clearance.js';
import { add, sub, mul, cross, len, nrm, lerp, ortho, anyPerp, rotY } from './math.js';
import { B, shoulderOffset } from './poses.js';
import { alignSwingFoot, alignBendFoot } from './leg-motion.js';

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
function clearShoulder(p, s, protraction) {
  const S = add([0, B.shY, 0], shoulderOffset(s, protraction)),
    d = sub(p, S),
    // A protracted socket advances toward a folded hand. Keep the usual
    // chest clearance without pushing the hand forward with the shoulder.
    r = 0.26 - S[2],
    L = len(d);
  if (L >= r) return p;
  const dir = nrm(add(d, [0, 0, (r - L) * 2.4]));
  return add(S, mul(dir, lerp(L, r, 0.85)));
}
function solve(ps) {
  const pel = [ps.pel[0], ps.pel[1], ps.pel[2]],
    yaw = ps.pel[3],
    T = yaw + ps.cy;
  const hipL = add(pel, pelvicVector([B.hipW, 0, 0], yaw, ps.pelvicTilt)),
    hipR = add(pel, pelvicVector([-B.hipW, 0, 0], yaw, ps.pelvicTilt));
  // A kneecap target projected onto a high kick changes sign as the ankle
  // rises above the hip. Use the foot's lateral hinge axis instead: toe/sole
  // pitch must never reverse the knee's flexion direction.
  const leg = (hip, foot, axis) => {
    const hinge =
      ps.kataClearance && !ps.authoredLegAxes ? nrm(cross(foot.u, foot.d)) : rotY(axis, yaw);
    const pole = cross(nrm(sub(foot.p, hip)), hinge);
    return ik2(hip, foot.p, B.thigh, B.shin, pole);
  };
  const lL = leg(hipL, ps.L, ps.LK),
    lR = leg(hipR, ps.R, ps.RK);
  const S = add(add(pel, [0, B.shY, 0]), ps.lean);
  // Protracting the shoulder rotates the clavicle around the upper chest.
  // Move the socket as well as turning its joint frame for cross-body reaches.
  const shoulder = (side, sign) => {
    const offset = rotY(shoulderOffset(sign, ps[side + 'H'].shoulderProtraction), T);
    return add(
      S,
      ps.pelvicTilt ? tiltVector(offset, [ps.lean[0] / B.shY, 0, ps.lean[2] / B.shY]) : offset,
    );
  };
  const shL = shoulder('L', 1),
    shR = shoulder('R', -1);
  // Keep the guard in the leaning chest frame while the supporting
  // hip turns under a kick. A world-space wrist can cross the ribs.
  const kick = !ps.kataClearance && (ps.L.kick || ps.R.kick);
  const chest = (v) =>
    kick
      ? tiltVector(rotY(v, T), [
          ps.lean[0] / (B.shY + ps.lean[1]),
          0,
          ps.lean[2] / (B.shY + ps.lean[1]),
        ])
      : rotY(v, T);
  const wristTarget = (h, sign) => {
    const target = clearShoulder(clearBody(h.p), sign, h.shoulderProtraction);
    return kick ? add(S, chest(sub(target, [0, B.shY, 0]))) : add(pel, rotY(target, T));
  };
  const wl = wristTarget(ps.LH, 1),
    wr = wristTarget(ps.RH, -1);
  const elbowPole = (sh, w, A) => cross(nrm(sub(w, sh)), nrm(chest(A)));
  function arm(sh, wrist, h) {
    if (!h.jointPath) return ik2(sh, wrist, B.upper, B.fore, elbowPole(sh, wrist, h.e));
    const mid = add(sh, mul(rotY(h.jointPath.upper, T), B.upper));
    return { mid, end: add(mid, mul(rotY(h.jointPath.fore, T), B.fore)), short: 0 };
  }
  const aL = arm(shL, wl, ps.LH),
    aR = arm(shR, wr, ps.RH);
  const hand = (sh, el, w, h) => {
    const f = nrm(sub(w, el));
    let t;
    if (h.roll !== undefined) {
      const neutral = nrm(ortho(sub(sh, el), f));
      t = add(mul(neutral, Math.cos(h.roll)), mul(cross(f, neutral), Math.sin(h.roll)));
    } else {
      t = ortho(chest(h.jointPath?.thumb ?? h.t), f);
      t = len(t) < 1e-3 ? anyPerp(f) : nrm(t);
    }
    return {
      w,
      f,
      t,
      open: handForm(h.gesture)?.open ?? h.open,
      ...(h.gesture && { gesture: h.gesture }),
      ...(h.shoulderProtraction && { shoulderProtraction: h.shoulderProtraction }),
      ...(h.palmContact && { palmContact: h.palmContact }),
      ...(h.gripInset && { gripInset: h.gripInset }),
      oppositeHip: !!h.oppositeHip,
      chamberBlend: h.chamberBlend ?? 0,
      ...(h.roll !== undefined && { preserveForearmRoll: true }),
    };
  };
  const joints = {
    pel,
    ...(ps.pelvicTilt && { pelvicTilt: ps.pelvicTilt }),
    yaw,
    T,
    hipL,
    hipR,
    kneeL: lL.mid,
    kneeR: lR.mid,
    footL: alignBendFoot(
      alignSwingFoot({ ...ps.L, p: lL.end }, hipL, lL.mid, ps.swingFoot?.L),
      hipL,
      lL.mid,
    ),
    footR: alignBendFoot(
      alignSwingFoot({ ...ps.R, p: lR.end }, hipR, lR.mid, ps.swingFoot?.R),
      hipR,
      lR.mid,
    ),
    S,
    shL,
    shR,
    elL: aL.mid,
    elR: aR.mid,
    hL: hand(shL, aL.mid, aL.end, ps.LH),
    hR: hand(shR, aR.mid, aR.end, ps.RH),
    head: ps.head,
    lean: ps.lean,
    short: Math.max(lL.short, lR.short, aL.short, aR.short),
  };
  return ps.kataClearance ? clearKataArms(joints, ps) : joints;
}
function strikePoint(j, key, footSurface) {
  if (key === 'RH' || key === 'LH') {
    const h = key === 'RH' ? j.hR : j.hL;
    return add(h.w, mul(h.f, h.open ? 0.15 : 0.06));
  }
  if (key === 'RE') return j.elR;
  if (key === 'LE') return j.elL;
  if (key === 'RK') return j.kneeR;
  if (key === 'LK') return j.kneeL;
  const f = key === 'RF' ? j.footR : j.footL;
  // Centre of the plantar pad beneath the toe joint, in the local foot frame.
  if (footSurface === 'koshi') return add(add(f.p, mul(f.d, 0.13)), mul(f.u, -0.075));
  return add(add(f.p, mul(f.d, 0.07)), mul(f.u, -0.045));
}

export { ik2, clearBody, clearShoulder, solve, strikePoint };
