import { sceneSurprise } from '../public/js/scene/scene-surprises.js';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { solve } from '../public/js/core/kinematics.js';
import { getSeq } from '../public/js/core/techniques.js';
import { cloudTexture, sunsetSea } from '../public/js/scene/atmosphere.js';
import { trainingLight } from '../public/js/scene/training-light.js';
import { volcanicRockMaterial } from '../public/js/scene/volcanic-rock.js';
import { sceneryVisibility } from '../public/js/scene/scenery-visibility.js';
import { forestDeer } from '../public/js/scene/forest-deer.js';
import { grazingGround, plantingClearance } from '../public/js/scene/forest-layout.js';
import { addWoodland } from '../public/js/scene/woodland.js';
import { sceneParticles } from '../public/js/scene/scene-particles.js';
import { stoneGeometry } from '../public/js/scene/scenic-materials.js';
import { createForestVegetation, forestPlantable } from '../public/js/scene/forest-vegetation.js';
import { createNatureStream, NATURE_STREAM_LENGTH } from '../public/js/scene/outdoor-water.js';
import { createLighthouseBeacon } from '../public/js/scene/lighthouse-beacon.js';
import { createSceneAccents } from '../public/js/scene/scene-accents.js';
import { winterHeight } from '../public/js/scene/winter-sanctuary.js';
import { beachHeight } from '../public/js/scene/beach-landscape.js';
import { summitHeight } from '../public/js/scene/volcanic-summit.js';
const envGroup = new THREE.Group(),
  std = (options) => new THREE.MeshStandardMaterial(options);
const rng = (seed) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};
const noise = cloudTexture(THREE, rng(143));
const light = trainingLight(THREE);
const kick = solve(getSeq('mae', 'geri', 'jodan').find((frame) => frame.kime).p);
const original = structuredClone(kick);
const programs = new Set();
for (const name of ['dojo', 'ferroviarios', 'natureza', 'praia', 'vulcao', 'neve']) {
  const floor = name === 'vulcao' ? volcanicRockMaterial(THREE, std) : std();
  light.apply(floor, name, noise);
  programs.add(floor.customProgramCacheKey());
  const shader = { ...THREE.ShaderLib.standard, uniforms: {} };
  floor.onBeforeCompile(shader);
  if (name === 'vulcao') assert.match(shader.fragmentShader, /basaltNoise/);
  assert.equal(shader.uniforms.lightNoise.value, noise);
  const [heel, toe, raisedHeel, raisedToe] = shader.uniforms.contactFeet.value;
  light.track(kick);
  assert(
    Math.abs(heel.y) < 0.01 && Math.abs(toe.y) < 0.01 && toe.z > heel.z,
    'planting foot follows the floor',
  );
  assert(raisedHeel.y > 1 && raisedToe.y > 1, 'high kick clears both shadow contacts');
  light.track({ ...kick, footR: kick.footL });
  assert(raisedHeel.equals(heel) && raisedToe.equals(toe), 'contacts update after landing');
}
assert.equal(programs.size, 6, 'Three.js distinguishes all six floor shaders');
assert.deepEqual(kick, original, 'lighting never mutates the pose');
noise.dispose();
for (const winter of [false, true]) {
  const grove = new THREE.Group();
  addWoodland(THREE, grove, rng(391), winter);
  assert.equal(grove.children.length, 1);
  const [trees] = grove.children;
  assert(trees.isInstancedMesh);
  const habits = trees.geometry.attributes.habit;
  assert.equal(habits.count, trees.count);
  assert(
    new Set(Array.from({ length: trees.count }, (_, i) => habits.getX(i))).size === trees.count,
    'every cedar has its own branch arrangement',
  );
  const transform = new THREE.Matrix4(),
    originals = new Map();
  for (let i = 0; i < trees.count; i++) {
    trees.getMatrixAt(i, transform);
    const { x, z } = new THREE.Vector3().setFromMatrixPosition(transform);
    assert(Math.hypot(x, z) >= (winter ? 34 : 22), 'trees leave the training area and paths clear');
    originals.set(x, [z, habits.getX(i), trees.instanceColor.getY(i)]);
  }
  const camera = new THREE.PerspectiveCamera(32, 1.5, 0.05, 160);
  camera.position.set(0, 1.6, 0);
  const checkVisibility = sceneryVisibility(THREE, grove);
  function face(z) {
    camera.lookAt(0, 1.6, z);
    checkVisibility(camera);
    assert(
      trees.count > 0 && trees.count < originals.size * 0.75,
      'skip trees outside the camera view',
    );
    const version = trees.instanceMatrix.version;
    checkVisibility(camera);
    assert.equal(trees.instanceMatrix.version, version, 'stationary views reuse uploaded buffers');
    const visible = [];
    for (let i = 0; i < trees.count; i++) {
      trees.getMatrixAt(i, transform);
      const { x, z } = new THREE.Vector3().setFromMatrixPosition(transform);
      assert.deepEqual([z, habits.getX(i), trees.instanceColor.getY(i)], originals.get(x));
      visible.push(x);
    }
    return visible;
  }
  const initial = face(-1);
  assert.notDeepEqual(face(1), initial);
  assert.deepEqual(face(-1), initial, 'orbiting back brings back the same trees');
}
const a = stoneGeometry(THREE, 1, 1),
  b = stoneGeometry(THREE, 1, 2);
