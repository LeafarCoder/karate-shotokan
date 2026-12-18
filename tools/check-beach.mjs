import assert from 'node:assert/strict';
import * as THREE from 'three';
import { beachHeight, createBeachLandscape } from '../public/js/scene/beach-landscape.js';
import { createCoastalPines } from '../public/js/scene/coastal-pines.js';
import { createOutdoorDetails } from '../public/js/scene/outdoor-details.js';
import { birdFlights } from '../public/js/scene/bird-flights.js';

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
createOutdoorDetails(scene);
const land = envGroup.getObjectByName('beach-dunes').geometry;
assert(land.index.count / 3 < 26000);
const { position, coast } = land.attributes;
assert.equal(position.count, coast.count);
for (let i = 0; i < position.count; i++) {
  const x = position.getX(i),
    z = position.getZ(i);
  assert(Math.abs(beachHeight(x, z) - position.getY(i)) < 0.0001);
  if (Math.hypot(x, z) < 6) assert.equal(position.getY(i), 0);
}
const tower = envGroup.getObjectByName('beach-lighthouse');
assert.equal(tower.position.y, beachHeight(tower.position.x, tower.position.z));
assert(tower.position.y > 3);
const mat = new THREE.Matrix4(),
  point = new THREE.Vector3();
const ledges = envGroup.getObjectByName('cape-outcrops');
for (let i = 0; i < ledges.count; i++) {
  ledges.getMatrixAt(i, mat);
  point.setFromMatrixPosition(mat);
  assert(
    Math.abs(point.x) > 22 && point.y < 0.26,
    'cape rocks stay at the foot of the cliff and clear the lesson',
  );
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
  'Beach checks passed for connected pines, shore placement and 90 seconds of flight in each outdoor scene.',
);
