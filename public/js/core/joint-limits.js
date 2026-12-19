// Degrees, anatomical neutral = 0. See docs/joint-constraints.md for sources,
// coordinate conventions and the distinction between ROM and a safety guarantee.
import { add, sub, mul, dot, cross, len, nrm, ortho, rotY, rotate, signedAngle } from './math.js';
import { pelvicVector } from './pelvis-frame.js';
import { hipSwing, hipDirection, hipNeutralHinge } from './hip-motion.js';

export const JOINT_LIMITS = {
  shoulder: { flexion: [-50, 180], abduction: [-50, 180], rotation: [-90, 80] },
  elbow: { flexion: [0, 150] },
  forearm: { rotation: [-85, 80] },
  hip: { flexion: [-30, 120], abduction: [-30, 45], rotation: [-45, 45] },
  knee: { flexion: [0, 150] },
  ankle: { dorsiflexion: [-50, 20], inversion: [-20, 35] },
  toes: { flexion: [-45, 70] },
  trunk: { flexion: [-30, 90], lateral: [-30, 30], rotation: [-30, 30] },
  neck: { rotation: [-80, 80] },
  // Wrist channels are relative to the forearm, independent of pronation.
  wrist: { flexion: [-70, 80], deviation: [-20, 30] },
  thumb: { mcp: [0, 75], ip: [0, 80] },
  finger: { mcp: [0, 90], pip: [0, 110], dip: [0, 80], spread: [-20, 20] },
};
const R = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const degrees = (a) => a / R;
const acos = (x) => Math.acos(clamp(x, -1, 1));
const wrap = (x) => ((((x + 180) % 360) + 360) % 360) - 180;
const angle = (a, b) => degrees(acos(dot(a, b)));
function transport(v, a, b) {
  const axis = cross(a, b);
  if (len(axis) < 1e-8)
    return dot(a, b) > 0 ? v.slice() : rotate(v, nrm(ortho([0, 0, 1], a)), Math.PI);
  return rotate(v, nrm(axis), Math.atan2(len(axis), dot(a, b)));
}
function basis(j, torso) {
  const y = torso
    ? nrm([j.lean[0], j.S[1] - j.pel[1], j.lean[2]])
    : pelvicVector([0, 1, 0], j.yaw, j.pelvicTilt);
  const z = nrm(
    ortho(torso ? rotY([0, 0, 1], j.T) : pelvicVector([0, 0, 1], j.yaw, j.pelvicTilt), y),
  );
  return { x: nrm(cross(y, z)), y, z };
}
const local = (v, b) => [dot(v, b.x), dot(v, b.y), dot(v, b.z)];
const world = (v, b) => add(add(mul(b.x, v[0]), mul(b.y, v[1])), mul(b.z, v[2]));
function swing(u, sign) {
  const elevation = acos(-u[1]),
    horizontal = Math.hypot(u[0], u[2]);
  if (horizontal < 1e-8) return { flexion: degrees(elevation), abduction: 0 };
  return {
    flexion: degrees((elevation * u[2]) / horizontal),
    abduction: degrees((elevation * sign * u[0]) / horizontal),
  };
}
function direction(flexion, abduction, sign) {
  const size = Math.hypot(flexion, abduction);
  if (size < 1e-8) return [0, -1, 0];
  const theta = Math.min(179.99, size) * R;
  return [
    ((sign * abduction) / size) * Math.sin(theta),
    -Math.cos(theta),
    (flexion / size) * Math.sin(theta),
  ];
}
const jointSwing = (upper, sign, arm) => (arm ? swing(upper, sign) : hipSwing(upper, sign));
function neutralHinge(upper, sign, arm) {
  if (arm) return transport([-1, 0, 0], [0, -1, 0], upper);
  const angles = hipSwing(upper, sign);
  return hipNeutralHinge(angles.flexion, angles.abduction, sign);
}
function limb(j, side, arm) {
  const sign = side === 'L' ? 1 : -1;
  const b = basis(j, arm);
  // A reaching shoulder blade turns the socket toward the chest midline.
  // Measure humeral rotation in that socket frame; keep the elbow hinge and ROM.
  const protraction = arm && j['h' + side].shoulderProtraction;
  if (protraction) {
    const yaw = -sign * protraction * R;
    b.x = rotate(b.x, b.y, yaw);
    b.z = rotate(b.z, b.y, yaw);
  }
  const start = j[(arm ? 'sh' : 'hip') + side];
  const mid = j[(arm ? 'el' : 'knee') + side];
  const end = arm ? j['h' + side].w : j['foot' + side].p;
  const upper = local(nrm(sub(mid, start)), b),
    fore = local(nrm(sub(end, mid)), b);
  const flexion = angle(upper, fore);
  const neutral = neutralHinge(upper, sign, arm);
  let hinge = nrm(cross(upper, fore));
  if (len(hinge) < 1e-6) hinge = neutral;
  return {
    sign,
    b,
    start,
    mid,
    end,
    upper,
    fore,
    hinge,
    flexion,
    length1: len(sub(mid, start)),
    length2: len(sub(end, mid)),
    swing: jointSwing(upper, sign, arm),
    rotation: sign * degrees(signedAngle(neutral, hinge, upper)),
    roll: arm
      ? sign * degrees(signedAngle(cross(hinge, fore), local(j['h' + side].t, b), fore))
      : 0,
  };
}
// Only swivel the knee to preserve a reachable ankle. Searching around a
// raised leg or a folding arm can jump between opposite hinge solutions.
function limitedLeg(l) {
  const profile = JOINT_LIMITS.hip;
  if (
    l.flexion > JOINT_LIMITS.knee.flexion[1] ||
    l.swing.flexion < profile.flexion[0] ||
    l.swing.flexion > profile.flexion[1]
  )
    return l;
  const cost = (candidate) => {
    let total = 0;
    for (const [value, range] of [
      [candidate.swing.flexion, profile.flexion],
      [candidate.swing.abduction, profile.abduction],
      [candidate.rotation, profile.rotation],
    ])
      total += Math.max(0, range[0] - value, value - range[1]) ** 2;
    return total;
  };
  if (cost(l) < 1e-12) return l;
  const reach = add(mul(l.upper, l.length1), mul(l.fore, l.length2));
  const axis = nrm(reach);
  function candidate(radians) {
    const upper = rotate(l.upper, axis, radians),
      fore = rotate(l.fore, axis, radians);
    const hinge = nrm(cross(upper, fore));
    const neutral = neutralHinge(upper, l.sign, false);
    return {
      ...l,
      upper,
      fore,
      hinge,
      swing: jointSwing(upper, l.sign, false),
      rotation: l.sign * degrees(signedAngle(neutral, hinge, upper)),
    };
  }
  let best,
    bestAngle = Infinity;
  for (const sign of [-1, 1]) {
    for (let step = 1; step <= 36; step++) {
      const a = (step * Math.PI) / 36;
      if (a > bestAngle + Math.PI / 36) break;
      if (cost(candidate(sign * a)) > 1e-12) continue;
      let lo = a - Math.PI / 36,
        hi = a;
      for (let n = 0; n < 18; n++) {
        const mid = (lo + hi) / 2;
        if (cost(candidate(sign * mid)) <= 1e-12) hi = mid;
        else lo = mid;
      }
      if (hi < bestAngle) {
        bestAngle = hi;
        best = candidate(sign * hi);
      }
      break;
    }
  }
  return best ?? l;
}
// Knee axial ROM shrinks near extension. These interpolated limits are an
// animation policy informed by the 1983 rotational-motion experiment, not a
// claim that every intermediate angle is a measured clinical bound.
export function kneeRotationRange(flexion) {
  const t = clamp((flexion - 5) / 25, 0, 1);
  return [-23 - 22 * t, 10 + 15 * t];
}
// The planted-foot lunge is not the unloaded clinical ankle test. See the
// weight-bearing comparison studies in docs/kata-pose-corrections.md.
export function ankleDorsiflexionRange(foot) {
  const contact = clamp((0.16 - foot.p[1]) / 0.09, 0, 1);
  return [JOINT_LIMITS.ankle.dorsiflexion[0], 20 + 20 * contact];
}
function footAngles(j, side, leg) {
  const foot = j['foot' + side],
    up = mul(leg.fore, -1);
  const forward = nrm(cross(leg.fore, leg.hinge));
  const d = local(foot.d, leg.b),
    u = local(foot.u, leg.b);
  const heading = nrm(ortho(d, up));
  const yaw = degrees(signedAngle(forward, heading, up));
  const lateral = nrm(cross(up, heading));
  const dorsiflexion = degrees(Math.atan2(dot(d, up), len(ortho(d, up))));
  const zeroUp = nrm(cross(d, lateral));
  return {
    rotation: leg.sign * yaw,
    dorsiflexion,
    inversion: leg.sign * degrees(signedAngle(zeroUp, u, d)),
    toes: foot.toeLift ?? 0,
  };
}
// Use the same shin-relative axes for authored kicks and ROM projection.
export function orientFoot(fore, hinge, sign, rotation, pitch, roll) {
  const up = mul(fore, -1);
  const heading = rotate(nrm(cross(fore, hinge)), up, rotation * sign * R);
  const lateral = nrm(cross(up, heading));
  const d = rotate(heading, lateral, -pitch * R);
  return { d, u: rotate(nrm(cross(d, lateral)), d, roll * sign * R) };
}

