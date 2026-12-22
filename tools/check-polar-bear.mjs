import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPolarBear } from '../public/js/scene/polar-bear.js';
import { winterHeight } from '../public/js/scene/winter-mountains.js';

function fixture() {
  const envGroup = new THREE.Group();
  let seed = 189;
  const update = createPolarBear({
    THREE,
    envGroup,
    std: (options) => new THREE.MeshStandardMaterial(options),
    heightAt: winterHeight,
    random: () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  });
  const bear = envGroup.getObjectByName('polar-bear');
  const legs = bear.children.filter((mesh) => mesh.isSkinnedMesh && mesh.name !== 'bear-body');
  assert.equal(legs.length, 4);
  return { bear, legs, update };
}

const { bear, legs, update } = fixture();
// Compare the high points of the coat in the bear's bind pose. The
// shoulder should merge into the back without a second peak or saddle.
const coat = bear.getObjectByName('bear-body').geometry.attributes.position;
function backHeight(x) {
  let top = -Infinity;
  for (let i = 0; i < coat.count; i++) {
    if (Math.abs(coat.getX(i) - x) < 0.04) top = Math.max(top, coat.getY(i));
  }
  assert.ok(Number.isFinite(top));
  return top;
}
const shoulder = backHeight(-0.65),
  hip = backHeight(0.45);
assert.ok(hip - shoulder > 0.045 && hip - shoulder < 0.135, 'broad high point over the hips');
for (let x = -0.55; x < 0.45; x += 0.1) {
  const chord = shoulder + ((hip - shoulder) * (x + 0.65)) / 1.1;
  assert.ok(Math.abs(backHeight(x) - chord) < 0.03, 'continuous slope across the spine');
}

const paws = legs.map((leg) => leg.skeleton.bones[3]);
const previous = paws.map(() => null);
let steps = 0,
  contacts = 0,
  turns = 0;
const point = new THREE.Vector3();
// Cross lap boundaries and several stops. Test actual sole vertices, so
// a planted joint alone cannot hide a sliding or twisting skin.
const pads = legs.map((mesh) => {
  const { position, skinWeight } = mesh.geometry.attributes;
  const indices = [];
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) < 0.008) {
      assert.equal(skinWeight.getW(i), 1);
      indices.push(i);
    }
  }
  assert.ok(indices.length > 12);
  return indices;
});
for (let frame = 0; frame < 180 * 60; frame++) {
  const yaw = bear.rotation.y;
  update(1 / 60);
  bear.updateMatrixWorld(true);
  let planted = 0;
  for (const [i, paw] of paws.entries()) {
    const current = paw.getWorldPosition(new THREE.Vector3());
    const height = current.y - winterHeight(current.x, current.z);
    const down = Math.abs(height - 0.082) < 1e-8;
    if (down) planted++;
    const last = previous[i];
    if (last) {
      assert.ok(last.current.distanceTo(current) < 0.063, 'no jumping at contact or reset');
      if (last.down && down) {
        assert.ok(last.current.distanceTo(current) < 1e-7, 'no slip during stance');
        assert.ok(
          paw.getWorldQuaternion(new THREE.Quaternion()).angleTo(last.rotation) < 1e-6,
          'no twisting during stance',
        );
        contacts++;
        if (Math.abs(yaw - bear.rotation.y) > 0.001) turns++;
      }
      if (!last.down && down) steps++;
    }
    previous[i] = { down, current, rotation: paw.getWorldQuaternion(new THREE.Quaternion()) };
    if (frame % 4 === 0) {
      let lowest = Infinity;
      const mesh = legs[i];
      for (const index of pads[i]) {
        mesh.boneTransform(index, point);
        mesh.localToWorld(point);
        lowest = Math.min(lowest, point.y - winterHeight(point.x, point.z));
      }
      assert.ok(lowest > -0.022, 'toes clear the snow during swing');
      if (down) assert.ok(lowest < 0.001, 'the sole reaches the snow');
    }
  }
  assert.ok(planted >= 2, 'the gait always has support');
}
assert.ok(steps > 200 && turns > 1000);
const second = fixture();
for (let i = 0; i < 720; i++) second.update(0.25);
for (const [i, leg] of second.legs.entries()) {
  assert.ok(
    leg.skeleton.bones[3].getWorldPosition(point).distanceTo(previous[i].current) < 1e-7,
    'independent of frame rate',
  );
}
console.log(
  'Polar bear passed',
  steps,
  'landings and',
  contacts,
  'planted paw frames, including',
  turns,
  'on curves.',
);
