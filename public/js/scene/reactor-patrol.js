import { patrolModels } from './patrol-models.js';
import { softShadows } from './training-light.js';

const tau = Math.PI * 2;
const routes = [
  // robot, start X, walkway Y and Z, direction, metres/second, spacing
  [true, -5.7, 5.15, -18.95, 1, 1.12, [0, 1.65, 4.2]],
  [false, 1.4, 5.15, -18.95, 1, 1.12, [0, 1.7]],
  [false, -3, 2.1, 19, 1, 1.06, [0, 1.53]],
  [true, 8, -3.3, 25, -1, 1.21, [0, 2.3]],
];

function ease(x) {
  const u = Math.max(0, Math.min(1, x));
  return u * u * (3 - 2 * u);
}

// Use the actual sole endpoints so the heel and toe stay stationary while
// the ankle rolls over them. Coordinates are in the direction of travel.
function bootProfile(boot) {
  const p = boot.attributes.position;
  let heel = Infinity,
    toe = -Infinity;
  boot.computeBoundingBox();
  const sole = -boot.boundingBox.min.y;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > -sole + 1e-5) continue;
    heel = Math.min(heel, p.getX(i));
    toe = Math.max(toe, p.getX(i));
  }
  return { heel, toe, sole };
}

function guardStep(f, stride, boot, foot) {
  // The next heel lands before the trailing toes leave the walkway.
  const swing = Math.max(0, (f - 0.61) / 0.39);
  const heelStrike = 0.205 * (1 - ease(f / 0.085) + ease((swing - 0.52) / 0.38));
  const pushOff = 0.54 * (ease((f - 0.47) / 0.201) - ease((swing - 0.15) / 0.51));
  const roll = heelStrike - pushOff;
  const pivot =
    f < 0.1 ? boot.heel : boot.toe + (boot.heel - boot.toe) * ease((swing - 0.47) / 0.15);
  const sin = Math.sin(roll),
    cos = Math.cos(roll);
  // Two low arcs clear the trailing toe and then the leading heel.
  const lift =
    0.038 * Math.sin(Math.PI * swing) ** 2 + 0.074 * (1 - swing) * Math.sin(tau * swing) ** 2;
  foot.angle = roll;
  foot.height = boot.sole * cos - pivot * sin + lift;
  foot.x = stride * (0.275 - f + ease(swing)) + pivot * (1 - cos) - boot.sole * sin;
  foot.swing = Math.sin(Math.PI * swing);
}

