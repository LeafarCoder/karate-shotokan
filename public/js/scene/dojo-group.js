import { dojoProfiles, fitDojoBuild } from './dojo-build.js';
import { softShadows } from './training-light.js';
import { createDojoCharacter } from './dojo-character.js';
import { DOJO_GROUP_STUDENTS, sampleDojoGroupStudent } from './dojo-group-motion.js';
import { DOJO_PARTNER_STUDENTS, sampleDojoPartner } from './dojo-partner-motion.js';

export function createDojoGroup({ THREE, envGroup, std }) {
  const group = new THREE.Group();
  group.name = 'dojo-practice-group';
  envGroup.add(group);
  const partners = new THREE.Group();
  partners.name = 'dojo-partner-group';
  envGroup.add(partners);
  const gi = std({ color: 0xe7e3d6, roughness: 0.96 });
  const eye = std({ color: 0x242321, roughness: 0.9 });
  const configurations = [...DOJO_GROUP_STUDENTS, ...DOJO_PARTNER_STUDENTS];
  const projectFeet = studentShadows(THREE, envGroup, configurations.length);
  const actors = configurations.map((config, index) => {
    const paired = index >= DOJO_GROUP_STUDENTS.length;
    const root = new THREE.Group();
    root.name = `dojo-${paired ? 'partner' : 'group'}-${config.id}`;
    root.position.set(...config.position);
    root.rotation.y = config.yaw ?? Math.PI / 2;
    root.scale.setScalar(config.scale);
    (paired ? partners : group).add(root);
    const skin = std({ color: config.skin, roughness: 0.85 });
    const build = dojoProfiles[config.id];
    const student = createDojoCharacter({
      build,
      id: config.id,
      THREE,
      scene: root,
      detail: 'background',
      M: {
        gi,
        skin,
        hair: std({ color: config.hair, roughness: 1 }),
        belt: std({ color: config.belt, roughness: 1 }),
        eye,
      },
      MAT: { eL: gi, eR: gi, hL: skin, hR: skin, fL: skin, fR: skin },
    });
    student.group.name = `dojo-group-body-${index}`;
    // These peripheral figures do not need an additional shadow-map draw per limb.
    student.group.traverse((mesh) => {
      if (mesh.isMesh) mesh.castShadow = false;
    });
    return {
      root,
      build,
      student,
      index,
      sample: paired ? sampleDojoPartner : sampleDojoGroupStudent,
      sampleIndex: paired ? index - DOJO_GROUP_STUDENTS.length : index,
      inView: true,
      bounds: new THREE.Sphere(root.position.clone().add(new THREE.Vector3(0.3, 0.9, 0)), 1.4),
    };
  });
  let time = 0,
    reduced = false;
  function draw(actor, dt = 0) {
    const sample = actor.sample(actor.sampleIndex, time, reduced);
    actor.root.userData.technique = sample.technique;
    actor.root.userData.practicePhase = sample.phase;
    actor.root.userData.localTime = sample.localTime;
    actor.student.draw(fitDojoBuild(sample.joints, actor.build), dt);
    projectFeet(actor, sample.joints);
  }
  actors.forEach((actor) => draw(actor));
  const frustum = new THREE.Frustum(),
    projection = new THREE.Matrix4();
  return {
    setModel(template) {
      for (const actor of actors) {
        actor.student.setModel(template);
        draw(actor);
      }
    },
    update(dt) {
      if (reduced || document.hidden || !actors.some((actor) => actor.inView)) return;
      time += Math.max(0, dt);
      for (const actor of actors) if (actor.inView) draw(actor, dt);
    },
    prepare(camera, reducedMotion = false) {
      if (reduced !== reducedMotion) {
        reduced = reducedMotion;
        actors.forEach((actor) => draw(actor));
      }
      camera.updateMatrixWorld();
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(projection);
      for (const actor of actors) {
        const visible = frustum.intersectsSphere(actor.bounds);
        if (visible && !actor.inView) draw(actor);
        actor.root.visible = actor.inView = visible;
      }
    },
  };
}

// Each pair of soles gets a soft contact patch in a single draw for the class.
function studentShadows(THREE, parent, count) {
  const patch = new THREE.Object3D();
  const shadows = softShadows(THREE, count * 2);
  shadows.name = 'dojo-group-shadows';
  shadows.frustumCulled = false;
  shadows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  parent.add(shadows);
  return ({ index, root }, { footL, footR }) => {
    root.updateMatrix();
    for (let side = 0; side < 2; side++) {
      const { p, d } = side ? footR : footL;
      const scale = root.scale.x * Math.exp(-5 * Math.max(0, p[1] - 0.08));
      patch.position.set(p[0] + d[0] * 0.05, 0.003, p[2] + d[2] * 0.05).applyMatrix4(root.matrix);
      patch.rotation.y = root.rotation.y + Math.atan2(d[0], d[2]);
      patch.scale.set(0.55 * scale, 1, 0.95 * scale);
      patch.updateMatrix();
      shadows.setMatrixAt(index * 2 + side, patch.matrix);
    }
    shadows.instanceMatrix.needsUpdate = true;
  };
}
