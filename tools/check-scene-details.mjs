import assert from 'node:assert/strict';
import * as THREE from 'three';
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
