import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createForestVegetation, forestPlantable } from '../public/js/scene/forest-vegetation.js';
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
assert(envGroup.children.length <= 7, 'vegetation stays within seven instanced drawing batches');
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
    if (['woodland-ferns', 'woodland-grasses', 'woodland-leaf-litter'].includes(mesh.name)) {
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
assert(triangles < 400000, 'forest geometry stays within the mobile scene budget');
assert(instances < 80000, 'foliage instance buffers remain bounded');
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
