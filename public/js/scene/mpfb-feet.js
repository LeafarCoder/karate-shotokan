import {
  legKey,
  kneeRotationRange,
  ankleDorsiflexionRange,
  JOINT_LIMITS,
  orientFoot,
} from '../core/joint-limits.js';
import { cross, sub, nrm, lerp } from '../core/math.js';

const clamp = (x, min, max) => Math.min(max, Math.max(min, x));

// The solver projects leg rotations independently. At a planted ankle that
// can leave the forefoot angled down into the mat. Approach a level sole in
// joint coordinates, retaining the permitted shin twist, pitch and roll.
export function fitSupportFoot(j, side) {
  const name = 'foot' + side,
    foot = j[name];
  if (foot.p[1] >= 0.12 || foot.u[1] < 0.5) return foot;
  const flat = { ...foot, d: nrm([foot.d[0], 0, foot.d[2]]), u: [0, 1, 0] };
  const key = legKey(j, side),
    goal = legKey({ ...j, [name]: flat }, side);
  const t = clamp((0.12 - foot.p[1]) / 0.05, 0, 1) * clamp((foot.u[1] - 0.5) / 0.3, 0, 1);
  const blend = (axis, range) => lerp(key[axis], clamp(goal[axis], ...range), t * t * (3 - 2 * t));
  const knee = j['knee' + side];
  const shin = nrm(sub(foot.p, knee));
  const hinge = nrm(cross(sub(knee, j['hip' + side]), shin));
  return {
    ...foot,
    ...orientFoot(
      shin,
      hinge,
      side === 'L' ? 1 : -1,
      blend(4, kneeRotationRange(key[3])),
      blend(5, ankleDorsiflexionRange(foot)),
      blend(6, JOINT_LIMITS.ankle.inversion),
    ),
  };
}

export function createMpfbFeet({ THREE, root, bones, rest }) {
  const skin = root.getObjectByName('MPFB_Human');
  const { skinIndex, skinWeight } = skin.geometry.attributes;
  const p = new THREE.Vector3();
  const updates = [];
  for (const side of ['l', 'r']) {
    const foot = bones.get('foot_' + side),
      ball = bones.get('ball_' + side);
    const bind = rest.get(ball.name),
      footBind = rest.get(foot.name);
    const forward = bind.position.clone().sub(footBind.position);
    forward.y = 0;
    forward.normalize();
    // The exported toe pivot is 8 mm above the floor, just under the pad.
    // Raise the rotation centre into the joint without moving the rest mesh.
    const delta = new THREE.Vector3(0, 0.011, 0).divide(foot.getWorldScale(new THREE.Vector3()));
    const pivot = delta.clone().applyQuaternion(footBind.worldQuaternion.clone().invert());
    const local = delta.clone().applyQuaternion(bind.worldQuaternion.clone().invert());
    const ankleIndex = skin.skeleton.bones.indexOf(foot),
      toeIndex = skin.skeleton.bones.indexOf(ball);
    for (let i = 0; i < skinIndex.count; i++) {
      p.fromBufferAttribute(skin.geometry.attributes.position, i).applyMatrix4(skin.bindMatrix);
      if (p.y > 0.08 || p.x * bind.position.x <= 0) continue;
      const along = p.sub(bind.position).dot(forward);
      if (along < -0.05) continue;
      const w = THREE.MathUtils.smoothstep(along, -0.035, 0.043);
      skinIndex.setXYZW(i, ankleIndex, toeIndex, 0, 0);
      skinWeight.setXYZW(i, 1 - w, w, 0, 0);
    }
    const offset = new THREE.Vector3();
    updates.push(() => {
      ball.position
        .copy(bind.localPosition)
        .add(pivot)
        .sub(offset.copy(local).applyQuaternion(ball.quaternion));
    });
  }
  return () => {
    for (const update of updates) update();
  };
}
