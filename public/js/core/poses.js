import { HIKITE } from '../data/posture.js';
import { pelvicVector } from './pelvis-frame.js';
import {
  D2R,
  add,
  sub,
  cross,
  len,
  nrm,
  lerp,
  lerp3,
  ortho,
  rotY,
  dot,
  signedAngle,
  rotate,
} from './math.js';

/* Body. Figure faces +Z, its left side is +X. Units in metres. */
const B = { thigh: 0.46, shin: 0.45, upper: 0.3, fore: 0.28, hipW: 0.1, shW: 0.19, shY: 0.52 };

// Yaw in degrees relative to the direction of the movement. Mirroring changes its sign.
const SHOMEN = 0;
const LEFT_HANMI = -45;

/* ================= pose helpers ================= */
// ground foot: ankle position, toe direction (yaw: 0 = forward, + turns toward the figure's left)
function ft(x, z, yaw = 0, o = {}) {
  const y = o.y ?? 0.07,
    p = (o.pitch ?? 0) * D2R,
    a = yaw * D2R;
  return {
    p: [x, y, z],
    d: [Math.sin(a) * Math.cos(p), -Math.sin(p), Math.cos(a) * Math.cos(p)],
    u: [Math.sin(a) * Math.sin(p), Math.cos(p), Math.cos(a) * Math.sin(p)],
  };
}
// airborne foot: ankle position, toe direction, instep normal
function air(p, d, u, toeLift = 0) {
  const dn = nrm(d);
  return { p, d: dn, u: nrm(ortho(u, dn)), toeLift };
}
// hand: wrist position relative to pelvis (torso frame unless w), elbow pole, thumb direction
function H(p, e, t, o = {}) {
  return { p, e, t, open: !!o.open, w: !!o.w, ...(o.gesture && { gesture: o.gesture }) };
}
const W = (p, e, t, o = {}) => H(p, e, t, { ...o, w: true });
const HK = (s, height = HIKITE.height) => ({
  ...H(
    [s * HIKITE.lateral, height, HIKITE.forward],
    [s * HIKITE.elbowLateral, HIKITE.elbowDown, HIKITE.elbowBack],
    [s, 0, 0],
  ),
  hikite: true,
}); // hikite: beside the lower ribs, palm up; elbow drawn back
const YOI = (s) => H([s * 0.12, -0.02, 0.17], [s * 0.3, 0, -1], [-s, 0, 0]); // fists in front of the thighs
const OPEN_SIDE = (s) => H([s * 0.21, -0.04, 0.02], [0, 0, -1], [0, 0, 1], { open: 1 }); // open hands by the thighs
const GUARD_L = H([0.12, 0.4, 0.26], [0.6, -1, 0], [0, 1, 0]);
const GUARD_R = H([-0.1, 0.36, 0.18], [-0.6, -1, 0], [0, 1, 0]);

// The receiving hand turns at the wrist after the forearm reaches its roll
// limit. A small inward bend keeps its upright face against the other elbow.
export function palmFrame(hand, side) {
  if (!hand.palmContact) return hand;
  const angle = (side === 'L' ? -1 : 1) * D2R * hand.palmContact;
  const t = rotate(hand.t, hand.f, 5 * angle);
  return { ...hand, t, f: rotate(hand.f, t, 6 * angle) };
}

// Position of the shoulder socket relative to the centre of the upper chest.
export function shoulderOffset(sign, protraction = 0) {
  return rotY([sign * B.shW, 0, 0], -sign * protraction);
}

