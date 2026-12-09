// A seiken-style closure: adducted fingers, folded distal joints, thumb outside.
// Segment lengths and knuckle positions come from the authored MPFB skeleton.
import { JOINT_LIMITS } from '../core/joint-limits.js';
export function createMpfbHands({ THREE, rest, aim, place }) {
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
          return {
            name,
            length: bind.direction.length(),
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
      // Adduct the four fingers for both seiken and the standard open hand.
      // The mesh's relaxed bind pose has separated knuckles and a finger fan.
      base.x *= 0.8 * closedness + 0.65 * frame.openness;
      let start = base.applyQuaternion(targetFrame).add(wrist),
        flex = 0;
      const targets = finger === 'pinky' ? [1.34, 1.57, 0.83] : [1.34, 1.64, 0.84];
      const fingerForward = forward;
      chain.links.forEach((link, index) => {
        const range = JOINT_LIMITS.finger[['mcp', 'pip', 'dip'][index]];
        flex += THREE.MathUtils.clamp(
          targets[index] * closedness + 0.04 * frame.openness,
          ...range.map(THREE.MathUtils.degToRad),
        );
        const direction = fingerForward
          .clone()
          .multiplyScalar(Math.cos(flex))
          .addScaledVector(normal, sign * Math.sin(flex))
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
    const closedThumbDirections = [
      [0.48, 0.25, 0.84],
      [-0.25, 0.6, 0.76],
      [-0.95, 0.28, 0.14],
    ];
    const openThumbDirections = [
      [0.2, 0.25, 0.95],
      [-0.65, 0.45, 0.6],
      [-0.6, 0.15, 0.78],
    ];
    frame.thumbLinks.forEach((link, index) => {
      const closed = vector(closedThumbDirections[index]);
      const open = vector(openThumbDirections[index]);
      open.y *= sign;
      closed.y *= sign;
      const direction = open
        .normalize()
        .lerp(closed.normalize(), closedness)
        .normalize()
        .applyQuaternion(targetFrame);
      const end = start.clone().addScaledVector(direction, link.length);
      aim(link.name, start, end, thumb, frame.thumb);
      start = end;
    });
  };
}
