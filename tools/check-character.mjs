// Exercise actual Three.js geometry without WebGL. The geometry fingerprint
// includes the lower front stances, rib-level hikite and the receiving hand arc in mae-empi.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { createCharacter } from '../public/js/scene/character.js';
import { TECHS } from '../public/js/data/techniques.js';
import { getSeq } from '../public/js/core/techniques.js';
import { mirror, palmFrame } from '../public/js/core/poses.js';
import { solve, strikePoint } from '../public/js/core/kinematics.js';
import { evalSeq, seqDuration } from '../public/js/core/animation.js';
import { KATA } from '../public/js/core/kata.js';
import { fitConstrainedMpfbArms, armTorsoPenetration } from '../public/js/scene/mpfb-arm-fit.js';
import { constrainJoints } from '../public/js/core/joint-limits.js';
import { loadTestModel } from './load-test-model.mjs';

export function dependencies() {
  const M = Object.fromEntries(
    ['gi', 'skin', 'belt', 'hair', 'eye'].map((key) => [key, new THREE.MeshStandardMaterial()]),
  );
  const MAT = Object.fromEntries(
    ['hL', 'hR', 'fL', 'fR', 'eL', 'eR'].map((key) => [key, M.skin.clone()]),
  );
  return { THREE, scene: new THREE.Scene(), M, MAT };
}
export function* poses() {
  for (const tech of TECHS) {
    for (const level of tech.levels.length ? tech.levels : ['chudan']) {
      const frames = getSeq(tech.id, tech.cat, level);
      for (const flipped of [false, true]) {
        // Sample endpoints and intermediate poses, covering bent/straight joints.
        for (let t = 0; t < seqDuration(frames); t += 0.25) {
          const pose = evalSeq(frames, t).pose;
          yield {
            ...constrainJoints(solve(flipped ? mirror(pose) : pose)),
            label: `${tech.id}:${level}:${flipped}:${t}`,
          };
        }
      }
    }
  }
  // Keep the established choreography baseline anchored at its original Yōi.
  // The added ceremony is exercised separately by the opening/playback checks.
  const choreography = KATA.frames.slice(KATA.steps[0].last);
  choreography[0] = { ...choreography[0], t: 0 };
  for (let t = 0; t < seqDuration(choreography); t += 0.25)
    yield constrainJoints(solve(evalSeq(choreography, t).pose));
}

