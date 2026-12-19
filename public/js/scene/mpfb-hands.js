// A seiken-style closure: adducted fingers, folded distal joints, thumb outside.
// Segment lengths and knuckle positions come from the authored MPFB skeleton.
import { handForm } from '../core/hand-gestures.js';
import { JOINT_LIMITS } from '../core/joint-limits.js';

// Degrees in the palm frame. The first three angles orient the entire
// thumb at its base. The last two are inward flexion at the MCP and IP.
// The clearance offsets are strongest while the fingertips pass the pad.
const thumbKeys = {
  sensei: {
    closed: [25.1, 64.6, 31.2, 31.3, 74.2],
    open: [85.1, 31, -17.4, 74.4, 72.9],
    clearance: [12, 8, -15, -22, -18],
  },
  mpfb: {
    closed: [44.8, 48.5, -12.1, 41.2, 53.8],
    open: [83.7, 35.8, -6.9, 68.9, 70.2],
    clearance: [16, 2, 4, -4, -20],
  },
  kento: {
    closed: [64, 52.6, -21.7, 58.4, 32.2],
    open: [53.6, 21, 10.3, 47.8, 56.1],
    clearance: [4, 6, -4, -28, -26],
  },
};

export function prepareHandSkin(THREE, root, rest) {
  const mesh = root.getObjectByName('MPFB_Human');
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
  const point = new THREE.Vector3();
  // Spread the bend over the pad around each finger joint. A hard
  // weight boundary pinches the two sides together on a deep curl.
  const digits = new Map();
  for (const side of ['l', 'r'])
    for (const digit of ['index', 'middle', 'ring', 'pinky']) {
      const ids = [1, 2, 3].map((i) =>
        mesh.skeleton.bones.findIndex((b) => b.name === digit + '_0' + i + '_' + side),
      );
      const links = ids.map((i) => rest.get(mesh.skeleton.bones[i].name));
      const mid = links[1],
        unit = mid.direction.clone().normalize();
      const transform = mesh.skeleton.bones[ids[1]].matrixWorld
        .clone()
        .multiply(mesh.skeleton.boneInverses[ids[1]])
        .multiply(mesh.bindMatrix);
      const data = { ids, transform, unit, origin: mid.position, length: mid.direction.length() };
      for (const id of ids) digits.set(id, data);
    }
  for (let i = 0; i < position.count; i++) {
    let j = i * 4;
    for (let n = j + 1; n < 4 * i + 4; n++) if (skinWeight.array[n] > skinWeight.array[j]) j = n;
    const digit = digits.get(skinIndex.array[j]);
    if (!digit) continue;
    const { ids, transform, unit, origin, length } = digit;
    const d = point.fromBufferAttribute(position, i).applyMatrix4(transform).sub(origin).dot(unit);
    const radius = Math.min(length * 0.68, 0.017);
    if (d < -radius) continue;
    let total = 0;
    for (let n = i * 4; n < i * 4 + 4; n++)
      if (ids.includes(skinIndex.array[n])) total += skinWeight.array[n];
    // Retain original weights at the web between adjacent fingers.
    if (total < 0.64) continue;
    const pip = THREE.MathUtils.clamp(0.5 + (0.5 * d) / radius, 0, 1);
    const dip = THREE.MathUtils.clamp(0.5 + (0.5 * (d - length)) / radius, 0, 1);
    const pairs = [
      [ids[0], (1 - pip) * total],
      [ids[1], (pip - dip) * total],
      [ids[2], dip * total],
    ];
    for (let n = i * 4; n < i * 4 + 4; n++)
      if (!ids.includes(skinIndex.array[n])) pairs.push([skinIndex.array[n], skinWeight.array[n]]);
    pairs.sort((a, b) => b[1] - a[1]);
    let sum = 0;
    for (let n = 0; n < 4; n++) sum += pairs[n]?.[1] || 0;
    for (let n = 0; n < 4; n++) {
      skinIndex.array[i * 4 + n] = pairs[n]?.[0] || 0;
      skinWeight.array[i * 4 + n] = (pairs[n]?.[1] || 0) / sum;
    }
  }
  // Some exported thumb vertices carry forearm twist weights. Blend
  // across the IP crease using distance along the bind phalanges.
  for (const side of ['l', 'r']) {
    const name = 'thumb_03_' + side;
    const distal = mesh.skeleton.bones.findIndex((b) => b.name === name);
    const proximal = mesh.skeleton.bones.findIndex((b) => b.name === 'thumb_02_' + side);
    const joint = rest.get(name);
    const along = joint.direction
      .clone()
      .normalize()
      .add(
        rest
          .get('thumb_02_' + side)
          .direction.clone()
          .normalize(),
      )
      .normalize();
    const transform = mesh.skeleton.bones[distal].matrixWorld
      .clone()
      .multiply(mesh.skeleton.boneInverses[distal])
      .multiply(mesh.bindMatrix);
    for (let i = 0; i < position.count; i++) {
      let weight = 0;
      for (let j = 4 * i; j < 4 * i + 4; j++) {
        const bone = skinIndex.array[j];
        if (bone === distal || bone === proximal) weight += skinWeight.array[j];
      }
      if (weight < 0.5) continue;
      point.fromBufferAttribute(position, i).applyMatrix4(transform).sub(joint.position);
      const distance = point.dot(along);
      if (distance < -0.018) continue;
      const t = THREE.MathUtils.smoothstep(distance, -0.018, 0.018);
      skinIndex.setXYZW(i, proximal, distal, 0, 0);
      skinWeight.setXYZW(i, 1 - t, t, 0, 0);
    }
  }
}

