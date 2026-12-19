import { ik2 } from '../core/kinematics.js';
import { B } from '../core/poses.js';
import { createCharacter } from './character-legacy.js';
import { createMpfbCharacter } from './character-mpfb.js';
import { dojoFace, figureHead, sculptFace } from './dojo-faces.js';
import { studentSkin, portraitEyes } from './dojo-portrait.js';
import { studentBind } from './dojo-build.js';
import { createStudentHair } from './dojo-hairstyles.js';
import { createDojoHair } from './dojo-hair.js';

export function createDojoCharacter(options) {
  const { THREE, scene, M, id, onMat, build } = options;
  const face = dojoFace(id, onMat || build?.female);
  const customHead = figureHead(THREE, face, M);
  const figure = createCharacter({ ...options, customHead });
  const base = createStudentHair(THREE, scene, onMat ? 'ponytail' : build.cut, M.hair, face.id);
  const hair = onMat ? createDojoHair(THREE, base) : base;
  let current = null,
    model;
  function setModel(template) {
    if (template === current) return;
    model?.dispose();
    current = template;
    model = template && dressStudent(THREE, scene, template, face, M, build);
    figure.group.visible = !model;
    hair.fit(model ? (model.kento ? 'kento' : 'mpfb') : 'legacy', face);
  }
  function draw(joints, dt = 0) {
    if (model) model.draw(onMat ? matPose(THREE, joints, model.kento) : joints, dt);
    else figure.draw(joints);

    if (model) model.followHead(hair.head);
    else {
      hair.head.position.copy(customHead.position);
      hair.head.quaternion.copy(customHead.quaternion);
    }
    hair.update?.(dt);
  }
  hair.fit('legacy', face);
  return { group: figure.group, setModel, draw };
}

// The floor routine is authored for box hands and a spherical head. Turn
// the thumbs inward and leave room for the tip of the nose in the fold.
function matPose(THREE, j, kento) {
  const { smoothstep } = THREE.MathUtils;
  const lift = j.torsoUp ? (kento ? 0.023 : 0.048) * (1 - smoothstep(j.S[1], 0.102, 0.22)) : 0;
  const raise = ([x, y, z]) => [x, y + lift, z];
  const seat = j.torsoUp ? 0 : 1 - smoothstep(j.pel[1], 0.26, 0.45);
  const pose = { ...j, S: raise(j.S), shL: raise(j.shL), shR: raise(j.shR) };
  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? 1 : -1;
    const hand = j['h' + side];
    const wrist = [...hand.w];
    if (seat) {
      // Keep the bent sleeves outside the jacket while the palms rest
      // on the trousers. Blend back into the authored pole before takeoff.
      wrist[0] += sign * seat * 0.016;
      wrist[1] += seat * (kento ? 0.034 : 0.019);
      const { mid } = ik2(j['sh' + side], wrist, B.upper, B.fore, [sign * 0.88, 0, -1]);
      pose['el' + side] = j['el' + side].map((v, i) => v + (mid[i] - v) * seat);
    }
    pose['h' + side] = { ...hand, w: wrist, t: hand.t.map((x) => -x) };
  }
  return pose;
}

// The detached skins use metre coordinates. Compress the loose cloth at
// the top of the mat, 13 mm below the student's local origin.
function matCloth(material) {
  material.customProgramCacheKey = () => 'dojo-mat-cloth';
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <skinning_vertex>',
      `
      #include <skinning_vertex>
      if (transformed.y < .007)
        transformed.y = -.013 + .02 * exp((transformed.y - .007) * 50.);
    `,
    );
  };
}

