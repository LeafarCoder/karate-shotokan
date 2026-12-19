import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { createCharacter } from '../public/js/scene/character.js';
import { createDojoGroup } from '../public/js/scene/dojo-group.js';
import { dojoProfiles } from '../public/js/scene/dojo-build.js';
import { profiles } from '../public/js/scene/dojo-profile.js';
import { dojoFace, sculptFace } from '../public/js/scene/dojo-faces.js';
import { fitPortrait, portraits } from '../public/js/scene/dojo-portrait.js';
import { createDojoStudent } from '../public/js/scene/dojo-student.js';
import { loadTestModel } from './load-test-model.mjs';

const envGroup = new THREE.Group();
const options = { THREE, envGroup, std: (o) => new THREE.MeshStandardMaterial(o) };
const mat = createDojoStudent(options);
const group = createDojoGroup(options);
const assets = { sensei: 'sensei', karate: 'karate-prototype', kento: 'kento', mpfb: 'mpfb-human' };
let loads = 0;
const hero = createCharacter({
  THREE,
  scene: new THREE.Scene(),
  M: {},
  MAT: {},
  loadAsset: (id) => {
    loads++;
    return loadTestModel(assets[id]);
  },
  onModel(template) {
    group.setModel(template);
    mat.setModel(template);
  },
  onError(error) {
    throw error;
  },
});
const visible = (name) => {
  const result = [];
  envGroup.traverseVisible((mesh) => {
    if (mesh.name === name) result.push(mesh);
  });
  return result;
};
const hash = (mesh) =>
  createHash('sha256').update(mesh.geometry.attributes.position.array).digest('hex');
const classmates = ['dojo-practice-group', 'dojo-partner-group'].flatMap(
  (id) => envGroup.getObjectByName(id).children,
);
const haircuts = () =>
  classmates.map((root) => root.children.find((mesh) => mesh.name.startsWith('dojo-hair-')));