export function legKey(j, side) {
  const leg = limb(j, side, false);
  const foot = footAngles(j, side, leg);
  return [
    leg.swing.flexion,
    leg.swing.abduction,
    leg.rotation,
    leg.flexion,
    foot.rotation,
    foot.dorsiflexion,
    foot.inversion,
  ];
}

// Return every measured coordinate, including compliant ones, so the auditor
// can report raw violations as well as independently remeasure final geometry.
export function measureJoints(j) {
  const entries = [];
  const record = (joint, axis, value, range, side = '') =>
    entries.push({ joint, axis, side, value, range });
  const b = basis(j, false),
    up = local(basis(j, true).y, b);
  record('trunk', 'flexion', degrees(Math.atan2(up[2], up[1])), JOINT_LIMITS.trunk.flexion);
  record(
    'trunk',
    'lateral',
    degrees(Math.atan2(up[0], Math.hypot(up[1], up[2]))),
    JOINT_LIMITS.trunk.lateral,
  );
  record('trunk', 'rotation', wrap(j.T - j.yaw), JOINT_LIMITS.trunk.rotation);
  record('neck', 'rotation', wrap(j.head - j.T), JOINT_LIMITS.neck.rotation);
  for (const side of ['L', 'R']) {
    for (const arm of [true, false]) {
      const l = limb(j, side, arm),
        name = arm ? 'shoulder' : 'hip';
      for (const axis of ['flexion', 'abduction'])
        record(name, axis, l.swing[axis], JOINT_LIMITS[name][axis], side);
      record(name, 'rotation', l.rotation, JOINT_LIMITS[name].rotation, side);
      record(
        arm ? 'elbow' : 'knee',
        'flexion',
        l.flexion,
        JOINT_LIMITS[arm ? 'elbow' : 'knee'].flexion,
        side,
      );
      if (arm) record('forearm', 'rotation', l.roll, JOINT_LIMITS.forearm.rotation, side);
      else {
        const f = footAngles(j, side, l);
        record('knee', 'rotation', f.rotation, kneeRotationRange(l.flexion), side);
        record(
          'ankle',
          'dorsiflexion',
          f.dorsiflexion,
          ankleDorsiflexionRange(j['foot' + side]),
          side,
        );
        record('ankle', 'inversion', f.inversion, JOINT_LIMITS.ankle.inversion, side);
        record('toes', 'flexion', f.toes, JOINT_LIMITS.toes.flexion, side);
      }
    }
  }
  return entries;
}
export const jointViolations = (j, tolerance = 0.01) =>
  measureJoints(j).filter(
    ({ value, range }) =>
      !Number.isFinite(value) || value < range[0] - tolerance || value > range[1] + tolerance,
  );

