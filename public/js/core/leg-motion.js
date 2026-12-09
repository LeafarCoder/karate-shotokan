import { sub, cross, nrm, mul, rotate, dot, len, ortho, signedAngle } from './math.js';
import { kataBasisQuaternion, blendKataOrientation, turnKataVector } from './kata-foot-motion.js';

// Let a raised foot follow the shin's bend plane while the knee has its own
// authored path. The ankle plantarflexes for the blade-of-foot snap; it must
// not independently twist the knee to satisfy a fixed world-space sole normal.
export function alignSwingFoot(foot, hip, knee, amount) {
  if (!amount) return foot;
  const shin = nrm(sub(foot.p, knee));
  const hinge = nrm(cross(nrm(sub(knee, hip)), shin));
  const angle = (35 * Math.PI) / 180;
  const target = {
    d: rotate(nrm(cross(shin, hinge)), hinge, angle),
    u: rotate(mul(shin, -1), hinge, angle),
  };
  const q = blendKataOrientation(kataBasisQuaternion(foot), kataBasisQuaternion(target), amount);
  return { ...foot, d: turnKataVector(q, [0, 0, 1]), u: turnKataVector(q, [0, 1, 0]) };
}

// Transport a bend plane without shrinking opposite direction vectors to zero.
export function blendKneeAxis(a, b, t) {
  const axis = cross(a, b),
    angle = Math.atan2(len(axis), dot(a, b));
  const fallback = cross(a, Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
  return rotate(a, nrm(len(axis) > 1e-8 ? axis : fallback), angle * t);
}

// Keep an independently moving knee and its airborne foot in the same bend
// plane, preserving the authored ankle pitch instead of twisting the knee.
export function alignBendFoot(foot, hip, knee) {
  if (!foot.bendAligned) return foot;
  const shin = nrm(sub(foot.p, knee)),
    hinge = nrm(cross(sub(knee, hip), shin));
  const lateral = nrm(ortho(cross(foot.u, foot.d), shin));
  const turn = signedAngle(lateral, hinge, shin) * Number(foot.bendAligned);
  return { ...foot, d: rotate(foot.d, shin, turn), u: rotate(foot.u, shin, turn) };
}