function dressStudent(THREE, parent, template, face, M, build) {
  const { metadata, rest } = template;
  const kento = metadata.rig === 'kento-mixamo';
  const root = template.root.clone();
  const bones = new Map(),
    skeletons = new Map(),
    owned = new Set();
  const meshes = [];
  root.traverse((node) => {
    if (node.isBone) bones.set(node.name, node);
    if (node.isSkinnedMesh) meshes.push(node);
  });
  // Object3D.clone retains the source skeleton. Rebind every layer to this
  // student's bones, keeping the prepared skin weights and textures shared.
  for (const mesh of meshes) {
    const source = mesh.skeleton;
    if (!skeletons.has(source)) {
      const skeleton = new THREE.Skeleton(
        source.bones.map((b) => bones.get(b.name)),
        studentBind(THREE, source, build),
      );
      skeletons.set(source, skeleton);
      owned.add(skeleton);
    }
    mesh.bind(skeletons.get(source), mesh.bindMatrix);
  }
  const rig = createMpfbCharacter({ THREE, root, metadata, studentRest: rest });
  // Pose in metres, independent of the row's rotation and the mat's unequal
  // X/Y scale. Only the rendered skins inherit the placement in the room.
  const display = new THREE.Group();
  display.name = root.name;
  parent.add(display);
  const eyelids = [];
  for (const mesh of meshes) {
    const name = mesh.name;
    const hair = name === 'MPFB_Hair' || mesh.userData.groom || name === 'Object_235';
    if (hair) continue;
    if (/^MPFB_(Human|Eye|Teeth)/.test(name) || /^Object_(233|239|240)$/.test(name)) {
      const bindPosition = mesh.geometry.attributes.position;
      sculptFace(THREE, mesh, face, kento);
      owned.add(mesh.geometry);
      if (/^(MPFB_Eyes|Object_239|Object_240)$/.test(name))
        owned.add(portraitEyes(THREE, mesh, face, kento, bindPosition));
    }
    const skin = name === 'MPFB_Human' || /^Std_Skin/.test(mesh.material.name);
    const belt = name.startsWith('Obi_') || name === 'Object_230';
    const cloth =
      !build &&
      (belt ||
        name.startsWith('Gi_') ||
        name === 'MPFB_Clothes' ||
        /^Object_(229|232|234)$/.test(name) ||
        name.startsWith('Emblema_'));
    if (skin || belt || cloth || mesh.morphTargetDictionary) {
      const mat = (mesh.material = mesh.material.clone());
      owned.add(mat);
      if (mesh.morphTargetDictionary?.blink === 0) {
        mat.morphTargets = true;
        eyelids.push(mesh.morphTargetInfluences);
        if (face.female && name === 'MPFB_Eyelashes') mat.opacity = 0.8;
      }
      if (cloth) matCloth(mat);
      if (skin) {
        const tone = M.skin.color;
        mat.color.setRGB(tone.r * 1.25, tone.g * 1.58, tone.b * 1.95);
        mat.vertexColors = false;
        if (kento) mat.color.multiply(new THREE.Color(1.12, 1.52, 1.44));
        else if (metadata.appearance !== 'sensei')
          mat.color.multiply(new THREE.Color(1.09, 1.42, 1.62));
        else mat.color.multiply(new THREE.Color(0.95, 1.005, 1.14));
        if (
          name === 'MPFB_Human' ||
          name === 'Object_233' ||
          (face.female && name === 'Object_236')
        )
          studentSkin(THREE, mat, face, kento ? 'kento' : 'mpfb', name === 'Object_236');
      }
      if (belt) {
        mat.vertexColors = false;
        mat.map = null;
        mat.color.copy(M.belt.color);
      }
    }
    if (name === 'MPFB_Eyebrows') mesh.visible = false;
    mesh.castShadow = false;
    mesh.bindMode = 'detached';
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(mesh.bindMatrix);
    display.add(mesh);
  }
  const head = bones.get('head');
  const pivot = new THREE.Vector3();
  const rotation = rest.get('head').worldQuaternion.clone().invert();
  // Kento's forehead is 20 mm shallower but the back of the skull
  // is almost unchanged. Split the fit between centre and depth.
  const offset = new THREE.Vector3(0, 1.68, kento ? -0.094 : 0.055).sub(rest.get('head').position);
  let elapsed = 0;
  return {
    kento,
    draw(joints, dt) {
      rig.draw(joints, dt || 1);
      elapsed += dt;
      const t = (elapsed + face.blinkOffset) % face.blinkPeriod;
      const amount =
        dt && t < 0.19
          ? THREE.MathUtils.smoothstep(t, 0, 0.065) *
            (1 - THREE.MathUtils.smoothstep(t, 0.074, 0.19))
          : 0;
      for (const lid of eyelids) lid[0] = amount;
    },
    followHead(target) {
      head.getWorldQuaternion(target.quaternion).multiply(rotation);
      target.position
        .copy(offset)
        .applyQuaternion(target.quaternion)
        .add(pivot.setFromMatrixPosition(head.matrixWorld));
    },
    dispose() {
      parent.remove(display);
      for (const resource of owned) resource.dispose();
    },
  };
}