export function createMpfbHands({ THREE, rest, aim, place, isKento, isSensei }) {
  const keys = isKento ? thumbKeys.kento : isSensei ? thumbKeys.sensei : thumbKeys.mpfb;
  // Leave room for the web of the thumb as the fingertips tuck under.
  // Kento's shorter palm needs less curl in the two opposing fingers.
  const curl = {
    index: isKento ? [1.12, 1.58, 0.82] : [1.28, 1.64, 1.075],
    middle: isKento ? [1.12, 1.58, 0.82] : [1.34, 1.64, 0.84],
    ring: [1.34, 1.64, 0.84],
    pinky: [1.34, 1.57, 0.83],
  };
  // Palm-local distances in mm from the middle metacarpal axis to
  // each open knuckle, open fingertip and closed knuckle. Allow for different pad widths and a
  // small inward taper without squeezing the entire knuckle row.
  const offsets = isKento
    ? {
        index: [21, 20.5, 16.5],
        middle: [-0.6, 1.4, -5.1],
        ring: [-19.6, -15.6, -24.1],
        pinky: [-38.6, -31.6, -43.1],
      }
    : {
        index: [27, 23, 22.7],
        middle: [1, 3.6, -1.7],
        ring: [-20, -14.4, -22.2],
        pinky: [-41, -31.9, -41],
      };
  const frames = {};
  const matrix = new THREE.Matrix4();
  const vector = (value) => new THREE.Vector3(...value);
  const basis = (axis, direction) =>
    new THREE.Quaternion().setFromRotationMatrix(
      matrix.makeBasis(axis, direction, axis.clone().cross(direction)),
    );
  for (const side of ['l', 'r']) {
    const origin = rest.get('hand_' + side).position;
    const z = rest
      .get('middle_01_' + side)
      .position.clone()
      .sub(origin)
      .normalize();
    const x = rest
      .get('index_01_' + side)
      .position.clone()
      .sub(rest.get('pinky_01_' + side).position);
    x.addScaledVector(z, -x.dot(z)).normalize();
    const y = z.clone().cross(x);
    const q = new THREE.Quaternion().setFromRotationMatrix(matrix.makeBasis(x, y, z));
    const inverse = q.clone().invert();
    const fingers = {};
    for (const finger of ['index', 'middle', 'ring', 'pinky']) {
      fingers[finger] = {
        knuckle: rest
          .get(`${finger}_01_${side}`)
          .position.clone()
          .sub(origin)
          .applyQuaternion(inverse),
        links: [1, 2, 3].map((joint) => {
          const name = `${finger}_0${joint}_${side}`,
            bind = rest.get(name);
          return {
            name,
            length: bind.direction.length(),
          };
        }),
      };
    }
    for (const [name, chain] of Object.entries(fingers)) {
      const [base, tip, closed] = offsets[name];
      chain.closedX = closed * 0.001;
      chain.openX = base * 0.001;
      const length = chain.links.reduce((sum, link) => sum + link.length, 0);
      chain.spread = Math.atan(((tip - base) * 0.001) / length);
    }
    frames[side] = {
      inverse,
      thumb: x,
      fingers,
      openness: 0,
      adjustments: {},
      thumbBase: rest
        .get('thumb_01_' + side)
        .position.clone()
        .sub(origin)
        .applyQuaternion(inverse),
      thumbLinks: [1, 2, 3].map((joint) => {
        const name = `thumb_0${joint}_${side}`,
          bind = rest.get(name);
        return {
          name,
          length: bind.direction.length(),
          direction: bind.direction.clone().normalize().applyQuaternion(inverse),
          bindRotation: inverse.clone().multiply(bind.worldQuaternion),
        };
      }),
    };
    // The exported bones have different local rolls. Calibrate once from
    // the thumbnail side (+X projected across the distal bone), then carry
    // that transverse hinge back along the bind chain.
    const links = frames[side].thumbLinks;
    let axis = vector([1, 0, 0]).cross(links[2].direction).normalize();
    for (let i = 2; i >= 0; i--) {
      const link = links[i];
      if (i < 2)
        axis.applyQuaternion(
          new THREE.Quaternion().setFromUnitVectors(links[i + 1].direction, link.direction),
        );
      // Fixed corrections for the rest mesh at the web. These don't
      // vary with the gesture, and the nail stays aligned with the hinge.
      const offset = i === 0 && !isKento ? 30 : i === 1 && isSensei ? 22 : 0;
      const ref = axis.clone();
      ref.applyAxisAngle(link.direction, THREE.MathUtils.degToRad(side === 'l' ? offset : -offset));
      link.bindRotation.premultiply(basis(ref, link.direction).invert());
    }
  }
  return function poseHand(side, hand, dt) {
    const frame = frames[side],
      sign = side === 'l' ? 1 : -1;
    const wrist = vector(hand.w),
      thumb = vector(hand.t),
      forward = vector(hand.f);
    const form = handForm(hand.gesture);
    const opening = form?.open ?? hand.open;
    const blend = THREE.MathUtils.clamp(dt * 18, 0, 1);
    // Keep fine controls continuous when a key changes. Defaults carry
    // no offset and follow the existing fist-to-blade timing exactly.
    function channel(part, key, range, base = 0, endpoint = 0) {
      const value = form?.[part]?.[key];
      const id = part + key;
      if (!Number.isFinite(value) && !frame.adjustments[id]) return base;
      const [min, max] = range.map(THREE.MathUtils.degToRad);
      const target = Number.isFinite(value)
        ? THREE.MathUtils.clamp(THREE.MathUtils.degToRad(value), min, max) - endpoint
        : 0;
      const old = frame.adjustments[id] ?? 0;
      frame.adjustments[id] = blend === 1 ? target : old + (target - old) * blend;
      return THREE.MathUtils.clamp(base + frame.adjustments[id], min, max);
    }
    const normal = forward.clone().cross(thumb);
    const deviation = channel('wrist', 'deviation', JOINT_LIMITS.wrist.deviation);
    const bend = channel('wrist', 'flexion', JOINT_LIMITS.wrist.flexion);
    if (deviation) {
      forward.applyAxisAngle(normal, -deviation);
      thumb.applyAxisAngle(normal, -deviation);
    }
    if (bend) {
      forward.applyAxisAngle(thumb, -sign * bend);
      normal.crossVectors(forward, thumb);
    }
    const targetFrame = new THREE.Quaternion()
      .setFromRotationMatrix(matrix.makeBasis(thumb, normal, forward))
      .normalize();
    const handRotation = targetFrame
      .clone()
      .multiply(frame.inverse)
      .multiply(rest.get('hand_' + side).worldQuaternion);
    place('hand_' + side, wrist, handRotation);
    frame.openness += ((opening ? 1 : 0) - frame.openness) * blend;
    const closedness = 1 - frame.openness;
    for (const finger of ['index', 'middle', 'ring', 'pinky']) {
      const chain = frame.fingers[finger];
      const base = chain.knuckle.clone();
      base.x = chain.closedX * closedness + chain.openX * frame.openness;
      let start = base.applyQuaternion(targetFrame).add(wrist),
        flex = 0;
      // Only the MCP joint can spread. Both following hinges flex
      // in the plane established at that knuckle.
      const targets = curl[finger];
      const curls = ['mcp', 'pip', 'dip'].map((key, index) =>
        channel(
          finger,
          key,
          JOINT_LIMITS.finger[key],
          targets[index] * closedness + 0.04 * frame.openness,
          opening ? 0.04 : targets[index],
        ),
      );
      // The collateral ligaments tighten as the knuckle flexes. Taper
      // the permitted spread smoothly to zero at a fully folded MCP.
      const maxSpread =
        THREE.MathUtils.degToRad(JOINT_LIMITS.finger.spread[1]) * Math.cos(curls[0]);
      const spread = THREE.MathUtils.clamp(
        channel(
          finger,
          'spread',
          JOINT_LIMITS.finger.spread,
          chain.spread * frame.openness,
          opening ? chain.spread : 0,
        ),
        -maxSpread,
        maxSpread,
      );
      const fingerForward = forward
        .clone()
        .multiplyScalar(Math.cos(spread))
        .addScaledVector(thumb, Math.sin(spread));
      const hinge = thumb
        .clone()
        .multiplyScalar(Math.cos(spread))
        .addScaledVector(forward, -Math.sin(spread));
      chain.links.forEach((link, index) => {
        flex += curls[index];
        const direction = fingerForward
          .clone()
          .multiplyScalar(Math.cos(flex))
          .addScaledVector(normal, sign * Math.sin(flex))
          .normalize();
        const end = start.clone().addScaledVector(direction, link.length);
        aim(link.name, start, end, hinge, frame.thumb);
        start = end;
      });
    }
    const start = frame.thumbBase.clone().applyQuaternion(targetFrame).add(wrist);
    const sweep = Math.sin(Math.PI * frame.openness ** 0.8);
    const fitted = (i) =>
      THREE.MathUtils.degToRad(
        keys.closed[i] * closedness + keys.open[i] * frame.openness + keys.clearance[i] * sweep,
      );
    const azimuth = fitted(0) + channel('thumb', 'spread', [-20, 35]);
    const elevation = THREE.MathUtils.clamp(
      fitted(1) + channel('thumb', 'opposition', [-22, 25]),
      0,
      THREE.MathUtils.degToRad(80),
    );
    const roll = fitted(2) + channel('thumb', 'roll', [-30, 30]);
    const flex = (i, key) =>
      THREE.MathUtils.clamp(
        fitted(i) + channel('thumb', key, [-40, 40]),
        ...JOINT_LIMITS.thumb[key].map(THREE.MathUtils.degToRad),
      );
    const mcp = flex(3, 'mcp');
    const ip = flex(4, 'ip');
    // Reflect the base across the palm for the right hand. The hinge
    // is an axial vector, so its reflection also reverses its sign.
    const direction = vector([Math.sin(azimuth), 0, Math.cos(azimuth)]);
    const axis = vector([0, -1, 0])
      .multiplyScalar(Math.cos(elevation))
      .addScaledVector(direction, sign * Math.sin(elevation));
    direction.multiplyScalar(Math.cos(elevation));
    direction.y = sign * Math.sin(elevation);
    axis.applyAxisAngle(direction, sign * roll);
    // Use the exact parent rotation here. Decomposing each scaled world
    // matrix again can make the local hinge depend on the arm pose.
    let parentRotation = handRotation;
    frame.thumbLinks.forEach((link, index) => {
      if (index) direction.applyAxisAngle(axis, index === 1 ? mcp : ip);
      const q = targetFrame.clone().multiply(basis(axis, direction)).multiply(link.bindRotation);
      place(link.name, start, q, parentRotation);
      parentRotation = q;
      start.addScaledVector(direction.clone().applyQuaternion(targetFrame), link.length);
    });
  };
}