assert.notDeepEqual(a.attributes.position.array, b.attributes.position.array);
for (const geometry of [a, b]) {
  assert(geometry.attributes.normal.array.every(Number.isFinite));
  assert.equal(geometry.attributes.uv.count, geometry.attributes.position.count);
}
for (const kind of ['dojo', 'ferroviarios', 'natureza', 'vulcao']) {
  const group = new THREE.Group();
  const tick = sceneParticles(THREE, group, kind, rng(1234));
  const dust = group.getObjectByName(kind === 'vulcao' ? 'rising-embers' : 'sunlit-dust');
  const leaves = group.getObjectByName('falling-leaves');
  const before = leaves?.instanceMatrix.array.slice();
  tick(0);
  assert.equal(dust.material.uniforms.time.value, 0);
  if (kind === 'natureza' || kind === 'dojo') assert.deepEqual(leaves.instanceMatrix.array, before);
  tick(0.25);
  assert.equal(dust.material.uniforms.time.value, 0.25);
  if (leaves) {
    assert.notDeepEqual(leaves.instanceMatrix.array, before);
    assert(leaves.instanceMatrix.array.every(Number.isFinite));
  }
}
const update = createForestVegetation({ THREE, envGroup, std, rng });
const matrix = new THREE.Matrix4(),
  position = new THREE.Vector3();
let triangles = 0,
  instances = 0,
  highestLeaf = 0,
  lowestLeaf = Infinity;
assert(envGroup.children.length <= 10, 'vegetation stays within ten instanced drawing batches');
for (const mesh of envGroup.children) {
  assert(mesh.isInstancedMesh, 'repeated plants share geometry and material');
  triangles +=
    ((mesh.geometry.index?.count || mesh.geometry.attributes.position.count) / 3) * mesh.count;
  instances += mesh.count;
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, matrix);
    assert(matrix.elements.every(Number.isFinite));
    position.setFromMatrixPosition(matrix);
    assert(
      Math.hypot(position.x, position.z - 1.6) > 4.8,
      'full kata area remains free of vegetation',
    );
    if (
      [
        'woodland-ferns',
        'woodland-grasses',
        'woodland-rosettes',
        'woodland-moss',
        'woodland-leaf-litter',
      ].includes(mesh.name)
    ) {
      assert(
        forestPlantable(position.x, position.z),
        'ground cover leaves the stream and path open',
      );
      const scale = new THREE.Vector3().setFromMatrixScale(matrix);
      mesh.geometry.computeBoundingBox();
      assert(
        mesh.geometry.boundingBox.max.y * scale.y < 0.55,
        'ground cover remains below knee height',
      );
    }
    if (mesh.name === 'forest-leaves') {
      highestLeaf = Math.max(highestLeaf, position.y);
      lowestLeaf = Math.min(lowestLeaf, position.y);
    }
  }
}
assert(
  highestLeaf > 7 && lowestLeaf < 3.6,
  'canopy has several heights rather than one shrub layer',
);
assert(triangles < 650000, 'forest geometry stays within the mobile scene budget');
assert(instances < 210000, 'foliage instance buffers remain bounded');
const sectors = Array(16).fill(0);
for (const name of [
  'woodland-ferns',
  'woodland-grasses',
  'woodland-rosettes',
  'woodland-moss',
  'woodland-shrubs',
])
  assert(
    envGroup.getObjectByName(name)?.count > 20,
    'varied low plants form more than isolated tufts',
  );
const canopy = envGroup.getObjectByName('forest-leaves');
for (let i = 0; i < canopy.count; i++) {
  canopy.getMatrixAt(i, matrix);
  position.setFromMatrixPosition(matrix);
  if (Math.hypot(position.x, position.z - 1.6) < 24) {
    const angle = Math.atan2(position.z - 1.6, position.x) + Math.PI;
    sectors[Math.min(15, Math.floor((angle / (2 * Math.PI)) * 16))]++;
  }
}
assert(
  sectors.every((count) => count > 1600),
  'near woodland has full canopy coverage in every direction',
);
const streamGroup = new THREE.Group();
const addM = (geometry, material, x, y, z, options = {}) => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(options.rx || 0, options.ry || 0, options.rz || 0);
  if (options.s) mesh.scale.set(...options.s);
  streamGroup.add(mesh);
  return mesh;
};
createNatureStream({
  THREE,
  envGroup: streamGroup,
  std,
  addM,
  rng,
  ctex: () => new THREE.Texture(),
});
const river = streamGroup.getObjectByName('woodland-stream'),
  bank = streamGroup.getObjectByName('woodland-stream-bank');
