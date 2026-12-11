import { blendKneeAxis } from './leg-motion.js';
import { impactProgress, smoothProgress, armProgress, forearmProgress } from './motion-dynamics.js';
import { interpolateKataJoints } from './kata-joint-motion.js';
import { orientKataFeet, pivotKataFeet } from './kata-foot-motion.js';
import { interpolateArms } from './arm-motion.js';
import { lerpPose } from './poses.js';

/* ================= evaluation ================= */
const ease = {
  io: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t) => 1 - Math.pow(1 - t, 3),
};
function seqDuration(fr) {
  return fr.reduce((s, f) => s + f.t + f.h, 0);
}
ease.in2 = (t) => 2 * t * t - t * t * t; // starts at rest, arrives with speed
ease.out2 = (t) => 1 - ease.in2(1 - t); // leaves with speed, arrives at rest
function segEase(fr, i) {
  const f = fr[i],
    fromRest = fr[i - 1].h > 0 || i === 1,
    toRest = f.h > 0 || i === fr.length - 1;
  if (f.dynamics)
    return ['slow', 'flow'].includes(f.dynamics.kind) ? smoothProgress : impactProgress;
  if (f.kime)
    return fromRest ? (t) => Math.pow(t, 1.75) : (t) => 0.45 * t + 0.55 * Math.pow(t, 2.3); // accelerate, stop sharply
  if (fromRest && toRest) return ease.io;
  if (fromRest) return ease.in2;
  if (toRest) return ease.out2;
  return (t) => t;
}
function evalSeq(fr, time) {
  const tot = seqDuration(fr);
  let tt = ((time % tot) + tot) % tot;
  for (let i = 0; i < fr.length; i++) {
    const f = fr[i];
    if (i > 0) {
      if (tt < f.t) {
        const fraction = tt / f.t,
          from = fr[i - 1].p;
        const pose = lerpPose(from, f.p, fraction, segEase(fr, i));
        if (f.p.kataClearance) {
          pose.kataClearance = true;
          if (f.p.kataPivot)
            pivotKataFeet(pose, from, f.p, segEase(fr, i)(fraction), f.p.kataPivot);
          if (pose.authoredLegAxes)
            for (const side of ['L', 'R'])
              pose[side + 'K'] = blendKneeAxis(
                from[side + 'K'],
                f.p[side + 'K'],
                segEase(fr, i)(fraction),
              );
          orientKataFeet(pose, from, f.p, segEase(fr, i)(fraction));
          const progress = f.dynamics
            ? armProgress(fraction, f.dynamics)
            : segEase(fr, i)(fraction);
          const turns = f.dynamics
            ? Object.fromEntries(
                ['L', 'R'].map((s) => [
                  s,
                  forearmProgress(fraction, from[s + 'H'], f.p[s + 'H'], f.dynamics),
                ]),
              )
            : undefined;
          interpolateKataJoints(
            pose,
            from,
            f.p,
            progress,
            turns,
            f.leadingArm ?? fr[i - 1].leadingArm,
          );
        } else if (f.jointArms)
          interpolateArms(
            pose,
            from,
            f.p,
            fraction * fraction * (3 - 2 * fraction),
            f.closeChamber,
          );
        if (f.closeChamber) {
          for (const key of ['LH', 'RH']) {
            if (Boolean(from[key].hikite) !== Boolean(f.p[key].hikite)) {
              // Fade into and out of the side-of-body path at each held pose.
              const u = Math.min(1, fraction / 0.14, (1 - fraction) / 0.14);
              pose[key].chamberBlend = u * u * (3 - 2 * u);
            }
          }
        }
        return {
          pose,
          label: f.p.label,
          kime: false,
          idx: i,
          moving: true,
        };
      }
      tt -= f.t;
    }
    if (tt < f.h) return { pose: f.p, label: f.p.label, kime: f.kime, idx: i, moving: false };
    tt -= f.h;
  }
  const l = fr[fr.length - 1];
  return { pose: l.p, label: l.p.label, kime: l.kime, idx: fr.length - 1, moving: false };
}

export { ease, seqDuration, segEase, evalSeq };
