import { createCharacter } from './character-legacy.js';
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
  const actors = configurations.map((config, index) => {
    const paired = index >= DOJO_GROUP_STUDENTS.length;
    const root = new THREE.Group();
    root.name = `dojo-${paired ? 'partner' : 'group'}-${config.id}`;
    root.position.set(...config.position);
    root.rotation.y = config.yaw ?? Math.PI / 2;
    root.scale.setScalar(config.scale);
    (paired ? partners : group).add(root);
    const skin = std({ color: config.skin, roughness: 0.85 });
    const student = createCharacter({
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
  function draw(actor) {
    const sample = actor.sample(actor.sampleIndex, time, reduced);
    actor.root.userData.technique = sample.technique;
    actor.root.userData.practicePhase = sample.phase;
    actor.root.userData.localTime = sample.localTime;
    actor.student.draw(sample.joints);
  }
  actors.forEach(draw);
  const frustum = new THREE.Frustum(),
    projection = new THREE.Matrix4();
  return {
    update(dt) {
      if (reduced || document.hidden || !actors.some((actor) => actor.inView)) return;
      time += Math.max(0, dt);
      for (const actor of actors) if (actor.inView) draw(actor);
    },
    prepare(camera, reducedMotion = false) {
      if (reduced !== reducedMotion) {
        reduced = reducedMotion;
        actors.forEach(draw);
      }
      camera.updateMatrixWorld();
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(projection);
      for (const actor of actors) actor.inView = frustum.intersectsSphere(actor.bounds);
    },
  };
}