for (const mesh of [river, bank]) {
  mesh.geometry.computeBoundingBox();
  const box = mesh.geometry.boundingBox;
  assert(
    box.min.x <= -96 && box.max.x >= 96,
    'both river ends lie beyond fog plus the orbit-camera range',
  );
  const positions = mesh.geometry.attributes.position;
  for (let i = 0; i < positions.count; i++)
    assert(
      Math.hypot(positions.getX(i), positions.getZ(i) - 1.6) > 4.8,
      'river stays outside the kata footprint',
    );
}
assert.equal(
  river.material.map.repeat.x,
  NATURE_STREAM_LENGTH / 4,
  'long river preserves ripple scale',
);
assert(
  streamGroup.getObjectByName('woodland-bank-stones').count > 200,
  'bank detail continues along the long river',
);
// Place a boulder directly under an existing plant and rebuild. Verify canopy
// radius clearance as well as root clearance from the actual bank instances.
envGroup.getObjectByName('woodland-rosettes').getMatrixAt(0, matrix);
const testRock = new THREE.Mesh(stoneGeometry(THREE, 0.65, 93, 3), std());
testRock.position.setFromMatrixPosition(matrix);
streamGroup.add(testRock);
const clear = plantingClearance(THREE, streamGroup);
assert(!clear(testRock.position.x, testRock.position.z, 0.1));
createForestVegetation({ THREE, envGroup: streamGroup, std, rng });
for (const name of [
  'woodland-rosettes',
  'woodland-grasses',
  'woodland-ferns',
  'woodland-moss',
  'woodland-shrubs',
]) {
  const plants = streamGroup.getObjectByName(name);
  plants.geometry.computeBoundingSphere();
  const radius = plants.geometry.boundingSphere.radius;
  for (let i = 0; i < plants.count; i++) {
    plants.getMatrixAt(i, matrix);
    const scale = new THREE.Vector3().setFromMatrixScale(matrix);
    position.setFromMatrixPosition(matrix);
    const reach = radius * Math.max(scale.x, scale.z);
    assert(clear(position.x, position.z, reach), name + ' clears projected stone bounds');
  }
}
const meadow = new THREE.Group(),
  advance = forestDeer(THREE, meadow, rng);
const animals = meadow.children.filter((mesh) => mesh.isSkinnedMesh);
assert.equal(animals.length, 2);
assert(animals.every((mesh) => mesh.geometry.index.count < 3000 * 3));
const modes = animals.map(() => new Set());
const lastPosition = animals.map((animal) => animal.position.clone());
const nose = new THREE.Vector3();
for (let frame = 0; frame < 3000; frame++) {
  advance(0.1);
  meadow.updateMatrixWorld(true);
  assert(animals[0].position.distanceTo(animals[1].position) > 2.35);
  animals.forEach((animal, i) => {
    const { x, z } = animal.position;
    assert(
      grazingGround(x, z) && z < -11 && clear(x, z, 1),
      'deer stay across the stream in the glades',
    );
    const distance = animal.position.distanceTo(lastPosition[i]);
    assert(distance < 0.07, 'no teleporting between grazing patches');
    lastPosition[i].copy(animal.position);
    nose.set(0.317, 0, 0).applyMatrix4(animal.getObjectByName('head').matrixWorld);
    assert(
      nose.y > 0.012 && clear(nose.x, nose.z, 0.12),
      'muzzle stays above the ground and away from rocks',
    );
    if (nose.y < 0.075) modes[i].add('grazing');
    if (nose.y > 1) modes[i].add('alert');
    if (distance > 0.025) modes[i].add('walking');
  });
}
assert(
  modes.every((states) => states.size === 3),
  'both deer graze, look up and move',
);
console.log(
  'Forest checks passed for bank and boulder clearance and five simulated minutes of deer motion.',
);
const foliage = envGroup.getObjectByName('forest-leaves'),
  shader = { uniforms: {}, vertexShader: '#include <begin_vertex>' };
