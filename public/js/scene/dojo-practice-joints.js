import { solve } from '../core/kinematics.js';
import { constrainJoints } from '../core/joint-limits.js';
import { nrm } from '../core/math.js';

// These simple standing drills keep the soles level through their short steps.
export function dojoPracticeJoints(pose) {
  const joints = constrainJoints(solve(pose));
  for (const side of ['L', 'R']) {
    const foot = joints['foot' + side];
    foot.d = nrm([foot.d[0], 0, foot.d[2]]);
    foot.u = [0, 1, 0];
    foot.toeLift = 0;
  }
  return joints;
}
