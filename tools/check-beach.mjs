import assert from 'node:assert/strict';
import * as THREE from 'three';
import { beachHeight, createBeachLandscape } from '../public/js/scene/beach-landscape.js';
import { createCoastalPines } from '../public/js/scene/coastal-pines.js';
import { createOutdoorDetails } from '../public/js/scene/outdoor-details.js';
import { birdFlights } from '../public/js/scene/bird-flights.js';
import { seaGeometry, seaCenterZ, sunsetSea } from '../public/js/scene/atmosphere.js';
import { createCoastalSpray, reefs } from '../public/js/scene/coastal-surf.js';

const rng = (seed) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};
const envGroup = new THREE.Group(),
  std = (options) => new THREE.MeshStandardMaterial(options);
function addM(geometry, material, x, y, z, options = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(options.rx || 0, options.ry || 0, options.rz || 0);
  if (options.s) mesh.scale.set(...options.s);
  envGroup.add(mesh);
  return mesh;
}
const scene = { THREE, envGroup, rng, addM, std, kind: 'praia' };
createBeachLandscape({ ...scene, sandMaterial: std() });
createCoastalPines({ ...scene, heightAt: beachHeight });
const updateBeach = createOutdoorDetails(scene);
const land = envGroup.getObjectByName('beach-dunes').geometry;
assert(land.index.count / 3 < 26000);
const { position, coast } = land.attributes;
const tower = envGroup.getObjectByName('beach-lighthouse');
const fort = envGroup.getObjectByName('beach-fortress');
assert.equal(position.count, coast.count);
assert.equal(coast.itemSize, 2, 'the coast carries only stone coverage and elevation');
for (let i = 0; i < position.count; i++) {
  const x = position.getX(i),
    z = position.getZ(i);
  assert(Math.abs(beachHeight(x, z) - position.getY(i)) < 0.0001);
  if (Math.hypot(x, z) < 6) assert.equal(position.getY(i), 0);
  if (x < 0) assert.equal(coast.getX(i), 0, 'sand continues up the western hill');
  if (Math.hypot(x - tower.position.x, z - tower.position.z) < 2)
    assert.equal(coast.getX(i), 1, 'stone under the lighthouse');
}
assert(beachHeight(fort.position.x + 5, 2) > 1, 'the sand hill retains its elevation');
assert.equal(tower.position.y, beachHeight(tower.position.x, tower.position.z));
assert(
  tower.position.y > 5 && tower.position.y < 6,
  'the lighthouse sits on the broad upper rock shelf',
);

const walls = fort.getObjectByName('fortress-masonry');
const flag = fort.getObjectByName('portuguese-flag');
const bounds = new THREE.Box3().setFromObject(fort);
assert(
  tower.position.x >= 60 && bounds.max.x < -45,
  'fort occupies the cape opposite the lighthouse',
);
assert(bounds.max.z - bounds.min.z > 25, 'ramparts extend along the western shore');
assert(bounds.max.y > 8 && bounds.min.y < 0, 'tower and foundations span the cliff');
const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
for (const z of [-5.5, -12, -20, -25]) {
  const x = fort.position.x;
  ray.ray.origin.set(x, 12, z);
  const top = ray.intersectObject(walls)[0];
  assert(top && top.point.y > beachHeight(x, z), 'fort rises above its headland');
}
const cloth = flag.geometry.attributes.position;
const initialCloth = cloth.array.slice();
const beacon = envGroup.getObjectByName('lighthouse-beacon');
const bearing = beacon.rotation.y;
updateBeach(0.44);
assert.notEqual(beacon.rotation.y, bearing, 'the lighthouse still turns');
let flutter = 0;
for (let i = 0; i < cloth.count; i++) {
  const start = new THREE.Vector3().fromArray(initialCloth, 3 * i);
  const shift = start.distanceTo(new THREE.Vector3().fromBufferAttribute(cloth, i));
  if (flag.geometry.attributes.uv.getX(i) === 0)
    assert.equal(shift, 0, 'the hoist stays pinned to its mast');
  flutter = Math.max(flutter, shift);
}
assert(flutter > 0.1, 'the flag moves in the wind');
const mat = new THREE.Matrix4(),
  point = new THREE.Vector3();
const grass = envGroup.getObjectByName('dune-grass');
for (let i = 0; i < grass.count; i++) {
  grass.getMatrixAt(i, mat);
  assert(point.setFromMatrixPosition(mat).z >= 9, 'grass stays on the inland dunes');
}
const crabs = envGroup.getObjectByName('shore-crabs');
assert(crabs.count > 1);
const walks = Array.from({ length: crabs.count }, () => ({ x: 0, moved: 0, rested: false }));
for (let frame = 0; frame < 1200; frame++) {
  updateBeach(0.05);
  for (let i = 0; i < walks.length; i++) {
    crabs.getMatrixAt(i, mat);
    point.setFromMatrixPosition(mat);
    const walk = walks[i];
    assert(point.z > -5.73 && Math.abs(point.x) >= 16, 'stay between the surf and training area');
    assert.equal(point.y, beachHeight(point.x, point.z));
    if (frame) {
      const step = Math.abs(point.x - walk.x);
      assert(step < 0.06, 'crabs move continuously');
      walk.moved += step;
      if (step === 0) walk.rested = true;
    }
    walk.x = point.x;
  }
}
assert(
  walks.every((w) => w.rested && w.moved > 3),
  'each crab scuttles and stops independently',
);
const strata = envGroup.getObjectByName('lighthouse-strata');
assert(strata.count > 0);
for (let i = 0; i < strata.count; i++) {
  strata.getMatrixAt(i, mat);
  point.setFromMatrixPosition(mat);
  ray.ray.origin.set(point.x, 12, point.z);
  const surface = ray.intersectObject(envGroup.getObjectByName('beach-dunes'))[0].point.y;
  assert(point.x > 46 && point.y < surface, 'each rock ledge is embedded in the rendered cape');
}
const ledges = envGroup.getObjectByName('cape-outcrops');
const rockCenters = [];
for (let i = 0; i < ledges.count; i++) {
  ledges.getMatrixAt(i, mat);
  point.setFromMatrixPosition(mat);
  rockCenters.push(point.clone());
  assert(
    Math.abs(point.x) > 38 && point.y < 0.26,
    'cape rocks stay at the foot of the cliff and clear the lesson',
  );
}
const sea = new THREE.Mesh(seaGeometry(THREE), sunsetSea(THREE, new THREE.Texture()));
const spray = createCoastalSpray(THREE, sea, rng(3871));
assert.equal(
  spray.material.uniforms.clock,
  sea.material.uniforms.clock,
  'spray and sea share a clock',
);
const water = sea.geometry.attributes;
let beachEnd = -Infinity;
for (let i = 0; i < water.position.count; i++)
  beachEnd = Math.max(beachEnd, seaCenterZ - water.position.getY(i));