const styles = haircuts().map(hash);
assert.equal(new Set(styles).size, 8, 'eight distinct haircut meshes in Figura');
const roster = [...classmates, envGroup.getObjectByName('dojo-student')];
function strandBatches() {
  const batches = [];
  envGroup.traverseVisible((obj) => {
    if (obj.isLineSegments && obj.name.startsWith('dojo-strands-')) batches.push(obj);
  });
  assert.equal(batches.length, 9);
  return batches;
}
const strands = strandBatches();
assert.equal(new Set(strands.map(hash)).size, 9, 'each cut has its own strand paths');
for (const batch of strands) {
  const { position, taper } = batch.geometry.attributes;
  assert(position.array.every(Number.isFinite));
  assert.equal(taper.count, position.count);
  assert(taper.array.every((a) => a >= 0 && a <= 1));
  assert(
    taper.array.filter((a) => a === 0).length >= 600,
    'fine strands end with a transparent tip',
  );
}
function checkAtlas(name, eyeNames = []) {
  const tiles = new Set();
  for (const root of roster) {
    const uv = root.getObjectByName(name).geometry.attributes.portraitUV;
    const tile = (a, i) => Math.floor(a.getX(i) * 3) + 3 * Math.floor((1 - a.getY(i)) * 3);
    const index = tile(uv, 0);
    const side = root.getObjectByName(name).geometry.attributes.profileUV;
    assert.equal(side.count, uv.count);
    assert(side.array.every(Number.isFinite));
    let coverage = 0;
    tiles.add(index);
    assert(uv.array.every(Number.isFinite));
    let opaque = 0;
    for (let i = 0; i < uv.count; i++) {
      assert.equal(tile(uv, i), index, 'each face stays within one portrait');
      assert.equal(tile(side, i), index, 'side and front sample the same person');
      assert(side.getZ(i) >= 0 && side.getZ(i) <= 1);
      if (side.getZ(i) > 0.35) coverage++;
      assert(uv.getZ(i) >= 0 && uv.getZ(i) <= 1);
      assert(uv.getW(i) > 0 && uv.getW(i) <= 1);
      if (uv.getZ(i) > 0.95) opaque++;
    }
    assert(coverage > 5, 'side detail reaches the cheek');
    assert(opaque > 50, 'portrait covers the central face');
    for (const eye of eyeNames) {
      const iris = root.getObjectByName(eye).geometry.attributes.irisUV;
      for (let i = 0; i < iris.count; i++)
        assert.equal(tile(iris, i), index, 'iris matches its face');
    }
  }
  assert.deepEqual([...tiles].sort(), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
}
checkAtlas('dojo-figure-face');
// Probe the bind landmarks independent of vertex density in a given export.
for (const [id, portrait] of Object.entries(portraits)) {
  for (const rig of ['mpfb', 'kento']) {
    const k = rig === 'kento';
    const y = k ? 1.685 : 1.6764,
      z = k ? 0.01 : 0.158;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [k ? 0.032 : 0.0338, y, z, 0, y - (k ? 0.044 : 0.051), z, 0, y - (k ? 0.067 : 0.077), z],
        3,
      ),
    );
    fitPortrait(THREE, geo, { id }, rig);
    const uv = geo.attributes.portraitUV;
    assert.equal(uv.getZ(0), 0, 'no duplicate pupil under the eyelid');
    for (const [i, [x, py]] of [
      [1, portrait.nose],
      [2, portrait.mouth],
    ]) {
      assert(
        Math.abs(uv.getX(i) * 1254 - x) < 0.01 && Math.abs((1 - uv.getY(i)) * 1254 - py) < 0.01,
      );
      assert.equal(uv.getZ(i), 1);
    }
  }
}
// Probe the actual deformation on both sets of bind landmarks. Checking
// the ratios catches a return to one shared head shape even if the UVs differ.
for (const kento of [false, true]) {
  const y = kento ? 1685 : 1676.4,
    z = kento ? -84 : 55,
    eye = kento ? 32 : 33.8;
  const aperture = kento ? 3.3 : 4.7;
  const scale = kento ? 0.632 : 0.656;
  for (const [id, reference] of Object.entries(portraits)) {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry());
    mesh.name = kento ? 'Object_233' : 'MPFB_Human';
    const anchors = [
      [eye, 0, 95],
      [eye, -aperture, 95],
      [eye, aperture, 95],
      [kento ? 18 : 17, kento ? 44 : 51, 102],
      [kento ? 59 : 57, 101, 58],
      [0, 124, 91],
      [0, kento ? 34 : 41, 125],
      [0, kento ? 67 : 77, 112],
      [0, 107, kento ? 109 : 106],
    ];
    mesh.geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        anchors.flatMap(([x, d, f]) => [x / 1000, (y - d) / 1000, (z + f) / 1000]),
        3,
      ),
    );
    sculptFace(THREE, mesh, dojoFace(id, id === 'mat' || dojoProfiles[id]?.female), kento);
    const p = mesh.geometry.attributes.position;
    const lid = mesh.geometry.morphAttributes.position[0];
    const height = (p.getY(1) - p.getY(2)) * 1000;
    const closed = height + (lid.getY(1) - lid.getY(2)) * 1000;

    const near = (name, actual, target, tolerance) =>
      assert(
        Math.abs(actual - target) < tolerance,
        id + ' ' + name + ' was ' + actual + ' mm, expected ' + target + ' mm',
      );
    near('eye centre', p.getX(0) * 1000, reference.eyes[2] * scale, 0.5);
    near('lid opening', height, (reference.lids[1] + reference.lids[2]) * scale, kento ? 2.6 : 1.9);
    near('closed lids', closed, 0, 0.1);
    near('nose wing', p.getX(3) * 1000, reference.nose[2] * scale, 1.2);
    near('jaw angle', p.getX(4) * 1000, reference.mandible[0] * scale, 3);
    near('chin', y - p.getY(5) * 1000, (reference.chin - reference.eyes[1]) * scale, 2);
    const [, eyeLine, base, , tip, tipY, lip, chin] = profiles[id];
    const mm = ((reference.chin - reference.eyes[1]) * scale) / (base - eyeLine);
    near('nose to lip depth', (p.getZ(6) - p.getZ(7)) * 1000, (tip - lip) * mm, 1.3);
    near('chin to lip depth', (p.getZ(8) - p.getZ(7)) * 1000, (chin - lip) * mm, 3.3);
    near('tip below eye', y - p.getY(6) * 1000, (tipY - eyeLine) * mm, 6);
  }
}
const women = Object.values(dojoProfiles).filter((student) => student.female);
const movingHair = women.map(({ cut }) => envGroup.getObjectByName('dojo-hair-' + cut));
assert.equal(new Set(movingHair).size, 3);
assert.equal(
  new Set(movingHair.map((hair) => hair.parent.parent)).size,
  2,
  'women participate in solo and partner drills',
);
assert.equal(new Set(women.map(({ hips }) => hips)).size, 3, 'distinct lower body proportions');
function checkGroupMotion(name) {
  const peaks = [0, 0, 0];
  const faces = classmates.map((root) => root.getObjectByName(name));
  const blinks = new Set();
  for (let frame = 0; frame < 192; frame++) {
    group.update(1 / 30);
    for (const mesh of faces) {
      if (mesh.morphTargetInfluences[mesh.morphTargetDictionary.blink] > 0.7) blinks.add(mesh);
    }
    movingHair.forEach((hair, i) => {
      const [x, z] = hair.morphTargetInfluences;
      peaks[i] = Math.max(peaks[i], Math.hypot(x, z));
    });
  }
  assert.equal(blinks.size, 8, 'independent eyelids close during practice');
  for (const peak of peaks) assert(peak > 0.025 && peak < 0.85, 'bounded spring motion: ' + peak);
  const camera = new THREE.PerspectiveCamera(110, 2, 0.05, 60);
  camera.position.set(0, 1, 16);
  camera.lookAt(0, 1, 0);
  group.prepare(camera, true);
  for (const hair of movingHair) {
    assert(
      hair.morphTargetInfluences.every((v) => Math.abs(v) < 1e-6),
      'reduced motion stops hair',
    );
    const weights = hair.geometry.morphAttributes.position[0];
    assert.equal(weights.getX(0), 0, 'hairline stays attached');
    assert(
      weights.array.some((w) => w > 0.04),
      'ends of the locks can swing',
    );
  }
  for (const mesh of faces) assert.equal(mesh.morphTargetInfluences[0], 0);
  group.prepare(camera);
}
function checkBuilds(name) {
  const rigs = classmates.map((root) => root.getObjectByName(name).skeleton);
  for (const joint of ['spine_03', 'pelvis', 'upperarm_l', 'thigh_l']) {
    // The local width and depth both contribute to the bind determinant.
    const sizes = rigs.map(({ bones, boneInverses }) => {
      const index = bones.findIndex((bone) => bone.name === joint);
      assert(index >= 0, joint);
      return Math.abs(boneInverses[index].determinant());
    });
    assert(Math.max(...sizes) / Math.min(...sizes) > 1.35, joint + ' varies across classmates');
  }
}
const originalDocument = globalThis.document;
globalThis.document = { hidden: false };
try {
  hero.setModel('sensei');
  hero.setModel('legacy');
  await hero.load('sensei');
  assert.equal(visible('character-sensei').length, 0, 'a late load cannot override Figura');
  const corner = envGroup.getObjectByName('dojo-student');
  const tie = corner.getObjectByName('dojo-student-ponytail');
  const tail = tie.getObjectByName('dojo-ponytail-locks');
  let swing = 0;
  for (let i = 0; i < 180; i++) {
    mat.update(1 / 60);
    swing = Math.max(swing, Math.hypot(tail.rotation.x, tail.rotation.z));
  }
  assert(swing > 0.1 && swing < 0.85, 'head acceleration produces bounded hair swing');
  const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 30);
  camera.position.set(1, 1, 6.4);
  camera.lookAt(corner.position);
  mat.prepare(camera, true);
  assert(tail.quaternion.angleTo(new THREE.Quaternion()) < 1e-6, 'reduced motion resets the hair');
  mat.prepare(camera);
  for (const id of Object.keys(assets)) {
    hero.setModel(id);
    const main = await hero.load(id);
    const name = id === 'kento' ? 'Object_233' : 'MPFB_Human';
    const skin = main.group.getObjectByName(name);
    const original = hash(skin);
    const faces = visible(name);
    assert.equal(faces.length, 9, id + ' dresses the entire dojo');
    assert.equal(new Set(faces.map(hash)).size, 9, 'each student has a distinct sculpt');
    assert.equal(new Set(faces.map((m) => m.skeleton.bones[0])).size, 9, 'independent skeletons');
    assert(!faces.some((m) => m.skeleton.bones[0] === skin.skeleton.bones[0]));
    assert.equal(visible(id === 'kento' ? 'Object_235' : 'MPFB_Hair').length, 0);
    assert.deepEqual(haircuts().map(hash), styles, id + ' keeps the class hairstyles');
    checkBuilds(name);
    checkAtlas(name, id === 'kento' ? ['Object_239', 'Object_240'] : ['MPFB_Eyes']);
    assert(faces.every((m) => m.geometry.attributes.portraitUV));
    assert(!skin.geometry.attributes.portraitUV, 'portrait fitting is private to each student');
    if (id === 'sensei') checkGroupMotion(name);
    assert.equal(visible('dojo-student-ponytail').length, 1);
    const identity = faces.map(hash);
    let elapsed = 0;
    for (const t of [0, 2.1, 3.35, 27, 34, 41]) {
      group.update(t - elapsed);
      mat.update(t - elapsed);
      elapsed = t;
      envGroup.updateMatrixWorld(true);
      for (const mesh of faces) {
        mesh.skeleton.update();
        assert(mesh.skeleton.boneMatrices.every(Number.isFinite));
      }
      for (const hair of haircuts()) {
        const body = hair.parent.getObjectByName(name);
        const skull = body.skeleton.getBoneByName('head').getWorldPosition(new THREE.Vector3());
        skull.applyMatrix4(body.parent.matrixWorld);
        assert(
          hair.getWorldPosition(new THREE.Vector3()).distanceTo(skull) < 0.15,
          hair.name + ' follows the head during drills',
        );
      }
      const woman = corner.getObjectByName(name);
      const head = woman.skeleton.bones.find((b) => b.name === 'head');
      const p = head.getWorldPosition(new THREE.Vector3()).applyMatrix4(woman.parent.matrixWorld);
      assert(
        tie.getWorldPosition(new THREE.Vector3()).distanceTo(p) < 0.25,
        'tie follows the moving skull',
      );
      if (t === 34) {
        const positions = woman.geometry.attributes.position;
        for (let i = 0; i < positions.count; i++) {
          if (positions.getY(i) < 1.55) continue;
          woman.boneTransform(i, p).applyMatrix4(woman.matrixWorld);
          assert(p.y >= 0.026, id + ' face clears the mat in the full fold');
        }
      }
    }
    assert.equal(hash(skin), original, 'student animation leaves the lesson mesh untouched');
    mat.prepare(camera, true);
    mat.prepare(camera);
    let disposed = false;
    faces[0].geometry.addEventListener('dispose', () => {
      disposed = true;
    });
    hero.setModel('legacy');
    assert(disposed && !visible(name).length, 'switching releases the previous face buffers');
    hero.setModel(id);
    assert.deepEqual(visible(name).map(hash), identity, 'same students after switching back');
    strandBatches().forEach((batch, i) =>
      assert.equal(batch, strands[i], 'strands persist across switches'),
    );
  }
  assert.equal(loads, 4, 'one load per selected asset, including cached switches');
} finally {
  if (originalDocument === undefined) delete globalThis.document;
  else globalThis.document = originalDocument;
}
console.log(
  'Dojo models passed: shared loading, nine distinct faces, varied builds, nine haircuts with tapered strands, independent rigs, mat clearance, hair swing, switching and cleanup.',
);
