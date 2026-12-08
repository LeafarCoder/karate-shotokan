import { add, sub, rotY } from './math.js';

const smooth = (t) => {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
};

// Respect bow (keirei), 30° from upright: https://jkawfmalta.com/rei/
const BOW_DEGREES = 30;

export function openingBowAngle(opening, time) {
  if (time < opening.down || time >= opening.upright) return 0;
  if (time < opening.bowed)
    return BOW_DEGREES * smooth((time - opening.down) / (opening.bowed - opening.down));
  if (time <= opening.rise) return BOW_DEGREES;
  return BOW_DEGREES * (1 - smooth((time - opening.rise) / (opening.upright - opening.rise)));
}

export const openingCuesBetween = (opening, from, to) =>
  opening.cues.filter((cue) => from < cue.time && to >= cue.time);

// Rotate the upper-body joints together around the hips: feet stay planted,
// arm lengths stay fixed, and the hands follow the thighs through the bow.
export function applyOpeningBow(joints, degrees) {
  if (!degrees) return joints;
  const radians = (degrees * Math.PI) / 180;
  const cosine = Math.cos(radians),
    sine = Math.sin(radians);
  const rotate = (vector) => {
    const [x, y, z] = rotY(vector, -joints.T);
    return rotY([x, y * cosine - z * sine, y * sine + z * cosine], joints.T);
  };
  const point = (position) => add(joints.pel, rotate(sub(position, joints.pel)));
  const result = { ...joints, bow: degrees };
  for (const key of ['S', 'shL', 'shR', 'elL', 'elR']) result[key] = point(joints[key]);
  for (const key of ['hL', 'hR']) {
    const hand = joints[key];
    result[key] = { ...hand, w: point(hand.w), f: rotate(hand.f), t: rotate(hand.t) };
  }
  result.lean = sub(result.S, add(joints.pel, [0, 0.52, 0]));
  return result;
}