assert(Math.abs(beachEnd + 6) < 1e-4, 'run-up mesh ends at the edge of the practice area');
// Sea level, less the two swell amplitudes and the drawdown before a breaker.
const lowestTrough = 0.015 - 0.026 - 0.015 - 0.055;
for (const [x, z] of reefs) {
  assert(
    rockCenters.some((p) => Math.hypot(p.x - x, p.z - z) < 0.001),
    'each splash starts at a rock',
  );
  ray.ray.origin.set(x, 12, z);
  const bottom = ray.intersectObject(envGroup.getObjectByName('beach-dunes'))[0];
  assert(bottom && bottom.point.y < lowestTrough, 'the dune stays submerged beneath the breakers');
  let closest = Infinity;
  let nearest;
  for (let i = 0; i < water.position.count; i++) {
    const distance = Math.hypot(
      water.position.getX(i) - x,
      seaCenterZ - water.position.getY(i) - z,
    );
    if (distance < closest) {
      closest = distance;
      nearest = i;
    }
  }
  assert(closest < 0.32, 'water mesh resolves the crest at each rock');
  assert(Math.abs(water.reefDistance.getX(nearest) - closest) < 0.001, 'foam follows the reef');
}
const trunks = envGroup.children.filter((m) => m.name === 'coastal-pine-trunk');
assert(trunks.length >= 5);
// Each segment must join its neighbours. Count edge-connected components
// of the longest indexed tube so a pile of isolated cylinders cannot pass.
for (const tree of trunks) {
  const geo = tree.geometry;
  const edges = geo.index.array;
  const component = Array.from({ length: geo.attributes.position.count }, (_, i) => i);
  function root(i) {
    while (component[i] !== i) i = component[i];
    return i;
  }
  for (let i = 0; i < edges.length; i += 3) {
    const first = root(edges[i]);
    component[root(edges[i + 1])] = first;
    component[root(edges[i + 2])] = first;
  }
  const trunk = root(0);
  let min = Infinity,
    max = -Infinity;
  for (let i = 0; i < component.length; i++)
    if (root(i) === trunk) {
      const y = geo.attributes.position.getY(i);
      min = Math.min(min, y);
      max = Math.max(max, y);
    }
  assert(min < 0 && max > 3, 'single unbroken trunk from under the sand to the leader');
}
for (const kind of ['praia', 'natureza']) {
  const group = new THREE.Group(),
    tick = birdFlights({ THREE, envGroup: group, kind, rng });
  const sizes = new Set(),
    directions = new Set(),
    periods = [];
  let longest = 0,
    glide = 0,
    previous = 0,
    peak = -100,
    different = false;
  const first = group.children[0],
    initial = first.instanceMatrix.array.slice();
  tick(0);
  assert.deepEqual(first.instanceMatrix.array, initial);
  for (let frame = 0; frame < 60 * 90; frame++) {
    tick(1 / 60);
    for (const flock of group.children) {
      if (!flock.visible) continue;
      sizes.add(flock.count);
      const stroke = flock.geometry.attributes.stroke;
      for (let i = 0; i < flock.count; i++) {
        flock.getMatrixAt(i, mat);
        point.setFromMatrixPosition(mat);
        if (Math.abs(point.x) < 45) {
          directions.add(Math.sign(mat.elements[8]));
          assert(
            point.y > (kind === 'praia' ? Math.max(0, beachHeight(point.x, point.z)) : 0) + 0.7,
          );
          assert(point.z < -4, 'the birds stay beyond the training area');
        }
        if (Math.abs(stroke.getX(i) - stroke.getX(0)) > 0.35) different = true;
      }
    }
    const a = first.geometry.attributes.stroke.getX(0);
    if (first.visible && a > 0.31 && previous <= 0.31) {
      if (frame - peak < 26) periods.push(frame - peak);
      peak = frame;
    }
    glide = first.visible && Math.abs(a) < 0.16 ? glide + 1 : 0;
    longest = Math.max(longest, glide);
    previous = a;
  }
  assert(
    sizes.size >= 3 && directions.size === 2 && different,
    'varied groups, headings and individual wingbeats',
  );
  assert(longest > 24 && periods.length > 10, 'alternate wingbeats with gliding');
  periods.sort((a, b) => a - b);
  const hz = 60 / periods[Math.floor(periods.length / 2)];
  assert(kind === 'praia' ? hz > 3 && hz < 4.2 : hz > 4.4 && hz < 6.7);
}
console.log(
  'Beach checks passed for the cliff, crab walks, connected pines, shore placement and 90 seconds of flight in each outdoor scene.',
);
