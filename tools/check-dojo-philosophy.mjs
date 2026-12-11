import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createDojoScrolls } from '../public/js/scene/dojo-scrolls.js';
import { initTopicPicker } from '../public/js/scene/topic-picker.js';
import { DOJO_KUN } from '../public/js/data/dojo-philosophy.js';

const scene = new THREE.Scene();
createDojoScrolls({
  THREE,
  std: (options) => new THREE.MeshStandardMaterial(options),
  addM(geometry, material, x, y, z) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    return mesh;
  },
  ctex(width, height, draw) {
    let size;
    const ctx = {
      fillRect() {},
      set font(font) {
        size = Number(font.match(/([\d.]+)px/)[1]);
      },
      fillText(glyph, x, y) {
        assert(x - size / 2 > 0 && x + size / 2 < width, 'glyph fits paper width');
        assert(y - size / 2 > 18 && y + size / 2 < height - 18, 'full phrase clears both rails');
      },
    };
    draw(ctx, width, height);
    return new THREE.Texture({ width, height });
  },
});
for (const [index, principle] of DOJO_KUN.entries()) {
  const mesh = scene.getObjectByName(`dojo-scroll-${principle.id}`);
  assert.equal(mesh.userData.japanese, principle.japanese);
  assert.equal(mesh.userData.dojoTopic, principle.id);
  const { width, height } = mesh.geometry.parameters;
  assert(
    Math.abs(width / height - mesh.material.map.image.width / mesh.material.map.image.height) <
      0.001,
    'texture preserves letter proportions',
  );
  if (index)
    assert(
      mesh.position.x < scene.getObjectByName(`dojo-scroll-${DOJO_KUN[index - 1].id}`).position.x,
      'maxims read right to left',
    );
}
assert.equal(scene.children.length, 6);

// Exercise real ray intersections and gesture lifecycles without a browser.
scene.clear();
const picture = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial());
picture.userData.dojoTopic = 'funakoshi';
scene.add(picture);
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
camera.position.z = 5;
camera.updateMatrixWorld();
scene.updateMatrixWorld(true);
const listeners = new Map(),
  selected = [];
let enabled = true;
const canvas = {
  style: {},
  getBoundingClientRect: () => ({ left: 10, top: 20, width: 400, height: 400 }),
  addEventListener(type, handler) {
    listeners.set(type, handler);
  },
};
initTopicPicker({
  THREE,
  canvas,
  scene,
  camera,
  enabled: () => enabled,
  onSelect: (id) => selected.push(id),
});
function fire(type, extras = {}) {
  listeners.get(type)({ pointerId: 1, clientX: 210, clientY: 220, button: 0, ...extras });
}
const tap = () => {
  fire('pointerdown');
  fire('pointerup');
};
tap();
assert.deepEqual(selected, ['funakoshi']);
selected.length = 0;
fire('pointerdown');
fire('pointermove', { clientX: 240 });
fire('pointermove');
fire('pointerup');
fire('pointerdown');
fire('pointerdown', { pointerId: 2 });
fire('pointerup', { pointerId: 2 });
fire('pointerup');
fire('pointerdown', { metaKey: true });
fire('pointerup');
fire('pointerdown');
fire('pointercancel');
fire('pointerup');
fire('pointerdown');
fire('lostpointercapture');
fire('pointerup');
assert.deepEqual(selected, [], 'drag, pinch, modified pan and cancelled contacts never inspect');
enabled = false;
tap();
enabled = true;
picture.visible = false;
tap();
picture.visible = true;
const wall = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial());
wall.position.z = 1;
scene.add(wall);
scene.updateMatrixWorld(true);
tap();
assert.deepEqual(selected, [], 'disabled, hidden and occluded topics cannot be selected');
wall.visible = false;
tap();
assert.deepEqual(
  selected,
  ['funakoshi'],
  'invisible cutaway geometry does not intercept selection',
);
console.log(
  'Dojo philosophy passed: complete fitted maxims, traditional reading order, real ray picking, occlusion and gesture isolation.',
);
