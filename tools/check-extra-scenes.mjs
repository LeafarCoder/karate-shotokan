import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  createVolcanicSummit,
  summitHeight,
  VOLCANIC_CRATER,
} from '../public/js/scene/volcanic-summit.js';
import { createWinterSanctuary, winterHeight } from '../public/js/scene/winter-sanctuary.js';
import { KATA_CATALOG } from '../public/js/data/kata-catalog.js';

// Only the procedural smoke sprite needs a canvas; geometry uses real Three.js.
globalThis.document = {
  createElement: () => ({
    getContext: () => ({
      createRadialGradient: () => ({ addColorStop() {} }),
      fillRect() {},
    }),
  }),
};
function fixture() {
  const envGroup = new THREE.Group();
  const std = (options) => new THREE.MeshStandardMaterial(options);
  function addM(geometry, material, x, y, z, options = {}) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(options.rx || 0, options.ry || 0, options.rz || 0);
    if (options.s) mesh.scale.set(...options.s);
    envGroup.add(mesh);
    return mesh;
  }
  const rng = (seed) => () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return { THREE, envGroup, std, addM, rng, noiseTex: () => null };
}
for (const heightAt of [summitHeight, winterHeight]) {
  for (const kata of KATA_CATALOG)
    for (const frame of kata.model.frames) {
      for (const side of ['L', 'R']) {
        const [x, , z] = frame.p[side].p;
        assert.ok(Math.abs(heightAt(x, z)) < 0.03, `${kata.id}: clear, level training ground`);
      }
    }
}
assert.ok(
  summitHeight(6, 0) < -3 && summitHeight(0, 8) < -6,
  'the small kata shoulder gives way to steep mountain slopes',
);
assert.ok(
  Math.hypot(VOLCANIC_CRATER.x, VOLCANIC_CRATER.z) - VOLCANIC_CRATER.radius < 4,
  'the lava pool is immediately beside the summit training area',
);
for (const factory of [createVolcanicSummit, createWinterSanctuary]) {
  const options = fixture();
  const update = factory(options);
  const group = options.envGroup;
  if (factory === createVolcanicSummit) {
    assert.ok(group.getObjectByName('lava-pool'));
    assert.equal(group.children.filter((mesh) => mesh.name === 'lava-stream').length, 4);
    assert.ok(
      group.children
        .filter((mesh) => mesh.name === 'lava-stream')
        .some((stream) => {
          const points = stream.geometry.attributes.position;
          for (let i = 0; i < points.count; i++) {
            const x = points.getX(i),
              y = points.getY(i),
              z = points.getZ(i);
            if (x > -8 && x < -3 && z > 0 && z < 4 && y < -1) return true;
          }
          return false;
        }),
      'a lava stream descends beside the left side of the training area',
    );
    for (const stream of group.children.filter((mesh) => mesh.name === 'lava-stream')) {
      stream.geometry.computeBoundingBox();
      assert.ok(stream.geometry.boundingBox.min.y < -6, 'lava follows the mountain downhill');
      const points = stream.geometry.attributes.position;
      for (let i = 0; i < points.count; i++) {
        const x = points.getX(i),
          z = points.getZ(i);
        assert.ok(
          x < -2.6 || x > 2.3 || z < -2.85 || z > 4.05,
          'lava stays outside the kata shoulder',
        );
      }
    }
    assert.equal(group.children.filter((mesh) => mesh.name === 'lava-bubble').length, 12);
    const particles = group.getObjectByName('lava-splashes');
    const before = Array.from(particles.instanceMatrix.array);
    update(0.7);
    assert.notDeepEqual(Array.from(particles.instanceMatrix.array), before);
    assert.ok(group.getObjectByName('lava-pool').material.uniforms.time.value > 0);
  } else {
    assert.ok(group.getObjectByName('snowy-sanctuary-roof'));
    const mountains = group.children.filter((mesh) => mesh.name === 'winter-mountain');
    assert.equal(mountains.length, 12);
    for (const mountain of mountains) {
      assert.ok(
        mountain.geometry.attributes.color,
        'snow and rock share a single mountain surface',
      );
      assert.equal(
        group.children.filter(
          (other) => other.isMesh && other.position.distanceTo(mountain.position) < 1e-8,
        ).length,
        1,
        'no overlapping mountain caps',
      );
    }
    const shrine = group.getObjectByName('winter-sanctuary');
    assert.ok(shrine);
    assert.ok(
      shrine.children
        .filter((mesh) => mesh.isInstancedMesh)
        .reduce((sum, mesh) => sum + mesh.count, 0) > 140,
      'batched sanctuary joinery and lattice details',
    );
    const roof = group.getObjectByName('sanctuary-roof-structure').geometry.attributes.position;
    const roofSnow = group.getObjectByName('snowy-sanctuary-roof').geometry.attributes.position;
    for (let i = 0; i < roof.count; i++)
      assert.ok(roofSnow.getY(i) - roof.getY(i) > 0.13, 'snow roof has real surface separation');
    assert.equal(group.children.filter((mesh) => mesh.name === 'winter-lantern').length, 3);
    const particles = group.getObjectByName('falling-snow').geometry.attributes.position;
    assert.equal(particles.count, 2400, 'denser snowfall');
    const before = particles.getY(0);
    update(0.5);
    assert.ok(particles.getY(0) < before, 'snow falls');
  }
  for (let frame = 0; frame < 600; frame++) update(1 / 30);
  group.updateMatrixWorld(true);
  group.traverse((object) => {
    assert.ok(object.matrixWorld.elements.every(Number.isFinite), object.name);
    if (object.geometry?.attributes.position)
      assert.ok(Array.from(object.geometry.attributes.position.array).every(Number.isFinite));
    if (object.instanceMatrix)
      assert.ok(Array.from(object.instanceMatrix.array).every(Number.isFinite));
  });
  assert.ok(group.children.length < 280, 'bounded scenery complexity');
}
console.log(
  'Extra scenes passed: level kata terrain, lava pool/streams/bubbles/splashes, snowfall, finite animated geometry.',
);