// Project the articulated landmark model into its configured ROM. Always work
// on copies: held keyframes are cached and must never be modified by drawing.
export function constrainJoints(source) {
  const j = { ...source };
  const bounded = (value, range) => clamp(value, ...range);
  const pelvis = basis(j, false),
    oldTorso = basis(j, true);
  const up = local(oldTorso.y, pelvis);
  const pitch = bounded(degrees(Math.atan2(up[2], up[1])), JOINT_LIMITS.trunk.flexion) * R;
  const lean =
    bounded(degrees(Math.atan2(up[0], Math.hypot(up[1], up[2]))), JOINT_LIMITS.trunk.lateral) * R;
  j.T = j.yaw + bounded(wrap(j.T - j.yaw), JOINT_LIMITS.trunk.rotation);
  const height = Math.hypot(j.lean[0], j.S[1] - j.pel[1], j.lean[2]);
  const newUp = world(
    [Math.sin(lean), Math.cos(lean) * Math.cos(pitch), Math.cos(lean) * Math.sin(pitch)],
    pelvis,
  );
  const torsoChanged =
    len(sub(oldTorso.y, newUp)) > 1e-10 || Math.abs(wrap(j.T - source.T)) > 1e-10;
  if (torsoChanged) j.S = add(j.S, mul(sub(newUp, oldTorso.y), height));
  j.lean = torsoChanged ? add(source.lean, mul(sub(newUp, oldTorso.y), height)) : source.lean;
  const newTorso = basis(j, true);
  for (const key of ['shL', 'shR', 'elL', 'elR'])
    j[key] = add(j.pel, world(local(sub(source[key], source.pel), oldTorso), newTorso));
  for (const side of ['L', 'R']) {
    const h = source['h' + side];
    j['h' + side] = {
      ...h,
      w: add(j.pel, world(local(sub(h.w, source.pel), oldTorso), newTorso)),
      f: world(local(h.f, oldTorso), newTorso),
      t: world(local(h.t, oldTorso), newTorso),
    };
  }
  j.head = j.T + bounded(wrap(source.head - source.T), JOINT_LIMITS.neck.rotation);
  for (const side of ['L', 'R'])
    for (const arm of [true, false]) {
      const original = limb(j, side, arm),
        profile = JOINT_LIMITS[arm ? 'shoulder' : 'hip'];
      const l = arm ? original : limitedLeg(original);
      const upper = (arm ? direction : hipDirection)(
        bounded(l.swing.flexion, profile.flexion),
        bounded(l.swing.abduction, profile.abduction),
        l.sign,
      );
      const neutral = neutralHinge(upper, l.sign, arm);
      const hinge = rotate(neutral, upper, bounded(l.rotation, profile.rotation) * l.sign * R);
      const flex = bounded(l.flexion, JOINT_LIMITS[arm ? 'elbow' : 'knee'].flexion);
      const fore = rotate(upper, hinge, flex * R);
      const mid = add(l.start, mul(world(upper, l.b), l.length1));
      const end = add(mid, mul(world(fore, l.b), l.length2));
      j[(arm ? 'el' : 'knee') + side] = mid;
      if (arm) {
        const thumb = rotate(
          cross(hinge, fore),
          fore,
          bounded(l.roll, JOINT_LIMITS.forearm.rotation) * l.sign * R,
        );
        j['h' + side] = { ...j['h' + side], w: end, f: world(fore, l.b), t: world(thumb, l.b) };
      } else {
        const foot = footAngles(j, side, l);
        const { d, u } = orientFoot(
          fore,
          hinge,
          l.sign,
          bounded(foot.rotation, kneeRotationRange(flex)),
          bounded(foot.dorsiflexion, ankleDorsiflexionRange({ p: end })),
          bounded(foot.inversion, JOINT_LIMITS.ankle.inversion),
        );
        j['foot' + side] = {
          ...j['foot' + side],
          p: end,
          d: world(d, l.b),
          u: world(u, l.b),
          toeLift: bounded(foot.toes, JOINT_LIMITS.toes.flexion),
        };
      }
    }
  return j;
}
