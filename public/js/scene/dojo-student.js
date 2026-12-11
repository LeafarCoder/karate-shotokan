import { createCharacter } from './character-legacy.js';
import { sampleDojoPractice, DOJO_PRACTICE_DURATION } from './dojo-student-motion.js';

// A quiet corner practice partner, independent of the selected lesson and playback.
export function createDojoStudent({ THREE, envGroup, std }) {
  const corner = new THREE.Group();
  corner.name = 'dojo-student';
  corner.position.set(5.9, 0, 6.4);
  corner.rotation.y = -Math.PI / 2;
  envGroup.add(corner);

  const mat = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.026, 2.7),
    std({ color: 0x697565, roughness: 1 }),
  );
  mat.name = 'dojo-student-mat';
  mat.position.y = 0.014;
  mat.receiveShadow = true;
  corner.add(mat);
  const edging = std({ color: 0x3e4c40, roughness: 1 });
  for (const x of [-1.025, 1.025]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.028, 2.7), edging);
    strip.position.set(x, 0.014, 0);
    corner.add(strip);
  }

  const body = new THREE.Group();
  body.position.y = 0.04;
  body.scale.set(0.9, 0.96, 0.94);
  corner.add(body);
  const gi = std({ color: 0xe9e5d9, roughness: 0.96 });
  const skin = std({ color: 0xc28b69, roughness: 0.88 });
  const hair = std({ color: 0x241c19, roughness: 0.95 });
  const belt = std({ color: 0x151719, roughness: 1 });
  const student = createCharacter({
    THREE,
    scene: body,
    M: { gi, skin, hair, belt, eye: std({ color: 0x302a25 }) },
    MAT: { eL: gi, eR: gi, hL: skin, hR: skin, fL: skin, fR: skin },
  });
  student.group.name = 'dojo-woman-black-belt';

  // A high tied ponytail keeps her silhouette readable at a distance.
  const head = new THREE.Group();
  body.add(head);
  const ponytail = new THREE.Group();
  ponytail.name = 'dojo-student-ponytail';
  ponytail.position.set(0, 0.055, -0.095);
  head.add(ponytail);
  const hairGeo = new THREE.SphereGeometry(1, 12, 10);
  const part = (parent, material, position, scale) => {
    const mesh = new THREE.Mesh(hairGeo, material);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  part(ponytail, hair, [0, 0, -0.025], [0.049, 0.049, 0.06]);
  part(ponytail, belt, [0, -0.015, -0.062], [0.036, 0.027, 0.027]);
  const tail = part(ponytail, hair, [0.06, -0.11, -0.085], [0.045, 0.14, 0.042]);
  tail.rotation.x = 0.3;
  tail.rotation.z = 0.4;
  part(ponytail, hair, [0.11, -0.235, -0.11], [0.026, 0.065, 0.025]);

  let time = 0;
  let inView = true;
  function draw() {
    const { joints, phase, practiceTime, repetition, mode } = sampleDojoPractice(time);
    student.group.userData.practicePhase = phase;
    student.group.userData.repetition = repetition;
    student.group.userData.mode = mode;
    student.draw(joints);
    head.position.set(...joints.S);
    const bow = ((joints.bow || 0) * Math.PI) / 180;
    head.position.y += 0.205 * Math.cos(bow);
    head.position.z += 0.205 * Math.sin(bow);
    head.rotation.order = 'YXZ';
    head.rotation.x = bow;
    head.rotation.y = (joints.head * Math.PI) / 180;
    const flight = Math.max(0, Math.min(1, (practiceTime - 1.9) / 0.5));
    ponytail.rotation.x = Math.sin(flight * Math.PI * 2) * 0.18;
    ponytail.rotation.z = Math.sin(flight * Math.PI) * 0.08;
  }
  draw();

  const frustum = new THREE.Frustum();
  const projection = new THREE.Matrix4();
  const bounds = new THREE.Sphere(corner.position.clone().add(new THREE.Vector3(0, 0.95, 0)), 1.7);
  return {
    update(dt) {
      if (!inView || document.hidden) return;
      time = (time + Math.max(0, dt)) % DOJO_PRACTICE_DURATION;
      draw();
    },
    prepare(camera, reducedMotion = false) {
      if (reducedMotion && time !== 0) {
        time = 0;
        draw();
      }
      camera.updateMatrixWorld();
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(projection);
      inView = frustum.intersectsSphere(bounds);
    },
  };
}