const deps = dependencies();
const asset = await loadTestModel();
// Capture the authored spine and fingertip locations before retargeting.
asset[0].scene.updateMatrixWorld(true);
const bindBones = new Map();
const fingerTips = new Map();
asset[0].scene.traverse((object) => {
  if (!object.isBone) return;
  bindBones.set(object.name, {
    position: object.getWorldPosition(new THREE.Vector3()),
    quaternion: object.getWorldQuaternion(new THREE.Quaternion()),
  });
  if (/^(index|middle|ring|pinky|thumb)_03_[lr]$/.test(object.name)) {
    fingerTips.set(
      object.name,
      object.worldToLocal(new THREE.Vector3(...asset[1].bones[object.name].tail)),
    );
  }
});
const elbowSections = {};
const wristDiameters = {};
const kneeSections = {};
// Track the foremost skin vertex of each foot from bind pose into playback.
const skin = asset[0].scene.getObjectByName('MPFB_Human');
skin.skeleton.update();
const toeTips = {};
for (let i = 0; i < skin.geometry.attributes.position.count; i++) {
  const p = skin.boneTransform(i, new THREE.Vector3()).applyMatrix4(skin.matrixWorld);
  if (p.y > 0.06) continue;
  const side = p.x > 0 ? 'L' : 'R';
  if (!toeTips[side] || p.z > toeTips[side].z) toeTips[side] = { i, z: p.z };
}
const trousers = asset[0].scene.getObjectByName('MPFB_Clothes');
trousers.skeleton.update();
for (const side of ['l', 'r']) {
  const hip = bindBones.get('thigh_' + side).position;
  const knee = bindBones.get('calf_' + side).position;
  const ankle = bindBones.get('foot_' + side).position;
  const thigh = knee.clone().sub(hip).normalize();
  const axis = thigh.clone().cross(ankle.clone().sub(knee)).normalize();
  const ring = [];
  for (let i = 0; i < trousers.geometry.attributes.position.count; i++) {
    const offset = trousers
      .boneTransform(i, new THREE.Vector3())
      .applyMatrix4(trousers.matrixWorld)
      .sub(knee);
    if (Math.abs(offset.dot(thigh)) < 0.025 && offset.length() < 0.13) {
      ring.push({ i, across: offset.dot(axis) });
    }
  }
  assert.ok(ring.length >= 4, side + ' trouser vertices around the knee');
  ring.sort((a, b) => a.across - b.across);
  kneeSections[side] = {
    axis,
    left: ring[0].i,
    right: ring.at(-1).i,
    width: ring.at(-1).across - ring[0].across,
  };
}
asset[0].scene.traverse((mesh) => {
  if (!mesh.isSkinnedMesh || !mesh.material.name.endsWith('.body')) return;
  mesh.skeleton.update();
  for (const side of ['l', 'r']) {
    const center = bindBones.get('lowerarm_' + side).position;
    const plane = center
      .clone()
      .sub(bindBones.get('upperarm_' + side).position)
      .cross(
        bindBones
          .get('hand_' + side)
          .position.clone()
          .sub(center),
      )
      .normalize();
    const indices = [],
      coordinates = [];
    const point = new THREE.Vector3();
    for (let index = 0; index < mesh.geometry.attributes.position.count; index++) {
      point.fromBufferAttribute(mesh.geometry.attributes.position, index);
      mesh.boneTransform(index, point).applyMatrix4(mesh.matrixWorld);
      if (point.distanceTo(center) < 0.05) {
        indices.push(index);
        coordinates.push(point.dot(plane));
      }
    }
    // Two roughly perpendicular diameters of the same narrow skin ring.
    const wrist = bindBones.get('hand_' + side).position;
    const axis = wrist.clone().sub(center).normalize();
    const ring = [];
    for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
      const p = mesh
        .boneTransform(i, new THREE.Vector3())
        .applyMatrix4(mesh.matrixWorld)
        .sub(wrist);
      if (Math.abs(p.dot(axis)) < 0.009 && p.length() < 0.05) ring.push({ i, p });
    }
    assert.ok(ring.length >= 6, 'wrist ring has vertices');
    wristDiameters[side] = [plane, axis.clone().cross(plane)].map((normal) => {
      const sorted = ring.slice().sort((a, b) => a.p.dot(normal) - b.p.dot(normal));
      const a = sorted[0],
        b = sorted.at(-1);
      return { a: a.i, b: b.i, length: a.p.distanceTo(b.p) };
    });
    assert.ok(indices.length > 8, 'actual elbow skin cross-section');
    elbowSections[side] = {
      mesh,
      indices,
      width: Math.max(...coordinates) - Math.min(...coordinates),
    };
  }
});
let loads = 0;
const character = createCharacter({
  ...deps,
  loadAsset: () => {
    loads++;
    return asset;
  },
});
character.setModel('mpfb');
const mpfb = await character.load();
assert.ok(mpfb, 'MPFB must load');
// A neutral anatomical pose must round-trip MPFB's curved spine exactly.
// Straightening the imported joint positions used to collapse the back here.
const neutral = solve(getSeq('hachiji', 'dachi', 'chudan')[0].p);
neutral.pel = bindBones.get('pelvis').position.toArray();
neutral.S = bindBones
  .get('upperarm_l')
  .position.clone()
  .add(bindBones.get('upperarm_r').position)
  .multiplyScalar(0.5)
  .toArray();
