import { cross, len, nrm, rotate, rotY } from './math.js';

// Tilt is a world-space slope of the pelvis's up axis, independent of spine
// bend. A level pelvis remains the default for all existing choreography.
export function tiltVector(vector, tilt = [0, 0, 0]) {
  const up = nrm([tilt[0], 1, tilt[2]]),
    axis = cross([0, 1, 0], up);
  return len(axis) < 1e-10 ? vector : rotate(vector, nrm(axis), Math.acos(up[1]));
}
export const pelvicVector = (vector, yaw, tilt) => tiltVector(rotY(vector, yaw), tilt);
