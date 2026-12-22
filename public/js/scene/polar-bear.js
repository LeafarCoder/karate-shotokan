import { createBearWalk } from './polar-bear-walk.js';
import { coatGeometry, furTexture } from './polar-bear-coat.js';
import { addFace } from './polar-bear-face.js';
import { softShadows } from './training-light.js';

function skin(THREE, bear, geometry, coat, bones, weights) {
  const mesh = new THREE.SkinnedMesh(geometry, coat);
  const position = geometry.attributes.position;
  const ids = [],
    values = [];
  for (let i = 0; i < position.count; i++) {
    ids.push(0, 1, bones.length > 2 ? 2 : 0, bones.length > 3 ? 3 : 0);
    values.push(...weights(position.getX(i), position.getY(i)));
  }
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ids, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(values, 4));
  bear.add(mesh);
  bear.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.frustumCulled = false;
  return mesh;
}

function addLeg(THREE, bear, coat, body, front, side, geometry) {
  const x = front ? -0.665 : 0.648,
    z = side * (front ? 0.249 : 0.261);
  const bend = front ? 0.117 : -0.148;
  const wrist = 0.09;
  const half = (0.98 - wrist) / 2;
  const length = Math.hypot(half, bend);
  const rest = Math.atan2(bend, half);
  const upper = new THREE.Bone(),
    joint = new THREE.Bone(),
    paw = new THREE.Bone();
  upper.name = 'bear-leg';
  joint.name = front ? 'bear-elbow' : 'bear-knee';
  paw.name = 'bear-paw';
  upper.position.set(x, 0.98, z);
  joint.position.set(x + bend, 0.98 - half, z);
  paw.position.set(x, wrist, z);
  bear.add(upper, joint, paw);

  // Blend the upper coat into the same side of the chest or rump.
  const p = geometry.attributes.position,
    n = geometry.attributes.normal;
  const normal = new THREE.Vector3(),
    flank = new THREE.Vector3();
  const smooth = THREE.MathUtils.smoothstep;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const blend = smooth(y, -0.54, -0.065);
    flank
      .set((front ? -0.14 : 0.2) + p.getX(i) * 0.57, y * 1.35, side * 0.73 + p.getZ(i))
      .normalize();
    normal.fromBufferAttribute(n, i).lerp(flank, blend).normalize();
    n.setXYZ(i, normal.x, normal.y, normal.z);
    const tint =
      1 +
      0.065 * y * blend -
      0.27 * smooth(-side * p.getZ(i), -0.04, 0.16) * (1 - smooth(-y, 0.42, 0.89));
    const color = geometry.attributes.color;
    color.setXYZ(i, color.getX(i) * tint, color.getY(i) * tint, color.getZ(i) * tint);
  }
  geometry.translate(x, 0.98, z);
  skin(THREE, bear, geometry, coat, [body, upper, joint, paw], (_, y) => {
    const shoulder = smooth(y, 0.77, 1.18),
      elbow = smooth(y, 0.385, 0.708),
      ankle = smooth(y, 0.12, 0.365);
    return [shoulder, elbow - shoulder, ankle - elbow, 1 - ankle];
  });

  // Solve the elbow/knee against the planted wrist. The shoulder blade
  // glides with the reach while the top of the coat stays on the torso.
  const anchor = upper.position.clone();
  const offset = (side > 0 ? 0 : 0.5) + (front ? 0.155 : 0);
  return (gait, ground, sin, cos) => {
    const print = gait.footprint(offset, x, z);
    const dx = print.x - bear.position.x,
      dz = print.z - bear.position.z;
    const px = dx * cos - dz * sin,
      pz = dx * sin + dz * cos;
    const yaw = print.yaw - bear.rotation.y;
    const lift = print.lift * (front ? 0.142 : 0.119);
    paw.position.set(px, ground(px, pz) + wrist - 0.008 + lift, pz);
    const along = Math.cos(yaw) * 0.16,
      across = Math.sin(yaw) * 0.16;
    const slope = (ground(px + along, pz - across) - ground(px - along, pz + across)) / 0.32;
    const bank = (ground(px - across, pz - along) - ground(px + across, pz + along)) / 0.32;
    paw.rotation.set(bank, yaw, print.pitch + Math.atan(slope), 'YXZ');

    upper.position.copy(anchor).applyMatrix4(body.matrix);
    upper.position.x += (px - x) * (front ? 0.31 : 0.24);
    upper.position.y += print.lift * (front ? 0.045 : 0.022);
    const reach = px - upper.position.x,
      drop = upper.position.y - paw.position.y;
    const angle = Math.atan2(reach, drop);
    // Retain a little flex near full extension to prevent the joint from
    // snapping straight as the weight comes over the supporting paw.
    const span = Math.hypot(reach, drop);
    const slack = 2 * length - span;
    const reserve = 0.5 * (slack + Math.hypot(slack, 0.018));
    const flex = Math.sign(bend) * Math.acos(1 - reserve / (2 * length));
    upper.rotation.z = angle + flex - rest;
    joint.position.set(
      (upper.position.x + px) * 0.5 + 0.5 * drop * Math.tan(flex),
      (upper.position.y + paw.position.y) * 0.5 + 0.5 * reach * Math.tan(flex),
      (upper.position.z + pz) * 0.5,
    );
    joint.rotation.z = angle - flex + rest;
    return { x: px, z: pz, lift };
  };
}