neutral.yaw = neutral.T = neutral.head = 0;
character.draw(neutral, 1);
for (const name of ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head']) {
  const bone = mpfb.bones.get(name),
    bind = bindBones.get(name);
  assert.ok(
    bone.getWorldPosition(new THREE.Vector3()).distanceTo(bind.position) < 0.00001,
    name + ' bind curvature',
  );
  assert.ok(
    bone.getWorldQuaternion(new THREE.Quaternion()).angleTo(bind.quaternion) < 0.00001,
    name + ' bind orientation',
  );
}
const legacy = deps.scene.children[0];
const fingerprint = createHash('sha256');
const vertex = new THREE.Vector3();
const meshes = [];
mpfb.group.traverse((object) => {
  if (object.isSkinnedMesh) meshes.push(object);
});
assert.ok(meshes.length >= 5, 'the authored body, face, hair and clothes must be skinned');
assert.equal(mpfb.bones.size, 53);
let samples = 0;
for (const pose of poses()) {
  const before = JSON.stringify(pose);
  const fitted = fitConstrainedMpfbArms(pose);
  character.setModel('legacy');
  assert.ok(legacy.visible && !mpfb.group.visible);
  character.draw(pose, 1);
  // JS engines/platforms can differ in the last bits of trigonometric results.
  // Compare the captured geometry at micrometre precision instead of hashing
  // raw floating-point strings, so Linux and macOS share the same baseline.
  fingerprint.update(
    JSON.stringify(
      legacy.children.map((mesh) =>
        Array.from(mesh.matrix.elements, (value) => Math.round(value * 1e6) / 1e6),
      ),
    ),
  );
  character.setModel('mpfb');
  assert.ok(!legacy.visible && mpfb.group.visible);
  character.draw(pose, 1);
  deps.scene.updateMatrixWorld(true);
  trousers.skeleton.update();
  mpfb.group.traverse((object) =>
    assert.ok(object.matrixWorld.elements.every(Number.isFinite), object.name),
  );
  for (const [side, key] of [
    ['l', 'L'],
    ['r', 'R'],
  ]) {
    for (const [name, point] of [
      ['upperarm', fitted['sh' + key]],
      ['lowerarm', fitted['el' + key]],
      ['hand', fitted['h' + key].w],
      ['thigh', pose['hip' + key]],
      ['calf', pose['knee' + key]],
      ['foot', pose['foot' + key].p],
    ]) {
      const position = mpfb.bones.get(name + '_' + side).getWorldPosition(new THREE.Vector3());
      assert.ok(position.distanceTo(new THREE.Vector3(...point)) < 0.00001, name + '_' + side);
    }
    const section = kneeSections[side];
    const knee = new THREE.Vector3(...pose['knee' + key]);
    const plane = knee
      .clone()
      .sub(new THREE.Vector3(...pose['hip' + key]))
      .cross(new THREE.Vector3(...pose['foot' + key].p).sub(knee))
      .normalize();
    for (const part of ['thigh', 'calf']) {
      const name = part + '_' + side;
      const rotation = mpfb.bones
        .get(name)
        .getWorldQuaternion(new THREE.Quaternion())
        .multiply(bindBones.get(name).quaternion.clone().invert());
      assert.ok(
        section.axis.clone().applyQuaternion(rotation).dot(plane) > 0.99999,
        name + ' knee hinge',
      );
    }
    const vertexAt = (i) =>
      trousers.boneTransform(i, new THREE.Vector3()).applyMatrix4(trousers.matrixWorld);
    const width = vertexAt(section.right).sub(vertexAt(section.left)).dot(plane);
    assert.ok(width > 0.85 * section.width, side + ' trousers must retain knee width');
  }
  for (const [side, key] of [
    ['l', 'L'],
    ['r', 'R'],
  ]) {
    assert.ok(
      armTorsoPenetration(fitted, key) < 0.003,
      key +
        ' forearm clears clothed torso: ' +
        pose.label +
        ' sample ' +
        samples +
        ' overlap ' +
        armTorsoPenetration(fitted, key),
    );
    const sh = new THREE.Vector3(...fitted['sh' + key]);
    const elbow = new THREE.Vector3(...fitted['el' + key]);
    const wrist = new THREE.Vector3(...fitted['h' + key].w);
    const plane = elbow.clone().sub(sh).cross(wrist.clone().sub(elbow)).normalize();
    const bindPlane = bindBones
      .get('lowerarm_' + side)
      .position.clone()
      .sub(bindBones.get('upperarm_' + side).position)
      .cross(
        bindBones
          .get('hand_' + side)
          .position.clone()
          .sub(bindBones.get('lowerarm_' + side).position),
      )
      .normalize();
    for (const name of ['upperarm_' + side, 'lowerarm_' + side]) {
      const rotation = mpfb.bones
        .get(name)
        .getWorldQuaternion(new THREE.Quaternion())
        .multiply(bindBones.get(name).quaternion.clone().invert());
      assert.ok(
        bindPlane.clone().applyQuaternion(rotation).dot(plane) > 0.99999,
        name + ' must share elbow hinge plane',
      );
    }
    const section = elbowSections[side];
    section.mesh.skeleton.update();
    for (const pair of wristDiameters[side]) {
      const a = section.mesh
        .boneTransform(pair.a, new THREE.Vector3())
        .applyMatrix4(section.mesh.matrixWorld);
      const b = section.mesh
        .boneTransform(pair.b, new THREE.Vector3())
        .applyMatrix4(section.mesh.matrixWorld);
      assert.ok(a.distanceTo(b) > 0.88 * pair.length, side + ' wrist skin diameter');
    }
    const coordinates = section.indices.map((index) => {
      const point = new THREE.Vector3().fromBufferAttribute(
        section.mesh.geometry.attributes.position,
        index,
      );
      section.mesh.boneTransform(index, point).applyMatrix4(section.mesh.matrixWorld);
      return point.dot(plane);
    });
    const width = Math.max(...coordinates) - Math.min(...coordinates);
    assert.ok(width > section.width * 0.75, side + ' elbow skin must retain its width');
  }
  // Closed fingertips must remain on the palm side, with room for their
  // fleshy pads. This catches adding a complete curl on top of bind-pose flex.
  for (const [side, key, sign] of [
    ['l', 'L', 1],
    ['r', 'R', -1],
  ]) {
    const hand = palmFrame(fitted['h' + key], key);
    // Measure the rendered bones, rather than reusing the curl implementation.
    for (const finger of ['index', 'middle', 'ring', 'pinky']) {
      const points = [1, 2, 3].map((n) =>
        mpfb.bones.get(`${finger}_0${n}_${side}`).getWorldPosition(new THREE.Vector3()),
      );
      const tipName = `${finger}_03_${side}`;
      points.push(mpfb.bones.get(tipName).localToWorld(fingerTips.get(tipName).clone()));
      const directions = points
        .slice(0, -1)
        .map((point, index) => points[index + 1].clone().sub(point).normalize());
      assert.ok(
        directions[0].angleTo(new THREE.Vector3(...hand.f)) <= Math.PI / 2 + 0.001,
        'MCP flexion/spread envelope',
      );
      assert.ok(
        directions[0].angleTo(directions[1]) <= (110 * Math.PI) / 180 + 0.001,
        'PIP flexion limit',
      );
      assert.ok(
        directions[1].angleTo(directions[2]) <= (80 * Math.PI) / 180 + 0.001,
        'DIP flexion limit',
      );
      const palmNormal = new THREE.Vector3(...hand.f).cross(new THREE.Vector3(...hand.t));
      for (let i = 1; i <= 2; i++)
        assert.ok(
          Math.abs(directions[i - 1].clone().cross(directions[i]).dot(palmNormal)) < 1e-6,
          'PIP and DIP stay in the individual knuckle hinge plane',
        );
    }
    if (hand.open) {
      const origin = new THREE.Vector3(...hand.w);
      const thumbAxis = new THREE.Vector3(...hand.t);
      const fingerOffsets = [],
        knuckles = [];
      for (const finger of ['index', 'middle', 'ring', 'pinky']) {
        const name = finger + '_03_' + side;
        const tip = mpfb.bones.get(name).localToWorld(fingerTips.get(name).clone()).sub(origin);
        const knuckle = mpfb.bones
          .get(finger + '_01_' + side)
          .getWorldPosition(new THREE.Vector3())
          .sub(origin);
        knuckles.push(knuckle.dot(thumbAxis));
        const inward = knuckle.dot(thumbAxis) - tip.dot(thumbAxis);
        assert.ok(
          Math.abs(inward) < 0.01 && (finger === 'index' ? inward >= 0 : inward <= 0),
          'open fingers taper toward one another',
        );
        fingerOffsets.push(tip.dot(thumbAxis));
      }
      assert.ok(knuckles[0] - knuckles[3] > 0.063, 'open knuckles maintain palm width');
      for (let i = 1; i < fingerOffsets.length; i++)
        assert.ok(
          Math.abs(fingerOffsets[i] - fingerOffsets[i - 1]) < 0.025,
          'open fingertips stay together',
        );
      const thumbTip = mpfb.bones
        .get('thumb_03_' + side)
        .localToWorld(fingerTips.get('thumb_03_' + side).clone())
        .sub(origin);
      assert.ok(thumbTip.dot(thumbAxis) < 0.045, 'open-hand thumb tucks toward the palm');
      const indexBase = mpfb.bones
        .get('index_01_' + side)
        .getWorldPosition(new THREE.Vector3())
        .sub(origin);
      const offset = thumbTip.clone().sub(indexBase);
      assert.ok(offset.dot(thumbAxis) >= -0.003, 'thumb stays at the outer edge of the palm');
      assert.ok(
        offset.dot(new THREE.Vector3(...hand.f)) <= 0,
        'thumb tip stays below the index base',
      );
      continue;
    }
    const origin = new THREE.Vector3(...hand.w);
    const direction = new THREE.Vector3(...hand.f);
    const palmNormal = direction
      .clone()
      .cross(new THREE.Vector3(...hand.t))
      .multiplyScalar(sign);
    for (const finger of ['index', 'middle', 'ring', 'pinky']) {
      const name = finger + '_03_' + side;
      const tip = mpfb.bones.get(name).localToWorld(fingerTips.get(name).clone()).sub(origin);
      const knuckle = mpfb.bones
        .get(finger + '_01_' + side)
        .getWorldPosition(new THREE.Vector3())
        .sub(origin);
      const thumbAxis = new THREE.Vector3(...hand.t);
      assert.ok(
        Math.abs(tip.dot(thumbAxis) - knuckle.dot(thumbAxis)) < 0.001,
        name + ' closed fingers must stay together',
      );
      const padDepth = tip.dot(palmNormal);
      assert.ok(
        padDepth > 0.015 && padDepth < 0.025,
        name + ' closed pad must reach the palm surface',
      );
      assert.ok(
        tip.dot(direction) > 0.045 && tip.dot(direction) < 0.12,
        name + ' closed finger reach',
      );
    }
    const thumbTip = mpfb.bones
      .get('thumb_03_' + side)
      .localToWorld(fingerTips.get('thumb_03_' + side).clone())
      .sub(origin);
    const thumbAcross = thumbTip.dot(new THREE.Vector3(...hand.t));
    assert.ok(
      thumbAcross > -0.005 && thumbAcross < 0.012,
      'thumb wraps outside index/middle fingers',
    );
    assert.ok(thumbTip.dot(palmNormal) > 0.04, 'thumb stays outside the folded fingers');
    assert.ok(
      thumbTip.dot(direction) > 0.1 && thumbTip.dot(direction) < 0.112,
      'thumb stays tucked against the fist',
    );
  }
  // Check real skinned vertices as well as bones: bad weights/inverse binds can
  // produce exploding meshes even when every bone transform is finite.
  for (const mesh of meshes) {
    mesh.skeleton.update();
    const positions = mesh.geometry.attributes.position;
    for (let i = 0; i < positions.count; i += 113) {
      vertex.fromBufferAttribute(positions, i);
      mesh.boneTransform(i, vertex).applyMatrix4(mesh.matrixWorld);
      assert.ok(vertex.toArray().every(Number.isFinite));
      assert.ok(
        vertex.distanceTo(new THREE.Vector3(...pose.pel)) < 3,
        'skin must stay near its character',
      );
    }
  }
  assert.equal(JSON.stringify(pose), before, 'rendering must not mutate solved poses');
  samples++;
}
assert.equal(loads, 1, 'model switching must reuse the loaded GLB');
assert.equal(deps.scene.children.length, 2);
assert.equal(character.setModel('detailed'), 'mpfb', 'old saved preference migrates to MPFB');
const mae = TECHS.find((tech) => tech.id === 'mae');
for (const level of mae.levels) {
  const frames = getSeq(mae.id, mae.cat, level);
  for (const side of ['L', 'R']) {
    const finish = frames.find((f) => f.kime).p;
    const pose = constrainJoints(solve(side === 'L' ? mirror(finish) : finish));
    character.draw(pose, 1);
    skin.skeleton.update();
    const tip = skin
      .boneTransform(toeTips[side].i, new THREE.Vector3())
      .applyMatrix4(skin.matrixWorld);
    const pad = new THREE.Vector3(...strikePoint(pose, side + 'F', mae.footSurface));
    assert.ok(tip.y > pad.y + 0.03 && tip.z < pad.z, level + ' ' + side + ' toe silhouette');
    const ball = mpfb.bones.get('ball_' + side.toLowerCase()).getWorldPosition(new THREE.Vector3());
    assert.ok(ball.distanceTo(pad) < 0.02, 'marker at the base of the toes');
  }
}
assert.equal(
  fingerprint.digest('hex'),
  '235abccd80ca7ab24886e13ecae98a04205c7ee407299b900bd9029c5474f6e9',
);
// Opening and closing the hand must not introduce a transient finger fan.
{
  const sequence = getSeq('shuto_uke', 'x', 'chudan');
  const open = constrainJoints(solve(sequence.find((f) => f.kime).p));
  character.setModel('mpfb');
  const withState = (state) => ({
    ...open,
    hL: { ...open.hL, open: state },
    hR: { ...open.hR, open: state },
  });
  character.draw(withState(false), 1);
  for (let n = 0; n < 72; n++) {
    const pose = withState(n < 40),
      fitted = fitConstrainedMpfbArms(pose);
    character.draw(pose, 1 / 60);
    deps.scene.updateMatrixWorld(true);
    for (const [side, key] of [
      ['l', 'L'],
      ['r', 'R'],
    ]) {
      const axis = new THREE.Vector3(...fitted['h' + key].t);
      for (const finger of ['index', 'middle', 'ring', 'pinky']) {
        const name = finger + '_03_' + side;
        const tip = mpfb.bones.get(name).localToWorld(fingerTips.get(name).clone());
        const knuckle = mpfb.bones
          .get(finger + '_01_' + side)
          .getWorldPosition(new THREE.Vector3());
        const inward = tip.sub(knuckle).dot(axis) * (finger === 'index' ? -1 : 1);
        assert.ok(
          inward >= -0.001 && inward < 0.01,
          'opening and closing stay within the fitted finger taper',
        );
      }
    }
  }
}
// A failed asset load must leave the original renderer usable and allow retry.
let tries = 0;
const statuses = [];
const failedDeps = dependencies();
const failing = createCharacter({
  ...failedDeps,
  loadAsset: () => {
    tries++;
    throw Error('offline');
  },
  onStatus: (s) => statuses.push(s),
  onError: () => {},
});
failing.setModel('mpfb');
await failing.load();
assert.equal(statuses.at(-1), 'error');
assert.ok(failedDeps.scene.children[0].visible);
failing.setModel('mpfb');
await failing.load();
assert.equal(tries, 2);
console.log(
  `Character checks passed: ${samples} poses, 53 MPFB bones, skinned vertices, exact joint anchors, bind spine curvature, fingertip clearance, arm/body clearance, coherent elbow hinges, legacy fingerprint, model reuse, and load failure/retry.`,
);