foliage.material.onBeforeCompile(shader);
update(0.5);
assert.equal(shader.uniforms.woodlandTime.value, 0.5, 'breeze updates one shared shader uniform');
assert(shader.vertexShader.includes('USE_INSTANCING'));
for (const [kind, heightAt] of [
  ['dojo', () => 0],
  ['praia', beachHeight],
  ['vulcao', summitHeight],
  ['neve', winterHeight],
]) {
  const group = new THREE.Group();
  createSceneAccents({ THREE, envGroup: group, std, kind, heightAt });
  assert(group.children.length <= 2, 'scene accents stay sparse and batched');
  for (const mesh of group.children)
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      assert(matrix.elements.every(Number.isFinite));
      position.setFromMatrixPosition(matrix);
      assert(
        Math.hypot(position.x, position.z) > 6,
        'decorative objects stay outside kata footwork',
      );
    }
}
console.log(
  `Scene details passed: ${envGroup.children.length} vegetation batches, ${instances} instances, ${triangles} triangles; layered canopy, clear training/stream/path areas, bounded wind and peripheral accents.`,
);

const beaconGroup = new THREE.Group();
const turn = createLighthouseBeacon({ THREE, envGroup: beaconGroup, x: 47, y: 5, z: -8 });
const rotor = beaconGroup.getObjectByName('lighthouse-beacon'),
  start = rotor.rotation.y;
const source = rotor.position.clone(),
  spot = rotor.getObjectByName('lighthouse-beacon-light');
assert(
  spot.isSpotLight && !spot.castShadow,
  'beacon uses one local light without a shadow-map pass',
);
assert(spot.distance < 30, 'beam cannot reach the training area from the distant cape');
turn(0);
assert.equal(rotor.rotation.y, start, 'static initial beacon for reduced motion');
turn(7.5);
assert(
  Math.abs(rotor.rotation.y - start - Math.PI / 2) < 1e-10,
  'slow quarter turn in 7.5 seconds',
);
turn(22.5);
assert(Math.abs(rotor.rotation.y - start) < 1e-10, 'one full rotation every 30 seconds');
assert(rotor.position.equals(source), 'light rotates about the fixed lantern');
const beam = rotor.getObjectByName('lighthouse-light-beam');
beam.geometry.computeBoundingBox();
assert(
  beam.geometry.boundingBox.min.z >= -1e-5 && beam.geometry.boundingBox.max.z <= 24.001,
  'beam begins at the lamp and stays local',
);
assert(
  beam.material.transparent && !beam.material.depthWrite && beam.material.fog,
  'beam fades without blocking objects or ignoring fog',
);
console.log(
  'Lighthouse beacon passed: 30-second rotation, fixed source, short local light, fog-aware beam and static initial state.',
);

// Exercise multiple complete cycles without a wall-clock timer or live renderer.
for (const [kind, feature] of Object.entries({
  praia: 'whale-back',
  natureza: 'stream-butterflies',
  vulcao: 'lava-fountain',
  neve: 'snow-hare',
  dojo: 'origami-crane',
  ferroviarios: 'stray-basketball',
})) {
  const group = new THREE.Group();
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(), sunsetSea(THREE, new THREE.Texture()));
  sea.name = 'beach-sea';
  if (kind === 'praia') group.add(sea);
  const tick = sceneSurprise(THREE, group, kind, rng(715));
  const event = group.getObjectByName('scene-surprise');
  const subject = event.getObjectByName(feature);
  assert(subject && !event.visible);
  let previous = false,
    visibleFrames = 0;
  const starts = [];
  for (let i = 1; i <= 240 * 20; i++) {
    tick(0.05);
    if (event.visible && !previous) starts.push(i / 20);
    previous = event.visible;
    if (!event.visible) {
      assert.equal(sea.material.uniforms.wake.value.z, 0);
      continue;
    }
    const age = i / 20 - starts.at(-1);
    if (age > 2.45 && age < 2.6) {
      if (kind === 'praia') {
        const blow = event.getObjectByName('whale-blow');
        const wake = sea.material.uniforms.wake.value;
        assert(subject.position.y > -1);
        assert(
          subject.position.z < -110 && subject.position.z > -142,
          'whale stays far offshore and clear of the stretched horizon',
        );
        assert.equal(wake.y, subject.position.z);
        assert.equal(wake.x, subject.position.x);
        assert.equal(blow.position.z, subject.position.z);
        assert(wake.z > 0.9);
        assert(blow.material.uniforms.clock.value > 2.4);
      }
      if (kind === 'neve')
        assert(subject.position.x < -6, 'hare pauses clear of the default sightline');
    }
    if (!subject.visible || subject.count === 0) continue;
    visibleFrames++;
    assert([...subject.position.toArray(), ...subject.scale.toArray()].every(Number.isFinite));
    if (subject.isInstancedMesh) {
      assert(subject.instanceMatrix.array.every(Number.isFinite));
      assert(subject.instanceColor.array.every(Number.isFinite));
    }
  }
  assert(visibleFrames > 60);
  assert(starts.length >= 3 && starts.length <= 4);
  for (let i = 1; i < starts.length; i++) assert(Math.abs(starts[i] - starts[i - 1] - 60) < 6.1);
}
console.log('All six scene surprises recur about once per minute and clear between visits.');