export function createPolarBear({ THREE, envGroup, std, heightAt, random = Math.random }) {
  const bear = new THREE.Group();
  bear.name = 'polar-bear';
  envGroup.add(bear);
  const coat = std({ vertexColors: true, roughness: 1, skinning: true, map: furTexture(THREE) });
  const body = new THREE.Bone(),
    head = new THREE.Bone();
  head.name = 'bear-head';
  head.position.set(-0.88, 1.055, 0);
  bear.add(body);
  body.add(head);
  skin(THREE, bear, coatGeometry(THREE), coat, [body, head], (x) => {
    const weight = THREE.MathUtils.smoothstep(-x, 0.66, 1.328);
    return [1 - weight, weight, 0, 0];
  }).name = 'bear-body';
  addFace(THREE, head, std);
  const tail = new THREE.Mesh(
    new THREE.SphereGeometry(1, 10, 8),
    std({ color: 0xd9cfb8, roughness: 1 }),
  );
  tail.position.set(1.108, 0.884, 0);
  tail.scale.set(0.085, 0.141, 0.078);
  body.add(tail);
  const legs = [];
  for (const front of [true, false]) {
    const geometry = coatGeometry(THREE, front ? 'front' : 'rear');
    for (const side of [-1, 1])
      legs.push(
        addLeg(THREE, bear, coat, body, front, side, side < 0 ? geometry.clone() : geometry),
      );
  }
  const shade = softShadows(THREE, 5);
  shade.name = 'bear-shadows';
  envGroup.add(shade);
  const patch = new THREE.Object3D();
  const walk = createBearWalk({ bear, heightAt, random });
  let time = 0;
  function update(dt) {
    time += dt;
    const gait = walk(dt);
    const { cycle, motion } = gait;
    const yaw = bear.rotation.y;
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw);
    const ground = (x, z) =>
      heightAt(bear.position.x + x * cos + z * sin, bear.position.z - x * sin + z * cos) -
      bear.position.y;
    function contact(i, x, z, width, depth) {
      patch.position.set(
        bear.position.x + x * cos + z * sin,
        bear.position.y + ground(x, z) + 0.024,
        bear.position.z - x * sin + z * cos,
      );
      patch.rotation.set(
        Math.atan(ground(x, z - 0.5) - ground(x, z + 0.5)),
        yaw,
        Math.atan(ground(x + 0.5, z) - ground(x - 0.5, z)),
        'YXZ',
      );
      patch.scale.set(width, 1, depth);
      patch.updateMatrix();
      shade.setMatrixAt(i, patch.matrix);
    }

    // Shift over the supporting pair, with a smaller, twice-per-stride
    // change in height. Rotate around the rib cage rather than the floor.
    const phase = cycle * Math.PI * 2;
    const sway = -motion * Math.sin(phase + 0.12);
    const grade = Math.atan((ground(0.65, 0) - ground(-0.65, 0)) / 1.3);
    const pitch = grade + 0.017 * motion * Math.sin(phase * 2 + 0.6);
    const breath = Math.sin(time * 1.88);
    body.rotation.set(0.039 * sway, 0.033 * motion * Math.cos(phase), pitch, 'YXZ');
    body.position.set(
      pitch,
      0.007 * breath + 0.019 * motion * Math.cos(phase * 2 + 0.1),
      0.019 * sway,
    );
    body.scale.z = 1 + 0.009 * breath;
    body.updateMatrix();
    tail.rotation.set(0.13 * sway, 0, 0.24 + 0.075 * motion * Math.cos(phase));
    const smooth = THREE.MathUtils.smoothstep;
    const look = smooth(time, 0, 1.6) * (1 - smooth(time, 3.8, 6.6));
    const sniff = (1 - motion) * smooth(time, 7, 9) * smooth(Math.sin(time * 1.13), -0.45, 0.85);
    // Lower the entire neck from its root as the bear follows a scent.
    // The opening glance lifts it back to the neutral, level pose.
    const carry =
      0.105 * (1 - look) + motion * (0.104 + 0.081 * Math.sin(time * 0.91 - 0.6)) + 0.36 * sniff;
    head.rotation.set(
      -0.03 * sway + 0.033 * Math.sin(time * 0.82),
      -0.69 * look + 0.096 * Math.sin(time * 0.49) + 0.053 * motion * Math.sin(phase - 0.9),
      carry + 0.024 * Math.sin(time * 0.95) + 0.025 * motion * Math.cos(2 * phase - 0.67),
      'YXZ',
    );

    contact(0, 0, 0, 4.2, 1.94);
    legs.forEach((pose, i) => {
      const { x, z, lift } = pose(gait, ground, sin, cos);
      contact(i + 1, x - 0.06, z, 1.02 - lift * 4, 0.76 - lift * 3);
    });
    shade.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return update;
}
