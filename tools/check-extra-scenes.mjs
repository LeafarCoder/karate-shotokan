import assert from 'node:assert/strict';
import { createReactor } from '../public/js/scene/reactor.js';
import { gateCharge, gateCount, gateCycle, gateTurn } from '../public/js/scene/reactor-fields.js';
import { addWoodland } from '../public/js/scene/woodland.js';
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
    const speed = pool.material.uniforms.speed.value;
    assert(
      speed.x > 0 && speed.x < 0.18 && speed.y > 0 && speed.y < speed.x,
      'slow main flow and slower secondary streams',
    );
    // Check the rendered triangles too. A level analytic surface alone can
    // miss a sloped triangle spanning the rim near the longest stance.
    const platform = group.getObjectByName('volcanic-mountain');
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
    const footprints = new Set();
    for (const kata of KATA_CATALOG)
      for (const { p } of kata.model.frames) {
        for (const foot of [p.L, p.R]) {
          const [x, , z] = foot.p,
            key = x.toFixed(3) + ',' + z.toFixed(3);
          if (footprints.has(key)) continue;
          footprints.add(key);
          for (const [dx, dz] of [
            [0, 0],
            [0.22, 0],
            [-0.22, 0],
            [0, 0.22],
            [0, -0.22],
          ]) {
            ray.ray.origin.set(x + dx, 1, z + dz);
            const hit = ray.intersectObject(platform)[0];
            assert(
              hit && Math.abs(hit.point.y + 0.025) < 0.006,
              'level foothold for ' + kata.id + ' at ' + key,
            );
          }
        }
      }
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
    const ridges = group.children.filter((mesh) => mesh.name === 'volcanic-caldera-ridge');
    // At a steep orbit the upper part of the view looks into the valley
    // between the cone and the nearest wall. No ray should reach the sky.
    const valleyRay = new THREE.Raycaster(new THREE.Vector3(0, 15, 0));
    for (let degrees = 0; degrees < 360; degrees += 5) {
      const a = THREE.MathUtils.degToRad(degrees);
      valleyRay.ray.direction.set(Math.cos(a), -1.65, Math.sin(a)).normalize();
      assert(
        valleyRay.intersectObject(platform).length || valleyRay.intersectObject(ridges[0]).length,
        'closed valley at ' + degrees + ' degrees',
      );
    }
    const outletWidths = [];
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
      for (let i = source.count - 3; i < source.count; i++) {
        ray.ray.origin.set(source.getX(i), 1, source.getZ(i));
        const wall = ray.intersectObject(ridges[0])[0];
        assert(wall && wall.point.y > source.getY(i), 'the entire stream end lies under rock');
      }
      if (!stream.userData.nearbyRiver) {
        const widths = [];
        for (let i = 1; i < source.count; i += 3) {
          const width = Math.hypot(
            source.getX(i + 1) - source.getX(i - 1),
            source.getZ(i + 1) - source.getZ(i - 1),
          );
          const x = source.getX(i),
            y = source.getY(i),
            z = source.getZ(i);
          widths.push(width);
          assert(width > 0.94, 'side channels maintain a broad molten core');
          if (i > 1) assert(y <= source.getY(i - 3), 'flow always descends');
          if (i % 36 === 1 && y < VOLCANIC_CRATER.level) {
            ray.ray.origin.set(x, 1, z);
            const ground = ray.intersectObject(platform)[0];
            const gap = y - ground.point.y;
            assert(
              gap > 0 && gap < 0.26,
              'continuous molten centre on the rendered bed, gap ' + gap,
            );
          }
        }
        assert(Math.max(...widths) - Math.min(...widths) > 0.42, 'variable bank widths');
        outletWidths.push(widths.reduce((a, b) => a + b) / widths.length);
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
    assert(
      Math.max(...outletWidths) - Math.min(...outletWidths) > 0.5,
      'distinct side river sizes',
    );
    const river = group.children.find((mesh) => mesh.userData.nearbyRiver);
    assert.ok(river, 'a broad river passes close to the training area');
    const riverPositions = river.geometry.attributes.position;
    const c = VOLCANIC_CRATER;
    const dx = riverPositions.getX(1) - c.x,
      dz = riverPositions.getZ(1) - c.z;
    for (let i = 1; i < riverPositions.count; i += 3) {
      const x = riverPositions.getX(i),
        y = riverPositions.getY(i),
        z = riverPositions.getZ(i);
      const radius = Math.hypot(x - c.x, z - c.z);
      assert(
        Math.abs((x - c.x) * dz - (z - c.z) * dx) < 0.001,
        'straight fall line from the crater',
      );
      const width = Math.hypot(
        riverPositions.getX(i + 1) - riverPositions.getX(i - 1),
        riverPositions.getZ(i + 1) - riverPositions.getZ(i - 1),
      );
      assert(width > 2 && width < 2.8, 'broad channel with uneven margins');
      if (radius > c.radius + 0.2) {
        assert(
          Math.abs(c.level - y - (radius - c.radius) * Math.tan(Math.PI / 6)) < 0.09,
          '30 degree slope at the lip and downstream',
        );
        assert(
          summitHeight(x, z) < y && summitHeight(x, z) > y - 0.21,
          'lava follows a cut in the rock',
        );
      }
    }
    const tower = group.getObjectByName('caldera-observatory');
    const head = tower.getObjectByName('solar-searchlight');
    const range = Math.hypot(tower.position.x, tower.position.z);
    const outer = ridges.at(-1);
    const down = new THREE.Raycaster(tower.position, new THREE.Vector3(0, -1, 0));
    const base = down.intersectObject(outer)[0];
    assert(range > 125 && range < 145 && base, 'the tower stands on the outermost caldera wall');
    assert(base.distance > 16 && base.distance < 24, 'a distant slender spire above the skyline');
    // Check the whole footprint. A narrow central contact can leave the
    // bottom of a projecting foundation exposed above the valley.
    const masonry = tower.getObjectByName('dark-tower');
    masonry.updateWorldMatrix(true, false);
    const stone = masonry.geometry.attributes.position;
    const foot = new THREE.Vector3();
    const roots = new Set();
    for (let i = 0; i < stone.count; i++) {
      if (stone.getY(i) > -19) continue;
      foot.fromBufferAttribute(stone, i).applyMatrix4(masonry.matrixWorld);
      const key = [foot.x, foot.y, foot.z].map((v) => v.toFixed(2)).join('/');
      if (roots.has(key)) continue;
      roots.add(key);
      ray.ray.origin.set(foot.x, tower.position.y, foot.z);
      const rock = ray.intersectObject(outer)[0];
      assert(rock && rock.point.y > foot.y, 'outer ridge buries the lower buttresses');
    }
    assert(roots.size > 12, 'tower has a buried foundation');
    const sightline = new THREE.Vector3(0, 1.45, 0);
    const middle = tower.position.clone().lerp(base.point, 0.65);
    const sightRay = new THREE.Raycaster(
      sightline,
      middle.clone().sub(sightline).normalize(),
      0,
      sightline.distanceTo(middle),
    );
    assert(
      !sightRay.intersectObjects(ridges).length,
      'the middle of the shaft is visible through the pass',
    );
    const summitPitch = Math.atan2(tower.position.y - sightline.y, range);
    const lens = tower.getObjectByName('furnace-lens');
    const beam = head.getObjectByName('ash-search-beam');
    assert.equal(lens.material.uniforms, beam.material.uniforms, 'beam flicker follows the lens');
    let sweep = 0,
      jump = 0,
      hold = 0,
      facing = 0;
    for (let i = 0; i < 30 * 45; i++) {
      const before = head.rotation.y;
      update(1 / 30);
      const speed = Math.abs(head.rotation.y - before) * 30;
      if (speed > 3) jump++;
      if (speed > 0.08 && speed < 0.6) sweep++;
      if (speed < 0.001) hold++;
      if (Math.abs(head.rotation.y) < 0.01 && Math.abs(head.rotation.x - summitPitch) < 0.01)
        facing++;
    }
    assert(
      jump > 15 && sweep > 150 && hold > 120,
      'search alternates swift turns, sweeps and holds',
    );
    assert(facing > 30 && facing < 300, 'the lens sometimes holds its gaze on the summit');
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
    const body = bear.getObjectByName('bear-body');
    assert(body.isSkinnedMesh && body.skeleton.bones.length === 2);
    assert(body.geometry.attributes.position.count > 1000);
    const head = bear.getObjectByName('bear-head');
    const facing = () =>
      new THREE.Vector3(-1, 0, 0).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()));
    const audience = new THREE.Vector3(-bear.position.x, 0, -bear.position.z).normalize();
    const initial = facing().dot(audience);
    assert(initial > 0.73, 'the resting bear already faces the clearing');
    const bearPosition = bear.position.clone();
    update(0.7);
    assert.ok(bear.position.equals(bearPosition), 'the bear starts with a quiet pause');
    update(0.98);
    assert(
      facing().dot(audience) > 0.97 && facing().dot(audience) > initial,
      'head turns toward the viewer during the opening pause',
    );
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
    addWoodland(THREE, group, options.rng(391), true);
    group.updateMatrixWorld(true);
    const trees = ['sanctuary-cedars', 'snow-cedar-grove'].map((name) =>
      group.getObjectByName(name),
    );
    const matrix = new THREE.Matrix4(),
      root = new THREE.Vector3();
    const local = new THREE.Vector3();
    for (const grove of trees)
      for (let i = 0; i < grove.count; i++) {
        grove.getMatrixAt(i, matrix);
        root.setFromMatrixPosition(matrix);
        assert(
          Math.abs(root.y - winterHeight(root.x, root.z)) < 1e-5,
          'cedar starts on the snowfield',
        );
        for (const ridge of mountains) {
          ridge.worldToLocal(local.copy(root));
          const { width, height } = ridge.geometry.parameters;
          const margin = Math.hypot(
            Math.max(0, Math.abs(local.x) - width / 2),
            Math.max(0, Math.abs(local.z) - height / 2),
          );
          assert(
            margin > 4.5 * matrix.elements[5],
            'the full cedar crown clears the mountain footprint',
          );
        }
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
    const gate = group.getObjectByName('winter-torii');
    assert(gate.children[0].material.map.isDataTexture);
    const fire = group.getObjectByName('winter-hearth');
    assert(fire.position.distanceTo(shrine.position) < 5 && fire.position.x < -9.5);
    const clock = fire.getObjectByName('hearth-fire').material.uniforms.clock;
    const beforeFire = clock.value;
    update(0.25);
    assert.equal(clock.value, beforeFire + 0.25);
    const lanterns = group.children.filter((mesh) => mesh.userData.stoneLantern);
    assert.equal(lanterns.length, 3);
    assert(
      lanterns.every(
        (mesh) => mesh.geometry === lanterns[0].geometry && mesh.children.length === 2,
      ),
    );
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
    if (nowMoving && !moving && !walks)
      assert(bear.position.z > previous.z, 'the first steps approach the clearing');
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

// Check the rotated deck in world coordinates, including each foot's reach
// beyond its ankle, and the same timing signal used by the ambient sound.
{
  const { envGroup, rng } = fixture();
  const signal = {};
  const reactor = createReactor({
    THREE,
    envGroup,
    random: rng(727),
    rim: new THREE.DirectionalLight(),
    signal,
  });
  envGroup.updateMatrixWorld(true);
  const bridge = envGroup.getObjectByName('reactor-deck');
  const local = new THREE.Vector3();
  for (const kata of KATA_CATALOG) {
    for (const { p } of kata.model.frames) {
      for (const foot of [p.L, p.R]) {
        bridge.worldToLocal(local.fromArray(foot.p));
        assert(
          Math.abs(local.x) + 0.24 < 3.42 && Math.abs(local.z) + 0.24 < 20,
          kata.id + ' fits inside deck lights',
        );
      }
    }
  }
  const patrol = envGroup.getObjectByName('reactor-patrol');
  assert(patrol.count <= patrol.instanceMatrix.count);
  const start = patrol.instanceMatrix.array.slice();
  const gates = envGroup
    .getObjectByName('reactor-hall')
    .children.filter((mesh) => mesh.name === 'energy-curtain');
  assert.equal(gates.length, 6);
  assert.equal(signal.power, 1);
  const hinges = envGroup.getObjectByName('gate-hinges');
  const lenses = envGroup.getObjectByName('gate-lenses');
  assert.equal(hinges.count, 2 * gateCount);
  assert.equal(lenses.count, hinges.count);
  function checkGate(index, turn, charge) {
    const curtain = gates[index];
    assert.equal(curtain.visible, charge > 0);
    assert.equal(curtain.material.uniforms.charge.value, charge);
    const points = curtain.geometry.attributes.position;
    const angle = ((15 + turn * 75) * Math.PI) / 180;
    const axle = new THREE.Matrix4(),
      lens = new THREE.Matrix4();
    for (let i = 0; i < 2; i++) {
      hinges.getMatrixAt(2 * index + i, axle);
      lenses.getMatrixAt(2 * index + i, lens);
      assert(axle.equals(lens), 'lamps turn with their mount');
      const direction = new THREE.Vector3(0, 0, 1).transformDirection(lens);
      assert(Math.abs(direction.x - (1 - 2 * i) * Math.sin(angle)) < 1e-6);
      assert(Math.abs(direction.z - Math.cos(angle)) < 1e-6);
      const face = new THREE.Vector3(0, 0, 0.255).applyMatrix4(lens);
      const edge = i ? 5 : 0,
        tip = i ? 4 : 1;
      assert(Math.abs(points.getX(edge) * curtain.scale.x - face.x) < 1e-5);
      assert(Math.abs(curtain.position.z - face.z) < 1e-5);
      face.addScaledVector(direction, charge * curtain.scale.x);
      assert(Math.abs(points.getX(tip) * curtain.scale.x - face.x) < 1e-5);
      assert(Math.abs(points.getZ(tip) + curtain.position.z - face.z) < 1e-5);
    }
    if (charge === 1) assert(points.getX(1) === points.getX(4), 'beams meet at closure');
    else assert(points.getX(1) < points.getX(4), 'opening between beams');
  }
  gates.forEach((_, i) => checkGate(i, 1, 1));
  for (let i = 1; i < gates.length; i++)
    assert(Math.abs(gates[i - 1].position.z - gates[i].position.z - 4) < 1e-6);
  // Every emitter has time to finish before the next one starts.
  const sweeps = [];
  let last = -1;
  for (let frame = 0; frame < gateCycle * 60; frame++) {
    let active = -1;
    for (let i = 0; i < gateCount; i++) {
      const turn = gateTurn(frame / 60, i);
      const charge = gateCharge(frame / 60, i);
      assert.equal(charge > 0, turn > 0.5, 'beam only in the inward half of the turn');
      if (turn > 0 && turn < 1) {
        assert.equal(active, -1, 'only one pair of hinges moves at a time');
        active = i;
      }
    }
    if (active >= 0 && active !== last) sweeps.push(active);
    last = active;
  }
  assert.deepEqual(sweeps, [0, 1, 2, 3, 4, 5, 5, 4, 3, 2, 1, 0]);
  const advanceTo = (time) => reactor.update(time - signal.time);
  // Sample the front hinges at quarter intervals in both directions. The
  // second half of opening must still animate after the curtain vanishes.
  const poses = [
    [1, 1],
    [0.84375, 0.5],
    [0.5, 0],
    [0.15625, 0],
    [0, 0],
  ];
  for (let i = 0; i < poses.length; i++) {
    advanceTo(2.625 + (i * 1.25) / 4);
    checkGate(0, ...poses[i]);
  }
  advanceTo(7.25);
  assert.deepEqual(
    gates.map((g) => g.visible),
    [false, false, false, true, true, true],
  );
  assert.notDeepEqual(patrol.instanceMatrix.array, start);
  assert(patrol.instanceMatrix.array.every(Number.isFinite));
  advanceTo(12);
  assert.equal(signal.power, 0);
  gates.forEach((_, i) => checkGate(i, 0, 0));
  // The gatehouse only spans the deck. Check the unobstructed view down
  // the open passage and the much longer sightlines on either side of it.
  const hall = envGroup.getObjectByName('reactor-hall');
  const structure = hall.children.filter(
    (mesh) => mesh.isMesh && !mesh.isInstancedMesh && !mesh.material.transparent,
  );
  for (const x of [-5, 0, 5]) {
    const ray = new THREE.Raycaster(
      hall.localToWorld(new THREE.Vector3(x, 1.3, 0)),
      new THREE.Vector3(0, 0, -1).transformDirection(hall.matrixWorld),
    );
    const [hit] = ray.intersectObjects(structure);
    if (x === 0) assert(hit.distance > -gates.at(-1).position.z, 'all six doors are clear');
    else {
      assert.equal(hit.object.name, 'reactor-shaft');
      assert(hit.distance > 40, 'the outer galleries are beyond the gatehouse');
    }
  }
  advanceTo(16);
  assert.equal(signal.power, 0);
  advanceTo(20.5);
  assert.deepEqual(
    gates.map((g) => g.visible),
    [false, false, false, false, true, true],
  );
  for (let i = 0; i < poses.length; i++) {
    advanceTo(25.125 + (i * 1.25) / 4);
    checkGate(0, ...poses[poses.length - 1 - i]);
  }
  advanceTo(gateCycle);
  assert.equal(signal.power, 1);
  assert.equal(signal.time, gateCycle);
  // Sample an entire stride of each leader. Their planted soles must
  // stay put in walkway space even while the body advances.
  const matrix = new THREE.Matrix4(),
    vertex = new THREE.Vector3();
  const arms = envGroup.getObjectByName('guard-forearm');
  const heads = envGroup.getObjectByName('droid-head');
  const crown = envGroup.getObjectByName('droid-crown');
  const insignia = envGroup.getObjectByName('droid-insignia');
  assert.equal(crown.count, 1);
  assert.equal(insignia.count, 1);
  assert.equal(envGroup.getObjectByName('droid-brace').count, patrol.count);
  const props = envGroup.getObjectByName('guard-blaster');
  const shins = envGroup.getObjectByName('guard-shin');
  const grip = new THREE.Vector3();
  assert.equal(props.count, envGroup.getObjectByName('guard-body').count);
  assert.equal(arms.count, props.count * 2);
  for (const name of ['guard-boot', 'droid-boot']) {
    const boots = envGroup.getObjectByName(name);
    const positions = boots.geometry.attributes.position;
    const plantedX = [];
    let peak = 0,
      contacts = 0,
      doubleSupport = 0,
      heelStrike = false,
      pushOff = false;
    for (let frame = 0; frame < 90; frame++) {
      reactor.update(1 / 60);
      assert.deepEqual(crown.instanceMatrix.array, heads.instanceMatrix.array.subarray(0, 16));
      assert.deepEqual(insignia.instanceMatrix.array, patrol.instanceMatrix.array.subarray(0, 16));
      if (name === 'guard-boot') {
        for (let i = 0; i < boots.count; i++) {
          shins.getMatrixAt(i, matrix);
          vertex.set(0, -0.465, 0).applyMatrix4(matrix);
          boots.getMatrixAt(i, matrix);
          assert(
            vertex.distanceTo(grip.setFromMatrixPosition(matrix)) < 1e-5,
            'shin reaches ankle',
          );
        }
        for (let id = 0; id < props.count; id++) {
          arms.getMatrixAt(id * 2 + 1, matrix);
          vertex.set(0, -0.354, 0).applyMatrix4(matrix);
          props.getMatrixAt(id, matrix);
          grip.setFromMatrixPosition(matrix);
          assert(vertex.distanceTo(grip) < 1e-5, 'blaster stays in the right palm');
          assert(matrix.elements[1] < 0, 'patrol carries the barrel pointed down');
        }
      }
      let grounded = 0;
      for (let leg = 0; leg < 2; leg++) {
        boots.getMatrixAt(leg, matrix);
        let sole = Infinity,
          anchor;
        for (let i = 0; i < positions.count; i++) {
          vertex.fromBufferAttribute(positions, i).applyMatrix4(matrix);
          if (vertex.y - 5.15 < sole) {
            sole = vertex.y - 5.15;
            // Recover the planted boot's flat position from its contact point,
            // even as the heel or toe pivots and the ankle moves.
            anchor = vertex.x - positions.getX(i);
          }
        }
        assert(sole >= -1e-5, name + ' above gantry');
        peak = Math.max(peak, sole);
        if (sole < 1e-5) {
          grounded++;
          const tilt = matrix.elements[1];
          if (leg === 0 && Math.abs(tilt) < 1e-7) contacts++;
          if (tilt > 0.1) heelStrike = true;
          if (tilt < -0.25) pushOff = true;
          if (plantedX[leg] !== undefined)
            assert(Math.abs(plantedX[leg] - anchor) < 1e-5, name + ' does not slide');
          plantedX[leg] = anchor;
        } else plantedX[leg] = undefined;
      }
      assert(grounded >= 1, name + ' always has a support foot');
      if (grounded === 2) doubleSupport++;
    }
    if (name === 'guard-boot')
      assert(heelStrike && pushOff && doubleSupport > 10, 'guards transfer weight heel to toe');
    assert(contacts > 20 && peak > 0.07, name + ' has a distinct swing phase');
  }
  console.log('Reactor bridge fits all five kata. Patrol and six-field cycle passed.');
}