// Every rigid section moves as one unit. Geometry and paint are shared
// across both legs, both arms and all walkers of the same type.
function makeSquad(THREE, group, robot, count) {
  const models = patrolModels(THREE, robot);
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: robot ? 0.41 : 0.34,
    metalness: robot ? 0.28 : 0.12,
  });
  const bones = {};
  for (const [name, geo] of Object.entries(models)) {
    const paired = ['upper', 'forearm', 'thigh', 'shin', 'boot'].includes(name);
    const marked = name === 'crown' || name === 'insignia';
    const batch = new THREE.InstancedMesh(geo, material, marked ? 1 : count * (paired ? 2 : 1));
    batch.name = robot && name === 'body' ? 'reactor-patrol' : (robot ? 'droid-' : 'guard-') + name;
    batch.frustumCulled = false;
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(batch);
    bones[name] = batch;
  }
  const shadows = softShadows(THREE, count * 2);
  shadows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  shadows.frustumCulled = false;
  group.add(shadows);
  const dummy = new THREE.Object3D();
  const boot = robot ? null : bootProfile(models.boot);
  const foot = {};
  function walk(id, x, y, z, dir, travel, time) {
    const stride = robot ? 1.26 : 1.25 + 0.026 * Math.sin(2.4 * id + 0.35);
    const phase = (((travel / stride + id * 0.51) % 1) + 1) % 1;
    const wave = Math.cos(tau * phase);
    const hip = robot
      ? 0.927 - 0.013 * Math.cos(2 * tau * phase)
      : 0.986 - 0.022 * Math.cos(2 * tau * (phase - 0.032));
    const yaw = dir === 1 ? 0 : Math.PI;
    const twist = robot ? 0.043 * wave : 0.091 * Math.cos(tau * (phase - 0.04));
    const shift = robot ? 0.009 * Math.sin(tau * phase) : -0.024 * Math.sin(tau * (phase - 0.045));
    const lean = robot ? 0 : -0.037 + 0.008 * Math.sin(2 * tau * phase);
    const shoulder = 0.225;
    function place(batch, index, dx, dy, dz, angle, turn = 0) {
      dummy.position.set(x + dir * dx, y + dy, z + dir * dz);
      dummy.rotation.set(0, yaw + turn, angle, 'YXZ');
      dummy.updateMatrix();
      batch.setMatrixAt(index, dummy.matrix);
    }
    dummy.scale.setScalar(1);
    place(bones.body, id, 0, hip, shift, lean, twist);
    if (robot) {
      if (id === 0) bones.insignia.setMatrixAt(0, dummy.matrix);
      place(bones.brace, id, 0, hip + 0.513, shift, 0.024 * Math.sin(2 * tau * phase), twist);
    }
    // Glance inward toward the training deck on either crossing.
    const scan = robot
      ? Math.sign(z) * dir * (0.21 + 0.31 * Math.sin(time * 1.12 + id * 2.7))
      : Math.sign(z) * 0.59 * Math.max(0, Math.sin(time * 1.04 + id * 2.7)) ** 2;
    place(
      bones.head,
      id,
      robot ? 0.103 * Math.cos(twist) : 0.023 - 0.708 * lean,
      hip + (robot ? 0.793 : 0.708),
      robot ? shift - 0.103 * Math.sin(twist) : shift,
      (robot ? 0.038 : 0.017) * Math.sin(2 * tau * phase),
      scan,
    );
    if (robot && id === 0) bones.crown.setMatrixAt(0, dummy.matrix);
    for (let i = 0; i < 2; i++) {
      const side = i * 2 - 1,
        index = id * 2 + i;
      const f = (phase + i * 0.5) % 1;
      if (robot) {
        const u = Math.max(0, 2 * f - 1);
        foot.swing = Math.sin(u * Math.PI);
        foot.x = f < 0.5 ? stride * (0.25 - f) : -stride * 0.25 * Math.cos(u * Math.PI);
        foot.angle = -0.125 * foot.swing ** 2;
        foot.height = 0.085 + 0.109 * foot.swing ** 2;
      } else guardStep(f, stride, boot, foot);
      const { x: ankle, height, angle: roll, swing } = foot;
      const depth = side * (robot ? 0.103 : 0.102);
      const hipX = robot ? 0 : -side * 0.013 * wave;
      const dy = hip - height,
        dx = ankle - hipX;
      const distance = Math.hypot(dx, dy);
      const angle = Math.atan2(dx, dy);
      const bend = Math.acos(Math.min(1, distance / 0.93));
      const thigh = angle + bend;
      const kneeX = hipX + 0.465 * Math.sin(thigh),
        kneeY = hip - 0.465 * Math.cos(thigh);
      place(bones.thigh, index, hipX, hip, depth, thigh);
      place(bones.shin, index, kneeX, kneeY, depth, angle - bend);
      place(bones.boot, index, ankle, height, depth, roll);
      if (!robot) {
        if (side > 0) place(bones.band, id, hipX, hip, depth, thigh);
        else place(bones.knee, id, kneeX, kneeY, depth, angle - bend);
        const armX = 0.022 - 0.49 * lean + side * shoulder * Math.sin(twist);
        const armY = hip + 0.49;
        const armZ = shift + side * shoulder * Math.cos(twist);
        const carrying = side > 0;
        const upper = carrying
          ? -0.085 + 0.055 * wave
          : 0.31 * side * Math.cos(tau * (phase - 0.045)) - 0.12;
        const forearm = carrying ? 1.24 + 0.055 * wave : upper + 0.3 + 0.09 * Math.sin(tau * f);
        const elbowX = armX + 0.31 * Math.sin(upper);
        const elbowY = armY - 0.31 * Math.cos(upper);
        place(bones.upper, index, armX, armY, armZ, upper);
        place(bones.forearm, index, elbowX, elbowY, armZ, forearm, carrying ? 0.36 : 0);
        if (carrying) {
          // Transform the grip from the palm into walkway space.
          const m = dummy.matrix.elements;
          const reach = 0.354;
          place(
            bones.blaster,
            id,
            elbowX - reach * m[4] * dir,
            elbowY - reach * m[5],
            armZ - reach * m[6] * dir,
            forearm - 1.89,
            0.89,
          );
        }
      }
      const size = 1 - 0.49 * swing;
      dummy.scale.set(0.73 * size, 1, 0.42 * size);
      place(shadows, index, ankle + 0.05, 0.004, depth, 0);
      dummy.scale.setScalar(1);
    }
  }
  const batches = [...Object.values(bones), shadows];
  return {
    walk,
    commit() {
      for (const batch of batches) batch.instanceMatrix.needsUpdate = true;
    },
  };
}

export function reactorPatrol(THREE, group) {
  const squads = [false, true].map((robot) =>
    makeSquad(
      THREE,
      group,
      robot,
      routes.reduce((n, route) => n + (route[0] === robot ? route[6].length : 0), 0),
    ),
  );
  function update(time) {
    let droids = 0,
      guards = 0;
    for (const [robot, start, y, z, dir, speed, gaps] of routes) {
      for (const gap of gaps) {
        const distance = time * speed - gap;
        const x = ((((start + dir * distance + 44) % 88) + 88) % 88) - 44;
        squads[Number(robot)].walk(robot ? droids++ : guards++, x, y, z, dir, distance, time);
      }
    }
    for (const squad of squads) squad.commit();
  }
  update(0);
  return update;
}
