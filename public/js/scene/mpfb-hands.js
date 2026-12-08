// A seiken-style closure: adducted fingers, folded distal joints, thumb outside.
// Segment lengths and knuckle positions come from the authored MPFB skeleton.
export function createMpfbHands({ THREE, bones, rest, aim, place }) {
  const frames = {};
  const matrix = new THREE.Matrix4();
  const vector = (value) => new THREE.Vector3(...value);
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
          const direction = bind.direction.clone().normalize();
          return {
            name,
            length: bind.direction.length(),
            spread: direction.dot(x) / Math.max(0.1, direction.dot(z)),
          };
        }),
      };
    }
    frames[side] = {
      q,
      thumb: x,
      fingers,
      openness: 0,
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
        };
      }),
    };
  }
  return function poseHand(side, hand, dt) {
    const frame = frames[side],
      sign = side === 'l' ? 1 : -1;
    const wrist = vector(hand.w),
      thumb = vector(hand.t),
      forward = vector(hand.f);
    const normal = forward.clone().cross(thumb);
    const targetFrame = new THREE.Quaternion().setFromRotationMatrix(
      matrix.makeBasis(thumb, normal, forward),
    );
    const handRotation = targetFrame
      .clone()
      .multiply(frame.q.clone().invert())
      .multiply(rest.get('hand_' + side).worldQuaternion);
    place('hand_' + side, wrist, handRotation);
    frame.openness += ((hand.open ? 1 : 0) - frame.openness) * Math.min(1, dt * 18);
    const closedness = 1 - frame.openness;
    for (const finger of ['index', 'middle', 'ring', 'pinky']) {
      const chain = frame.fingers[finger];
      const base = chain.knuckle.clone();
      base.x *= 1 - 0.1 * closedness;
      let start = base.applyQuaternion(targetFrame).add(wrist),
        flex = 0;
      const targets = finger === 'pinky' ? [1.05, 1.45, 0.65] : [1.1, 1.5, 0.7];
      chain.links.forEach((link, index) => {
        flex += targets[index] * closedness + 0.04 * frame.openness;
        const direction = forward
          .clone()
          .multiplyScalar(Math.cos(flex))
          .addScaledVector(normal, sign * Math.sin(flex))
          .addScaledVector(thumb, link.spread * frame.openness)
          .normalize();
        const end = start.clone().addScaledVector(direction, link.length);
        aim(link.name, start, end, thumb, frame.thumb);
        start = end;
      });
    }
    // Oppose the thumb, then fold it across the outside of index/middle.
    // Explicit link directions prevent the long native thumb chain dangling
    // below the fist when only its base is rotated.
    let start = frame.thumbBase.clone().applyQuaternion(targetFrame).add(wrist);
    const thumbDirections = [
      [0.35, 0.55, 0.76],
      [-0.7, 0.65, 0.3],
      [-0.95, 0.1, 0.3],
    ];
    frame.thumbLinks.forEach((link, index) => {
      const closed = vector(thumbDirections[index]);
      closed.y *= sign;
      const direction = link.direction
        .clone()
        .lerp(closed.normalize(), closedness)
        .normalize()
        .applyQuaternion(targetFrame);
      const end = start.clone().addScaledVector(direction, link.length);
      aim(link.name, start, end, thumb, frame.thumb);
      start = end;
    });
  };
}
