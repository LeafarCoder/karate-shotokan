import { add, mul, sub } from '../core/math.js';

// Widths relative to the lesson model. Each member keeps the same silhouette
// in Figura and in the imported uniforms, even when the class is rebuilt.
export const dojoProfiles = {
  'oi-front': { cut: 'part', chest: 1.14, waist: 0.96, arms: 1.15, legs: 1.05 },
  'oi-rear': {
    cut: 'puff',
    female: true,
    chest: 0.94,
    waist: 0.88,
    hips: 1.04,
    arms: 0.94,
    legs: 1.06,
  },
  'age-front': {
    cut: 'braid',
    female: true,
    chest: 0.83,
    waist: 0.79,
    hips: 0.92,
    arms: 0.8,
    legs: 0.9,
  },
  'age-rear': { cut: 'crew', chest: 1.08, waist: 1.22, arms: 1.07, legs: 1.14 },
  'high-attacker': { cut: 'quiff', chest: 0.98, waist: 0.87, arms: 0.98, legs: 0.88 },
  'high-defender': { cut: 'fade', chest: 1.16, waist: 1.1, arms: 1.22, legs: 1.12 },
  'middle-attacker': {
    cut: 'chignon',
    female: true,
    chest: 0.98,
    waist: 1.02,
    hips: 1.13,
    arms: 1.01,
    legs: 1.12,
  },
  'middle-defender': {
    cut: 'buzz',
    chest: 1.01,
    waist: 1.15,
    arms: 1.03,
    legs: 1.18,
  },
};

// Distribute the change of socket spacing along each limb. The wrists
// and planted feet stay exactly on the drill's authored contact targets.
export function fitDojoBuild(joints, build) {
  const pose = { ...joints };
  for (const side of ['L', 'R']) {
    const shoulder = mul(sub(joints['sh' + side], joints.S), build.chest - 1);
    const hip = mul(
      sub(joints['hip' + side], joints.pel),
      ((build.hips ?? build.waist) - 1) * 0.55,
    );
    pose['sh' + side] = add(joints['sh' + side], shoulder);
    pose['el' + side] = add(joints['el' + side], mul(shoulder, 0.5));
    pose['hip' + side] = add(joints['hip' + side], hip);
    pose['knee' + side] = add(joints['knee' + side], mul(hip, 0.5));
  }
  return pose;
}

// Apply the same cross-section change to every weighted layer (including
// lapels, belt, emblem and skin). Only the student's inverse bind matrices
// change. Bone lengths, other students and shared vertex buffers stay intact.
export function studentBind(THREE, source, build) {
  if (!build) return source.boneInverses;
  const { chest, waist, hips = waist, arms, legs } = build;
  return source.boneInverses.map((inverse, i) => {
    const name = source.bones[i].name;
    // The torso is centred on X in both exports. Scale in bind coordinates
    // so the pelvic tilt doesn't tip the belt or stretch the spine.
    if (name === 'pelvis' || name.startsWith('spine_') || name.startsWith('clavicle_')) {
      const width =
        name === 'pelvis'
          ? hips
          : name === 'spine_01'
            ? waist
            : name === 'spine_02'
              ? (chest + waist) / 2
              : chest;
      const depth = 1 + (width - 1) * 0.8;
      return inverse.clone().multiply(new THREE.Matrix4().makeScale(width, 1, depth));
    }
    // Local Y runs down each limb, including the forearm twist helpers.
    let radius = 1;
    if (name.startsWith('upperarm_')) radius = arms;
    else if (name.startsWith('lowerarm_')) radius = 1 + (arms - 1) * 0.68;
    else if (name.startsWith('thigh_')) radius = legs;
    else if (name.startsWith('calf_')) radius = 1 + (legs - 1) * 0.72;
    else if (name === 'neck_01') radius = (build.female ? 0.84 : 1) + (chest - 1) * 0.55;
    if (radius === 1) return inverse;
    return new THREE.Matrix4().makeScale(radius, 1, radius).multiply(inverse);
  });
}
