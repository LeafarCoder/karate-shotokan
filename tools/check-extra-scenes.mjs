import assert from 'node:assert/strict';
import { createPolarBear } from '../public/js/scene/polar-bear.js';
import { volcanicBuffer } from '../public/js/volcanic-audio.js';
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
    const pool = group.getObjectByName('lava-pool');
    assert.ok(pool);
    assert.equal(group.children.filter((mesh) => mesh.name === 'lava-stream').length, 5);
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
      assert.equal(
        stream.material,
        pool.material,
        'pool and streams share one lava field and clock',
      );
      assert.notEqual(stream.geometry.type, 'TubeGeometry', 'lava lies in open rock channels');
      const source = stream.geometry.attributes.position;
      for (let i = 0; i < 3; i++) {
        assert.ok(
          Math.hypot(source.getX(i) - VOLCANIC_CRATER.x, source.getZ(i) - VOLCANIC_CRATER.z) <
            VOLCANIC_CRATER.radius,
          'each stream overlaps the pool instead of exposing an end cap',
        );
        assert.ok(
          Math.abs(source.getY(i) - VOLCANIC_CRATER.level) < 0.025,
          'each outlet meets the lava level',
        );
      }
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
    const river = group.children.find((mesh) => mesh.userData.nearbyRiver);
    assert.ok(river, 'a broad river passes close to the training area');
    const riverPositions = river.geometry.attributes.position;
    const near = [];
    for (let i = 0; i < riverPositions.count; i++) {
      if (riverPositions.getZ(i) > 4.4 && riverPositions.getZ(i) < 5.8)
        near.push(riverPositions.getX(i));
    }
    assert.ok(
      Math.min(...near) < -3 && Math.max(...near) > 3,
      'nearby lava flows horizontally across the shoulder',
    );
    assert.ok(group.getObjectByName('volcanic-scree').count > 150);
    const columns = group.getObjectByName('basalt-columns');
    assert.ok(columns.count >= 40);
    for (let i = 0; i < columns.count; i++) {
      const matrix = new THREE.Matrix4();
      columns.getMatrixAt(i, matrix);
      const position = new THREE.Vector3(),
        scale = new THREE.Vector3();
      matrix.decompose(position, new THREE.Quaternion(), scale);
      assert.ok(Math.hypot(position.x, position.z) > 6, 'basalt stays away from the training area');
      assert.ok(scale.y <= 1.1, 'low basalt outcrops cannot block the view');
    }
    assert.ok(group.children.some((mesh) => mesh.name === 'volcanic-fissure'));
    assert.equal(group.children.filter((mesh) => mesh.name === 'lava-bubble').length, 12);
    assert.ok(pool.material.fog, 'distant lava recedes into the surrounding ash haze');
    const ridges = group.children.filter((mesh) => mesh.name === 'volcanic-caldera-ridge');
    assert.equal(ridges.length, 3, 'three continuous layers surround the volcanic summit');
    for (const ridge of ridges) {
      assert.ok(ridge.geometry.attributes.position.count > 7000);
      const bounds = new THREE.Box3().setFromObject(ridge);
      assert.ok(
        bounds.min.x < -35 && bounds.max.x > 35 && bounds.min.z < -35 && bounds.max.z > 35,
        'caldera ridges continue around all camera directions',
      );
    }
    assert.ok(
      !group.children.some((mesh) => mesh.geometry?.type === 'ConeGeometry'),
      'isolated triangular peaks no longer surround the summit',
    );
    const particles = group.getObjectByName('lava-splashes');
    const before = Array.from(particles.instanceMatrix.array);
    update(0.7);
    assert.notDeepEqual(Array.from(particles.instanceMatrix.array), before);
    assert.ok(group.getObjectByName('lava-pool').material.uniforms.time.value > 0);
  } else {
    const bear = group.getObjectByName('polar-bear');
    assert.ok(
      bear && Math.hypot(bear.position.x, bear.position.z) > 16,
      'wildlife remains well outside the kata clearing',
    );
    assert.equal(bear.children.filter((mesh) => mesh.name === 'bear-leg').length, 4);
    const bearPosition = bear.position.clone();
    update(0.7);
    assert.ok(bear.position.equals(bearPosition), 'the bear starts with a quiet pause');
    assert.ok(group.getObjectByName('snowy-sanctuary-roof'));
    const mountains = group.children.filter((mesh) => mesh.name === 'winter-mountain');
    assert.equal(mountains.length, 12);
    for (const mountain of mountains) {
      assert.equal(
        mountain.geometry.type,
        'PlaneGeometry',
        'mountains use broad ridge heightfields rather than cones',
      );
      assert.ok(mountain.geometry.attributes.position.count > 1500, 'detailed connected ridges');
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
    const mountainBounds = mountains.map((mountain) => new THREE.Box3().setFromObject(mountain));
    const bearBounds = new THREE.Box3();
    // Exercise the real winter layout, not just an isolated bear on empty ground.
    // Nose, paws and body must stay outside the mountain footprints on every lap.
    for (let frame = 0; frame < 1200; frame++) {
      update(0.5);
      bear.updateWorldMatrix(true, true);
      bearBounds.setFromObject(bear).expandByScalar(0.25);
      for (const ridge of mountainBounds) {
        const overlaps =
          bearBounds.min.x <= ridge.max.x &&
          bearBounds.max.x >= ridge.min.x &&
          bearBounds.min.z <= ridge.max.z &&
          bearBounds.max.z >= ridge.min.z;
        assert.ok(!overlaps, 'the entire walking bear clears every mountain and its foothills');
      }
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
    let falling = 0;
    while (particles.getY(falling) < 2) falling++;
    const before = particles.getY(falling);
    update(0.5);
    assert.ok(particles.getY(falling) < before, 'snow falls');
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

const buffer = volcanicBuffer(
  {
    sampleRate: 22050,
    createBuffer(channels, length) {
      const samples = Array.from({ length: channels }, () => new Float32Array(length));
      return { getChannelData: (channel) => samples[channel] };
    },
  },
  fixture().rng(91),
);
for (const channel of [0, 1]) {
  const samples = buffer.getChannelData(channel);
  assert.ok(samples.every(Number.isFinite));
  const rms = Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
  assert.ok(rms > 0.005 && rms < 0.15, 'audible volcanic texture with controlled headroom');
  assert.ok(
    samples.every((value) => Math.abs(value) < 0.6),
    'no clipped pops',
  );
  assert.ok(Math.abs(samples[0]) < 1e-8);
  assert.ok(Math.abs(samples[samples.length - 1]) < 1e-8);
}
assert.notDeepEqual(
  buffer.getChannelData(0),
  buffer.getChannelData(1),
  'independent stereo bubbles',
);
console.log(
  'Volcanic audio passed: stereo rumble, bubbles, crackles and click-free loop boundaries.',
);

for (const seed of [13, 87, 391]) {
  const options = fixture();
  const update = createPolarBear({ ...options, heightAt: winterHeight, random: options.rng(seed) });
  const bear = options.envGroup.getObjectByName('polar-bear');
  let moving = false,
    walks = 0,
    pauses = 0,
    stillTime = 0,
    gait = false,
    straightSteps = 0,
    cruisingSteps = 0;
  for (let i = 0; i < 2400; i++) {
    const previous = bear.position.clone(),
      yaw = bear.rotation.y;
    update(0.25);
    const distance = bear.position.distanceTo(previous);
    assert.ok(distance < 0.205, 'the bear walks at a natural pace without jumping');
    assert.ok(
      bear.position.x >= -6.2 &&
        bear.position.x <= 3.6 &&
        bear.position.z >= -53.5 &&
        bear.position.z <= -19.49,
      'the whole path stays in the distant snowfield',
    );
    assert.ok(
      Math.hypot(bear.position.x, bear.position.z) >= 19,
      'the bear cannot enter the training clearing',
    );
    assert.ok(
      Math.abs(bear.position.y - winterHeight(bear.position.x, bear.position.z)) < 1e-8,
      'paws follow the ground',
    );
    const turn = Math.abs(bear.rotation.y - yaw);
    assert.ok(turn <= distance * 0.26 + 0.0001, 'turns follow broad arcs with no stationary pivot');
    if (distance > 0.14 && turn < 0.005) straightSteps++;
    if (distance > 0.14) cruisingSteps++;
    const nowMoving = distance > 0.0001;
    if (nowMoving && !moving) {
      walks++;
      if (stillTime > 2) pauses++;
    }
    stillTime = nowMoving ? 0 : stillTime + 0.25;
    moving = nowMoving;
    if (bear.children.some((mesh) => mesh.name === 'bear-leg' && Math.abs(mesh.rotation.z) > 0.05))
      gait = true;
  }
  assert.ok(walks >= 3 && pauses >= 3 && gait, 'walking, pauses and animated steps repeat');
  assert.ok(
    cruisingSteps > 500 && straightSteps / cruisingSteps > 0.5,
    'most walking is a natural forward stride along straight sections',
  );
}
console.log(
  'Polar bear passed: random curved walks, repeated pauses, gentle turns and a protected distance over 30 simulated minutes.',
);
