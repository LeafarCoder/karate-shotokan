import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createDojoSurfaces } from '../public/js/scene/dojo-surfaces.js';
import { createDojoEquipment } from '../public/js/scene/dojo-equipment.js';
import { createDojoGarden } from '../public/js/scene/dojo-garden.js';

// The drawing operations are stubbed; dimensions, materials and geometry are real Three.js.
const context = new Proxy(
  {},
  {
    get: (_, property) =>
      property === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {},
  },
);
function ctex(width, height, draw, repeat) {
  draw(context, width, height);
  const texture = new THREE.Texture({ width, height });
  if (repeat) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(...repeat);
  }
  return texture;
}
const envGroup = new THREE.Group(),
  ceilingGroup = new THREE.Group();
const std = (options) => new THREE.MeshStandardMaterial(options);
const surfaces = createDojoSurfaces({ THREE, std, ctex });
function addM(geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  envGroup.add(mesh);
  return mesh;
}
createDojoEquipment({ THREE, envGroup, std, surfaces });
const update = createDojoGarden({ THREE, envGroup, std, addM, ctex, ceilingGroup, surfaces });
const garden = envGroup.getObjectByName('dojo-garden');
assert(garden.userData.depth >= 20, 'garden has real depth beyond the former 5.4 m courtyard');
assert(
  garden.userData.treeCount >= 8 && garden.userData.leafCount > 10000,
  'near and distant planting use individual leaves',
);
assert(envGroup.getObjectByName('dojo-pad-rack'));
assert.equal(
  envGroup.getObjectByName('dojo-pad-rack').children.filter((m) => m.name === 'dojo-focus-mitt')
    .length,
  2,
);
assert.equal(
  envGroup.getObjectByName('dojo-makiwara').children.filter((m) => m.name === 'dojo-makiwara-rope')
    .length,
  32,
);
const water = garden.getObjectByName('dojo-garden-pond-water');
assert(water.material.transparent && water.material.bumpMap, 'pond uses a rippled water surface');
const waterY = water.position.y;
const bridge = garden.getObjectByName('dojo-garden-bridge');
assert(
  bridge.children.filter((m) => m.name === 'dojo-garden-bridge-board').length > 20,
  'bridge has separated boards',
);
assert(
  bridge.children.every((m) => m.position.y > waterY),
  'bridge deck and rails clear the water',
);
const steps = garden.children.filter((m) => m.name === 'dojo-garden-stepping-stone');
assert(
  Math.max(...steps.map((m) => m.position.z)) - Math.min(...steps.map((m) => m.position.z)) > 17,
  'path continues beyond the pond into the rear garden',
);
for (const name of ['dojo-garden-maple-leaves', 'dojo-garden-green-leaves', 'dojo-garden-ferns'])
  assert(
    garden.getObjectByName(name).isInstancedMesh,
    'repeated planting uses shared draw batches',
  );
for (const name of ['wood', 'floor', 'stone', 'plaster', 'rope', 'cloth'])
  assert(surfaces[name].map && surfaces[name].bumpMap, `${name} has colour and relief textures`);
const texture = water.material.bumpMap,
  start = texture.offset.x;
update(0.5);
assert(texture.offset.x > start && texture.offset.x < 1, 'subtle water motion stays bounded');
envGroup.updateMatrixWorld(true);
const ray = new THREE.Raycaster(new THREE.Vector3(-4.3, 1, -18.3), new THREE.Vector3(0, -1, 0));
assert.equal(
  ray.intersectObject(garden.getObjectByName('dojo-garden-gravel')).length,
  0,
  'pond is a real opening through the gravel',
);
assert(
  ray.intersectObject(garden.getObjectByName('dojo-garden-pond-bed')).length > 0,
  'recessed pond bed lies beneath the opening',
);
assert(
  garden.getObjectByName('dojo-garden-pond-bed').position.y < waterY - 0.2,
  'pond has visible water depth',
);
for (let i = 0; i < 20; i++) {
  update(2);
  for (const koi of garden.children.filter((child) => child.name === 'dojo-garden-koi')) {
    assert(koi.position.y < waterY, 'fish stay below the surface');
    assert(
      ((koi.position.x + 4.6) / 2.6) ** 2 + ((koi.position.z + 18.3) / 1.8) ** 2 < 0.8,
      'fish stay within the pond',
    );
  }
}
const trainingArea = new THREE.Box3(
  new THREE.Vector3(-5.8, -0.2, -5.8),
  new THREE.Vector3(5.8, 3, 5.8),
);
const matrix = new THREE.Matrix4(),
  worldMatrix = new THREE.Matrix4();
for (const name of ['dojo-garden', 'dojo-equipment']) {
  envGroup.getObjectByName(name).traverse((mesh) => {
    if (!mesh.isMesh) return;
    mesh.geometry.computeBoundingBox();
    const count = mesh.isInstancedMesh ? mesh.count : 1;
    for (let i = 0; i < count; i++) {
      worldMatrix.copy(mesh.matrixWorld);
      if (mesh.isInstancedMesh) {
        mesh.getMatrixAt(i, matrix);
        worldMatrix.multiply(matrix);
      }
      const bounds = mesh.geometry.boundingBox.clone().applyMatrix4(worldMatrix);
      assert(!bounds.intersectsBox(trainingArea), `${mesh.name} stays outside the kata footprint`);
    }
  });
}
let triangles = 0,
  batches = 0;
envGroup.traverse((mesh) => {
  if (!mesh.isMesh) return;
  assert(mesh.position.toArray().every(Number.isFinite));
  const attribute = mesh.geometry.attributes.position;
  for (const value of attribute.array) assert(Number.isFinite(value));
  triangles += ((mesh.geometry.index?.count || attribute.count) / 3) * (mesh.count || 1);
  if (mesh.isInstancedMesh) {
    batches++;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      assert(matrix.elements.every(Number.isFinite));
    }
  }
});
assert(triangles < 400000, 'garden and equipment geometry remain bounded');
assert(batches <= 8, 'foliage stays in a small set of instanced batches');
console.log(
  `Dojo details passed: ${garden.userData.depth} m garden, ${garden.userData.leafCount} leaves, ${batches} planting batches, ${triangles} triangles; detailed equipment, textured surfaces, pond/bridge clearance and clear kata area.`,
);
