import { repairKentoShoulders } from './kento-shoulders.js';
import { prepareSensei } from './sensei.js';
import { palmFrame } from '../core/poses.js';
import { createMpfbFeet, fitSupportFoot } from './mpfb-feet.js';
import { createForearmTwist } from './mpfb-forearm-twist.js';
import { createMpfbHands, prepareHandSkin } from './mpfb-hands.js';
import { fitConstrainedMpfbArms } from './mpfb-arm-fit.js';
import { refineMpfbEyes } from './mpfb-eyes.js';
import { prepareNeckSkin } from './mpfb-neck.js';

// Retarget solved karate landmarks onto an authored MPFB game_engine skeleton.
// Skinning, topology, face, hair, hands, and clothes all come from the GLB asset.
export function createMpfbCharacter({ THREE, scene, root, metadata, studentRest }) {
  const isKento = metadata.rig === 'kento-mixamo';
  const isSensei = metadata.appearance === 'sensei';
  if (isSensei) root.name = 'character-sensei';
  else if (isKento) root.name = 'character-kento';
  else root.name = metadata.rig === 'karate-mpfb' ? 'character-karate' : 'character-mpfb';
  refineMpfbEyes({ THREE, root });
  root.updateMatrixWorld(true);
  const bones = new Map(),
    rest = studentRest || new Map();
  const v = (a) => new THREE.Vector3(...a);
  const up = new THREE.Vector3(0, 1, 0),
    forward = new THREE.Vector3(0, 0, 1);
  const matrix = new THREE.Matrix4();
  root.traverse((object) => {
    if (object.isBone) bones.set(object.name, object);
    if (object.isMesh) {
      object.castShadow = true;
      // Keep the thin, overlapping hair/clothing surfaces free of shadow acne.
      object.receiveShadow = false;
      // A posed skinned mesh can extend beyond its bind-pose bounding sphere.
      object.frustumCulled = false;
    }
  });
  function frame(direction, reference) {
    const y = direction.clone().normalize();
    let z = reference.clone().addScaledVector(y, -reference.dot(y));
    if (z.lengthSq() < 1e-8) {
      z = Math.abs(y.y) < 0.9 ? up.clone() : forward.clone();
      z.addScaledVector(y, -z.dot(y));
    }
    z.normalize();
    return new THREE.Quaternion().setFromRotationMatrix(matrix.makeBasis(y.clone().cross(z), y, z));
  }
  if (!studentRest)
    for (const [name, bone] of bones) {
      const data = metadata.bones[name];
      if (!data) throw new Error(`Missing MPFB bind data: ${name}`);
      const position = bone.getWorldPosition(new THREE.Vector3());
      const direction = v(data.tail).sub(position);
      rest.set(name, {
        position,
        direction,
        worldQuaternion: bone.getWorldQuaternion(new THREE.Quaternion()),
        localQuaternion: bone.quaternion.clone(),
        localPosition: bone.position.clone(),
      });
    }
  const required = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head'];
  for (const side of ['l', 'r'])
    for (const part of [
      'clavicle',
      'upperarm',
      'lowerarm',
      'hand',
      'thigh',
      'calf',
      'foot',
      'ball',
    ])
      required.push(`${part}_${side}`);
  for (const name of required) if (!bones.has(name)) throw new Error(`Missing MPFB bone: ${name}`);

  function place(name, position, quaternion, parentRotation) {
    const bone = bones.get(name),
      parent = bone.parent;
    parent.updateWorldMatrix(true, false);
    bone.position.copy(parent.worldToLocal(position.clone()));
    bone.quaternion.copy(
      (parentRotation?.clone() ?? parent.getWorldQuaternion(new THREE.Quaternion()))
        .invert()
        .multiply(quaternion),
    );
    bone.updateMatrix();
    bone.updateWorldMatrix(false, false);
  }
  function aim(name, start, end, reference = forward, restReference = forward) {
    const bind = rest.get(name);
    const q = frame(end.clone().sub(start), reference)
      .multiply(frame(bind.direction, restReference).invert())
      .multiply(bind.worldQuaternion);
    place(name, start, q);
  }
  const updateUniform = isSensei && !studentRest ? prepareSensei(THREE, root, rest) : null;
  if (!studentRest) prepareNeckSkin({ THREE, root, bones, rest, isSensei });
  if (!isKento && !studentRest) prepareHandSkin(THREE, root, rest);
  const poseHand = createMpfbHands({ THREE, rest, aim, place, isKento, isSensei });
  const updateFeet = isKento || studentRest ? null : createMpfbFeet({ THREE, root, bones, rest });
  if (isKento && !studentRest) repairKentoShoulders(THREE, root);
  const updateForearms = createForearmTwist({ THREE, root, bones, rest, prepared: !!studentRest });
  const armPlanes = {};
  const kneePlanes = {};
  const toeAxes = {};
  for (const side of ['l', 'r']) {
    const toe = rest.get('ball_' + side);
    const alongFoot = toe.position.clone().sub(rest.get('foot_' + side).position);
    // Work in the toe bone's bind frame so both feet lift toward the instep.
    toeAxes[side] = alongFoot
      .cross(up)
      .normalize()
      .applyQuaternion(toe.worldQuaternion.clone().invert());
    armPlanes[side] = rest
      .get('upperarm_' + side)
      .direction.clone()
      .cross(rest.get('lowerarm_' + side).direction)
      .normalize();
    // Kento's straight bind legs bow sideways. Their tiny geometric bend is
    // not the knee's flexion plane and was twisting the femur into the groin.
    kneePlanes[side] = isKento
      ? forward
          .clone()
          .cross(rest.get('thigh_' + side).direction)
          .normalize()
      : rest
          .get('thigh_' + side)
          .direction.clone()
          .cross(rest.get('calf_' + side).direction)
          .normalize();
  }
  scene?.add(root);
  const shoulderCenter = rest
    .get('upperarm_l')
    .position.clone()
    .add(rest.get('upperarm_r').position)
    .multiplyScalar(0.5);
  const pelvisBind = rest.get('pelvis').position;
  const hipCenterBind = rest
    .get('thigh_l')
    .position.clone()
    .add(rest.get('thigh_r').position)
    .multiplyScalar(0.5);
  const waistAboveHips = isKento ? pelvisBind.clone().sub(hipCenterBind) : new THREE.Vector3();
  const shoulderOffset = shoulderCenter.clone().sub(pelvisBind);
  const torsoHeight = shoulderCenter.y - pelvisBind.y;
  const spineNames = ['pelvis', 'spine_01', 'spine_02', 'spine_03'];
  const spineTwist = [0, 0.35, 0.7, 1];
  const yawRotation = (degrees) =>
    new THREE.Quaternion().setFromAxisAngle(up, (degrees * Math.PI) / 180);
  function torsoPoint(bindPosition, pel, shoulder, rotation, authoredLean, fold) {
    const offset = bindPosition.clone().sub(pelvisBind);
    const heightFraction = offset.y / torsoHeight;
    offset.y = heightFraction * (shoulder.y - pel.y);
    if (isKento) {
      // Align the torso's shoulder line to the solved chest. Keeping the old
      // backward bind offset while moving the neck to the new shoulder line
      // made the neck project forward out of the jacket.
      offset.x -= shoulderOffset.x * heightFraction;
      offset.z -= shoulderOffset.z * heightFraction;
    }
    if (fold) {
      offset.y = heightFraction * shoulder.distanceTo(pel);
      return offset.applyQuaternion(rotation).applyQuaternion(fold).add(pel);
    }
    offset.applyQuaternion(rotation);
    // Preserve the sagittal curve and add the authored torso lean gradually.
    offset.x += authoredLean.x * heightFraction;
    offset.z += authoredLean.z * heightFraction;
    return offset.add(pel);
  }
  function draw(j, dt = 1 / 60) {
    // Dojo drills have their own planted contacts and deep kneeling poses.
    if (!studentRest) j = fitConstrainedMpfbArms(j);
    const pel = v(j.pel),
      shoulder = v(j.S),
      fwd = v([Math.sin((j.T * Math.PI) / 180), 0, Math.cos((j.T * Math.PI) / 180)]);
    const hipRotation = yawRotation(j.yaw);
    const upperRotation = yawRotation(j.T);
    if (isKento) {
      // Mixamo's Hips joint is the waist, 4 cm above the actual hip sockets.
      // Preserve that attachment rather than pulling the upper thigh mesh up.
      const hipTilt = new THREE.Quaternion().setFromUnitVectors(
        up,
        new THREE.Vector3(j.pelvicTilt?.[0] || 0, 1, j.pelvicTilt?.[2] || 0).normalize(),
      );
      pel.add(waistAboveHips.clone().applyQuaternion(hipTilt.multiply(hipRotation)));
    }
    const authoredLean = v(j.lean);
    // In a full forward fold the shoulders can fall below the hips. Rotate
    // the bind spine as a unit instead of scaling its vertical span to zero.
    const fold = j.torsoUp && new THREE.Quaternion().setFromUnitVectors(up, v(j.torsoUp));
    const lean =
      fold ||
      new THREE.Quaternion().setFromUnitVectors(
        up,
        new THREE.Vector3(authoredLean.x, shoulder.y - pel.y, authoredLean.z).normalize(),
      );
    // Spine bones are not a straight chain in the authored rig. Keep each bind
    // rotation and curved offset; only distribute the hip-to-chest twist.
    spineNames.forEach((name, index) => {
      const rotation = hipRotation.clone().slerp(upperRotation, spineTwist[index]);
      const position = torsoPoint(
        rest.get(name).position,
        pel,
        shoulder,
        rotation,
        authoredLean,
        fold,
      );
      place(
        name,
        position,
        (name === 'pelvis' && j.pelvicTilt
          ? new THREE.Quaternion().setFromUnitVectors(
              up,
              new THREE.Vector3(j.pelvicTilt[0], 1, j.pelvicTilt[2]).normalize(),
            )
          : lean.clone()
        )
          .multiply(rotation)
          .multiply(rest.get(name).worldQuaternion),
      );
    });
    const headLean = fold
      ? new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(1, 0, 0),
          THREE.MathUtils.degToRad(j.bow),
        )
      : j.pelvicTilt
        ? new THREE.Quaternion()
        : lean;
    const headYaw = yawRotation(j.head);
    const headRotation = headLean.clone().multiply(headYaw);
    // Approximate the upper cervical contribution (~60% of the turn, PMID
    // 30990826) at the skull base. Turning the whole link from the shoulders
    // swings the head sideways by its full forward bind offset.
    const neckRotation = headLean.clone().multiply(upperRotation.clone().slerp(headYaw, 0.4));
    const neckPosition = rest
      .get('neck_01')
      .position.clone()
      .sub(shoulderCenter)
      .applyQuaternion(lean.clone().multiply(upperRotation))
      .add(shoulder);
    place('neck_01', neckPosition, neckRotation.multiply(rest.get('neck_01').worldQuaternion));
    const neck = bones.get('neck_01');
    const headPosition = neck.localToWorld(rest.get('head').localPosition.clone());
    place('head', headPosition, headRotation.clone().multiply(rest.get('head').worldQuaternion));
    for (const [side, key, sign] of [
      ['l', 'L', 1],
      ['r', 'R', -1],
    ]) {
      const sh = v(j['sh' + key]),
        elbow = v(j['el' + key]),
        hand = j['h' + key];
      const wrist = v(hand.w),
        thumb = v(hand.t),
        handForward = v(hand.f);
      const hip = v(j['hip' + key]),
        knee = v(j['knee' + key]),
        foot = isKento || studentRest ? j['foot' + key] : fitSupportFoot(j, key);
      const ankle = v(foot.p),
        toeDirection = v(foot.d),
        instep = v(foot.u);
      const clavicle = torsoPoint(
        rest.get('clavicle_' + side).position,
        pel,
        shoulder,
        upperRotation,
        authoredLean,
        fold,
      );
      aim('clavicle_' + side, clavicle, sh, fwd);
      // A shared bend plane gives the elbow one hinge. Independent upper/forearm
      // roll frames previously twisted the skin into a thin candy-wrapper joint.
      const armPlane = elbow.clone().sub(sh).cross(wrist.clone().sub(elbow)).normalize();
      aim('upperarm_' + side, sh, elbow, armPlane, armPlanes[side]);
      aim('lowerarm_' + side, elbow, wrist, armPlane, armPlanes[side]);
      poseHand(side, palmFrame(hand, key), dt);
      // The IK solver keeps a small bend even at full extension. Its plane
      // fixes leg roll independently of where the torso or the toes point.
      const kneePlane = knee.clone().sub(hip).cross(ankle.clone().sub(knee)).normalize();
      aim('thigh_' + side, hip, knee, kneePlane, kneePlanes[side]);
      aim('calf_' + side, knee, ankle, kneePlane, kneePlanes[side]);
      const footBind = rest
        .get('ball_' + side)
        .position.clone()
        .sub(rest.get('foot_' + side).position);
      footBind.y = 0;
      footBind.normalize();
      const footFrame = new THREE.Quaternion().setFromRotationMatrix(
        matrix.makeBasis(instep.clone().cross(toeDirection), instep, toeDirection),
      );
      const restFrame = new THREE.Quaternion().setFromRotationMatrix(
        matrix.makeBasis(up.clone().cross(footBind), up, footBind),
      );
      place(
        'foot_' + side,
        ankle,
        footFrame.multiply(restFrame.invert()).multiply(rest.get('foot_' + side).worldQuaternion),
      );
      const ball = bones.get('ball_' + side);
      ball.quaternion.copy(rest.get('ball_' + side).localQuaternion);
      ball.rotateOnAxis(toeAxes[side], THREE.MathUtils.degToRad(foot.toeLift ?? 0));
    }
    updateFeet?.();
    updateForearms(dt);
    updateUniform?.(j, bones.get('pelvis'), dt);
    root.updateMatrixWorld(true);
  }
  return { group: root, draw, bones, rest };
}