function P(o) {
  const yaw = o.pel[3],
    T = yaw + (o.cy || 0);
  // the elbow is a hinge too: derive its axis (torso frame) from the authored elbow direction
  const cv0 = (h) =>
    h.w
      ? { p: rotY(h.p, -T), e: rotY(h.e, -T), t: rotY(h.t, -T), open: h.open }
      : { p: h.p, e: h.e, t: h.t, open: h.open };
  const cv = (h, s) => {
    const c = cv0(h),
      d = sub(c.p, add([0, B.shY, 0], shoulderOffset(s, h.shoulderProtraction))),
      u = nrm(d);
    let a = cross(nrm(c.e), u);
    if (len(a) < 0.3) a = cross(nrm(c.e), [0, -1, 0]);
    c.e = nrm(a);
    if (h.gesture) c.gesture = h.gesture;
    if (h.shoulderProtraction) c.shoulderProtraction = h.shoulderProtraction;
    if (h.palmContact) c.palmContact = h.palmContact;
    if (h.gripInset) c.gripInset = h.gripInset;
    if (h.fixedAxis) c.fixedAxis = true;
    if (h.oppositeHip) c.oppositeHip = true;
    if (h.hikite) c.hikite = true;
    if (h.lowGuard) c.lowGuard = true;
    c.straight = len(d) > 0.5;
    return c;
  };
  const kd = (f, s) => {
    let d = [f.d[0], 0, f.d[2]];
    d = len(d) > 0.1 ? nrm(d) : [0, 0, 1];
    return nrm(add(d, [s * 0.25, 0, 0]));
  };
  // The knee is a hinge. From the authored kneecap direction (K) we derive the hinge axis, stored relative
  // to the pelvis. The solver always bends the knee around that axis, so it can never bend backwards.
  const hip = (s) =>
    add([o.pel[0], o.pel[1], o.pel[2]], pelvicVector([s * B.hipW, 0, 0], yaw, o.pelvicTilt));
  const axis = (K, foot, s, A) => {
    if (A) return nrm(A);
    K = nrm(K);
    let a = cross(K, nrm(sub(foot.p, hip(s))));
    if (len(a) < (o.authoredLegAxes ? 1e-6 : 0.3)) a = cross(K, [0, -1, 0]);
    return nrm(a);
  };
  return {
    ...(o.frontStance && { frontStance: true }),
    ...(o.kihonArms && { kihonArms: true }),
    ...(o.authoredLegAxes && { authoredLegAxes: true }),
    ...(o.swingFoot && { swingFoot: { ...o.swingFoot } }),
    ...(o.closeChamber && { closeChamber: true }),
    pel: o.pel.slice(),
    ...(o.pelvicTilt && { pelvicTilt: o.pelvicTilt.slice() }),
    cy: o.cy || 0,
    lean: o.lean || [0, 0, 0],
    head: o.head || 0,
    L: o.L,
    R: o.R,
    LK: rotY(axis(o.LK || kd(o.L, 1), o.L, 1, o.LA), -yaw),
    RK: rotY(axis(o.RK || kd(o.R, -1), o.R, -1, o.RA), -yaw),
    LH: cv(o.LH, 1),
    RH: cv(o.RH, -1),
    label: o.label || '',
  };
}
function mirror(p) {
  const m = (v) => [-v[0], v[1], v[2]];
  const mf = (f) => ({ ...f, p: m(f.p), d: m(f.d), u: m(f.u) });
  const mh = (h) => ({
    p: m(h.p),
    e: [h.e[0], -h.e[1], -h.e[2]],
    t: m(h.t),
    open: h.open,
    ...(h.gesture && { gesture: h.gesture }),
    straight: h.straight,
    ...(h.shoulderProtraction && { shoulderProtraction: h.shoulderProtraction }),
    ...(h.palmContact && { palmContact: h.palmContact }),
    ...(h.gripInset && { gripInset: h.gripInset }),
    ...(h.roll !== undefined && { roll: -h.roll }),
    ...(h.hikite && { hikite: true }),
    ...(h.oppositeHip && { oppositeHip: true }),
    ...(h.lowGuard && { lowGuard: true }),
    ...(h.chamberBlend && { chamberBlend: h.chamberBlend }),
    ...(h.kataJointTarget && {
      kataJointTarget: {
        upper: m(h.kataJointTarget.upper),
        fore: m(h.kataJointTarget.fore),
        thumb: m(h.kataJointTarget.thumb),
      },
    }),
    ...(h.jointPath && {
      jointPath: {
        upper: m(h.jointPath.upper),
        fore: m(h.jointPath.fore),
        thumb: m(h.jointPath.thumb),
      },
    }),
  });
  return {
    ...(p.frontStance && { frontStance: true }),
    ...(p.kataClearance && { kataClearance: true }),
    ...(p.closeChamber && { closeChamber: true }),
    ...(p.authoredLegAxes && { authoredLegAxes: true }),
    ...(p.swingFoot && { swingFoot: { L: p.swingFoot.R || 0, R: p.swingFoot.L || 0 } }),
    pel: [-p.pel[0], p.pel[1], p.pel[2], -p.pel[3]],
    cy: -p.cy,
    ...(p.pelvicTilt && { pelvicTilt: m(p.pelvicTilt) }),
    lean: m(p.lean),
    head: -p.head,
    L: mf(p.R),
    R: mf(p.L),
    LK: [p.RK[0], -p.RK[1], -p.RK[2]],
    RK: [p.LK[0], -p.LK[1], -p.LK[2]],
    LH: mh(p.RH),
    RH: mh(p.LH),
    label: p.label,
  };
}
function lerpFoot(a, b, t, oa, ob, continuousDetour = false) {
  const p = lerp3(a.p, b.p, t);
  const bendAlignment =
    a.bendAligned || b.bendAligned
      ? { bendAligned: lerp(Number(a.bendAligned || 0), Number(b.bendAligned || 0), t) }
      : {};
  const dx = b.p[0] - a.p[0],
    dz = b.p[2] - a.p[2],
    hd = Math.hypot(dx, dz);
  const toeLift = lerp(a.toeLift ?? 0, b.toeLift ?? 0, t);
  const grounded = a.p[1] < 0.1 && b.p[1] < 0.1;
  if (grounded && hd > 0.15) {
    const arc = Math.sin(Math.PI * t);
    p[1] += arc * Math.min(0.09, 0.03 + hd * 0.06);
    // crescent step (forward/backward steps pass close to the supporting foot)
    if (oa && Math.abs(dz) > Math.abs(dx) && hd > 0.3) {
      const ox = lerp(oa.p[0], ob.p[0], t),
        side = Math.max(-1, Math.min(1, (p[0] - ox) / 0.09));
      p[0] = lerp(p[0], ox + side * 0.09, 0.55 * arc);
    }
    // the moving foot walks around the supporting foot instead of through it
    if (oa && hd > Math.hypot(ob.p[0] - oa.p[0], ob.p[2] - oa.p[2])) {
      const o = lerp3(oa.p, ob.p, t),
        u = [dx / hd, dz / hd],
        q = [p[0] - o[0], p[2] - o[2]],
        R = 0.16;
      const al = q[0] * u[0] + q[1] * u[1],
        pe = u[0] * q[1] - u[1] * q[0];
      if (Math.abs(al) < R) {
        const st = [a.p[0] - oa.p[0], a.p[2] - oa.p[2]],
          sg = Math.sign(u[0] * st[1] - u[1] * st[0]) || 1;
        const need = R * Math.sqrt(1 - (al / R) ** 2);
        if (sg * pe < need) {
          const np = sg * need,
            n = [-u[1], u[0]];
          // Fade the detour at the endpoints. A planted foot already inside
          // the clearance radius must not teleport when a kata step starts.
          const correction = (np - pe) * (continuousDetour ? arc : 1);
          p[0] += n[0] * correction;
          p[2] += n[1] * correction;
        }
      }
    }
  }
  if (grounded && Math.abs(a.d[1]) < 0.6 && Math.abs(b.d[1]) < 0.6) {
    // ground feet: interpolate heading by the shortest angle and pitch separately
    const ha = Math.atan2(a.d[0], a.d[2]),
      hb = Math.atan2(b.d[0], b.d[2]);
    let dh = hb - ha;
    dh = ((((dh + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
    const h = ha + dh * t,
      pi = lerp(Math.asin(-a.d[1]), Math.asin(-b.d[1]), t);
    return {
      p,
      toeLift,
      ...bendAlignment,
      d: [Math.sin(h) * Math.cos(pi), -Math.sin(pi), Math.cos(h) * Math.cos(pi)],
      u: [Math.sin(h) * Math.sin(pi), Math.cos(pi), Math.cos(h) * Math.sin(pi)],
    };
  }
  // Swing the entire foot to its new heading, then blend the authored roll
  // around the toe direction. This keeps the sole attached through a turn.
  const turn = cross(a.d, b.d);
  const sine = len(turn);
  const axis = sine > 1e-8 ? nrm(turn) : cross(a.u, a.d);
  const swing = Math.atan2(sine, dot(a.d, b.d));
  const d = rotate(a.d, axis, swing * t);
  const roll = signedAngle(rotate(a.u, axis, swing), b.u, b.d);
  return {
    ...bendAlignment,
    p,
    d,
    u: rotate(rotate(a.u, axis, swing * t), d, roll * t),
    toeLift,
  };
}
const clamp01 = (x) => Math.min(1, Math.max(0, x));
function lerpHand(a, b, ka, kt) {
  let rollProgress = ka;
  const p = lerp3(a.p, b.p, ka);
  // Lead the receiving hand around the sleeve on the way to mae-empi.
  if (a.palmContact || b.palmContact) p[2] += 0.1 * Math.sin(Math.PI * ka);
  if ((a.lowGuard && b.hikite) || (a.hikite && b.lowGuard)) {
    // The straight path to the hip cuts across the raised thigh.
    p[1] += 0.1 * Math.sin(Math.PI * ka);
    // The raised return path advances the wrist faster than the straight
    // blend. Keep its explicit forearm roll coordinated with that path.
    const path = sub(b.p, a.p);
    if (dot(path, path) > 1e-8) rollProgress = clamp01(dot(sub(p, a.p), path) / dot(path, path));
  }
  return {
    p,
    e: lerp3(a.e, b.e, ka),
    t: lerp3(a.t, b.t, kt),
    open: ka < 0.5 ? a.open : b.open,
    ...((a.gesture || b.gesture) && { gesture: ka < 0.5 ? a.gesture : b.gesture }),
    ...((a.shoulderProtraction || b.shoulderProtraction) && {
      shoulderProtraction: lerp(a.shoulderProtraction || 0, b.shoulderProtraction || 0, ka),
    }),
    ...((a.palmContact || b.palmContact) && {
      palmContact: lerp(a.palmContact || 0, b.palmContact || 0, ka),
    }),
    ...((a.gripInset || b.gripInset) && {
      gripInset: lerp(a.gripInset || 0, b.gripInset || 0, ka),
    }),
    ...((a.oppositeHip || b.oppositeHip) && { oppositeHip: true }),
    ...(a.roll !== undefined &&
      b.roll !== undefined && { roll: lerp(a.roll, b.roll, rollProgress) }),
  };
}
// raw = linear time 0..1 inside the segment, ez = easing for this segment
function lerpPose(a, b, raw, ez = (t) => t) {
  const k = ez(raw),
    ka = ez(clamp01((raw - 0.07) / 0.93)),
    kt = clamp01((ka - 0.5) / 0.5),
    kd = ez(clamp01(raw / 0.8));
  const ktw = kt * kt * (3 - 2 * kt);
  return {
    ...((a.authoredLegAxes || b.authoredLegAxes) && { authoredLegAxes: true }),
    ...((a.swingFoot || b.swingFoot) && {
      swingFoot: {
        L: lerp(a.swingFoot?.L || 0, b.swingFoot?.L || 0, k),
        R: lerp(a.swingFoot?.R || 0, b.swingFoot?.R || 0, k),
      },
    }),
    pel: [
      lerp(a.pel[0], b.pel[0], k),
      lerp(a.pel[1], b.pel[1], k),
      lerp(a.pel[2], b.pel[2], k),
      lerp(a.pel[3], b.pel[3], k),
    ],
    cy: lerp(a.cy, b.cy, k),
    ...((a.pelvicTilt || b.pelvicTilt) && {
      pelvicTilt: lerp3(a.pelvicTilt || [0, 0, 0], b.pelvicTilt || [0, 0, 0], k),
    }),
    lean: lerp3(a.lean, b.lean, k),
    head: lerp(a.head, b.head, kd),
    L: lerpFoot(a.L, b.L, k, a.R, b.R, !!b.kataClearance),
    R: lerpFoot(a.R, b.R, k, a.L, b.L, !!b.kataClearance),
    LK: lerp3(a.LK, b.LK, k),
    RK: lerp3(a.RK, b.RK, k),
    LH: lerpHand(a.LH, b.LH, ka, ktw),
    RH: lerpHand(a.RH, b.RH, ka, ktw),
    label: b.label,
  };
}

export {
  SHOMEN,
  LEFT_HANMI,
  B,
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
  mirror,
  lerpFoot,
  clamp01,
  lerpHand,
  lerpPose,
};
