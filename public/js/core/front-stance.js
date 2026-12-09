import { FRONT_STANCE as F } from '../data/posture.js';
import { B, ft } from './poses.js';
import { cross } from './math.js';

// The rear hip socket moves backward during hanmi. Follow it with the root
// so the longer stance keeps a reachable, planted rear ankle at either heading.
export const frontStancePelvisZ = (hipYaw, frontZ = F.frontZ) =>
  frontZ - F.frontZ + F.pelvisZ + B.hipW * Math.sin((Math.abs(hipYaw) * Math.PI) / 180);
export function frontStance({
  front = 'L',
  frontZ = F.frontZ,
  torsoYaw = front === 'L' ? -45 : 45,
} = {}) {
  const sign = front === 'L' ? 1 : -1,
    hipYaw = torsoYaw * F.hipShare;
  const lead = ft(sign * F.halfWidth, frontZ),
    rear = ft(-sign * F.halfWidth, frontZ - F.frontZ + F.rearZ, sign * F.rearYaw);
  const L = front === 'L' ? lead : rear,
    R = front === 'R' ? lead : rear;
  return {
    frontStance: true,
    pel: [0, F.height, frontStancePelvisZ(hipYaw, frontZ), hipYaw],
    cy: torsoYaw - hipYaw,
    pelvicTilt: [0, 0, F.pelvicSlope],
    L,
    R,
    // Explicit hinge axes keep the knee solution identical in both playback
    // paths. These are axes, not kneecap-position guides.
    LA: cross(L.u, L.d),
    RA: cross(R.u, R.d),
  };
}
