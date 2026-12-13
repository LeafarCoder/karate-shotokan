import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFerroviariosHall } from '../public/js/scene/ferroviarios-hall.js';
import { KATA_CATALOG } from '../public/js/data/kata-catalog.js';

const envGroup = new THREE.Group();
const controller = createFerroviariosHall({
  THREE,
  envGroup,
  std: (o) => new THREE.MeshStandardMaterial(o),
  ctex: () => null,
  noiseTex: () => null,
});
envGroup.updateMatrixWorld(true);
function bounds(name) {
  const box = new THREE.Box3();
  const matrix = new THREE.Matrix4();
  envGroup.getObjectByName(name).traverse((object) => {
    if (!object.isMesh) return;
    object.geometry.computeBoundingBox();
    const count = object.isInstancedMesh ? object.count : 1;
    for (let i = 0; i < count; i++) {
      if (object.isInstancedMesh) object.getMatrixAt(i, matrix);
      else matrix.identity();
      box.union(
        object.geometry.boundingBox.clone().applyMatrix4(matrix).applyMatrix4(object.matrixWorld),
      );
    }
  });
  return box;
}

const trainingFloor = bounds('ferroviarios-training-floor');
assert(Math.abs(trainingFloor.max.y) < 0.003, 'training floor meets the character ground plane');
const platform = bounds('ferroviarios-stage-platform');
assert.equal(platform.max.y, 1, 'stage is one metre above the training floor');
assert(platform.max.z < -12, 'raised stage remains at the end of the hall');
const crest = envGroup.getObjectByName('ferroviarios-club-crest');
const crestBounds = bounds('ferroviarios-club-crest');
const lintelBounds = bounds('ferroviarios-stage-red-lintel');
assert(
  crestBounds.min.y > lintelBounds.max.y + 0.3,
  'whole crest clears the red proscenium lintel',
);
assert(
  crestBounds.min.z > lintelBounds.max.z,
  'crest is on the front facade instead of set behind the lintel',
);
const stageFrame = [];
envGroup.traverse((object) => {
  if (['ferroviarios-stage-red-lintel', 'ferroviarios-stage-red-jamb'].includes(object.name))
    stageFrame.push(object);
});
for (const cameraY of [0.12, 1.3, 2.8])
  for (const cameraZ of [-12, -6, 0, 7.5]) {
    const origin = new THREE.Vector3(0, cameraY, cameraZ);
    for (const y of [crestBounds.min.y, 6.2, 6.69, crestBounds.max.y]) {
      const target = new THREE.Vector3(0, y, crest.position.z);
      const direction = target.clone().sub(origin);
      const ray = new THREE.Raycaster(
        origin,
        direction.clone().normalize(),
        0,
        direction.length() - 0.001,
      );
      assert.equal(
        ray.intersectObjects(stageFrame).length,
        0,
        'red stage frame cannot hide the crest from low frontal views',
      );
    }
  }
for (const name of [
  'ferroviarios-painted-gable-baseline',
  'ferroviarios-painted-gable-left-slope',
  'ferroviarios-painted-gable-right-slope',
  'ferroviarios-painted-crest-outline',
]) {
  const line = bounds(name);
  assert(
    line.min.y > lintelBounds.max.y,
    'thin painted red lines sit on the gable above the proscenium',
  );
  assert(line.max.z - line.min.z < 1e-6, 'red decoration is flat wall paint');
}

const ladders = bounds('ferroviarios-ladder-posts');
assert(ladders.max.x < -5.8, 'wall bars line the left wall');
assert(ladders.min.z >= -4.8, 'three final structural bays stay free of wall bars');
assert(ladders.max.z < 10.2, 'one more entrance-end ladder bay stays free for the notice board');
const waitingRow = bounds('ferroviarios-waiting-seats');
const waitingSeats = envGroup.getObjectByName('ferroviarios-waiting-chair-seats');
assert(
  waitingSeats.count >= 9 && waitingSeats.count <= 10,
  'nine or ten seats form the waiting row',
);
assert(
  bounds('ferroviarios-waiting-chair-seats').min.y > 0.4,
  'upholstered seats remain above the shared support base',
);
assert(
  bounds('ferroviarios-waiting-seat-plinth').min.y >= 0,
  'seat base meets the floor without sinking',
);
assert(
  waitingRow.min.z >= 14.18 && waitingRow.max.z <= 14.9,
  'waiting row stays against the mural wall',
);
assert(waitingRow.min.x > -3.4, 'waiting seats leave the doorway clear');
const board = bounds('ferroviarios-information-board');
const chart = bounds('ferroviarios-karate-chart');
assert(chart.max.z < board.min.z, 'karate chart is separate, just to the right of the whiteboard');
assert(board.max.x < -6, 'information board is on the ladder-side wall');
assert(chart.max.y - chart.min.y < 0.6, 'karate chart is smaller within the board');
const support = bounds('ferroviarios-entrance-support');
assert(
  support.max.z - support.min.z > 2.5 && support.max.z - support.min.z < 2.7,
  'six-pad shelf spans the observed longer assembly',
);
assert(support.max.y < board.min.y, 'support sits below the board');
const openDoor = envGroup.getObjectByName('ferroviarios-open-door');
const openAngle = openDoor.rotation.y;
for (let angle = 0; angle <= 95; angle += 5) {
  openDoor.rotation.y = (angle * Math.PI) / 180;
  envGroup.updateMatrixWorld(true);
  const leaf = bounds('ferroviarios-open-door');
  assert(!leaf.intersectsBox(support), 'opening door never hits the horizontal support');
  assert(!leaf.intersectsBox(waitingRow), 'door swing clears the waiting seats');
}
openDoor.rotation.y = openAngle;
envGroup.updateMatrixWorld(true);
const doorwayRay = new THREE.Raycaster(
  new THREE.Vector3(-5.05, 1.25, 13),
  new THREE.Vector3(0, 0, 1),
  0,
  2.2,
);
assert.equal(
  doorwayRay.intersectObject(envGroup, true).length,
  0,
  'open entrance has a real unobstructed doorway through the wall',
);
assert(Math.abs(ladders.min.y) < 1e-6, 'wooden uprights extend to the floor');
assert(
  bounds('ferroviarios-gym-equipment').max.z < -8,
  'gym apparatus remains in the final wall bays',
);
const kickingPlanks = [];
envGroup.traverse((object) => {
  if (object.name === 'ferroviarios-kicking-plank')
    kickingPlanks.push(new THREE.Box3().setFromObject(object));
});
assert.equal(kickingPlanks.length, 3, 'three kicking planks are available');
for (const plank of kickingPlanks) {
  assert(
    plank.min.z > -11.2 && plank.max.z < -8 && plank.max.x < -5.7,
    'kicking planks stand against the penultimate wall bay',
  );
}
const stageMats = bounds('ferroviarios-stage-mat-layers');
assert(
  stageMats.min.x < -1.4 && stageMats.max.x > 4.8 && stageMats.max.x < 5.2,
  'two added stacks span the stage edge and keep the window-side steps clear',
);
assert(
  stageMats.max.z < -12.2 && stageMats.max.y < 1.1,
  'stored mats stay low and against the stage',
);
const blindBottoms = [];
envGroup.traverse((object) => {
  if (object.name === 'ferroviarios-window-blind')
    blindBottoms.push(new THREE.Box3().setFromObject(object).min.y);
});
assert(
  Math.max(...blindBottoms) - Math.min(...blindBottoms) > 1,
  'blinds include raised and substantially lowered positions',
);
assert(bounds('ferroviarios-window-mullions').min.x > 6, 'windows face the wall bars');

const sideExit = envGroup.getObjectByName('ferroviarios-window-side-exit');
const metalLeaves = sideExit.children.filter(
  (object) => object.name === 'ferroviarios-metal-door-leaf',
);
assert.equal(metalLeaves.length, 2, 'window-side exit has two metal leaves');
const sideExitBounds = bounds('ferroviarios-side-exit-header');
assert(
  sideExitBounds.min.x > 6 && sideExitBounds.min.z > 11.2 && sideExitBounds.max.z < 14.4,
  'metal exit occupies the window bay nearest the entrance',
);
assert(
  bounds('ferroviarios-metal-door-panel').min.y < 0.03,
  'metal exit reaches the floor instead of retaining a window sill',
);
let windowCount = 0;
envGroup.traverse((object) => {
  if (object.name === 'ferroviarios-arched-window') {
    windowCount++;
    assert(object.position.z < 11.2, 'no glazing remains in the exit bay');
  }
  if (object.name === 'ferroviarios-window-blind')
    assert(object.position.z < 11.2, 'the metal exit does not retain a window blind');
});
assert.equal(windowCount, 9, 'nine full windows remain in addition to the exit transom');
assert(bounds('ferroviarios-exit-transom').min.y > 2.8, 'arched transom sits above the metal exit');
let pads = 0,
  openCells = 0;
envGroup.traverse((o) => {
  if (o.name === 'ferroviarios-shelf-pad-top') pads++;
  if (o.name === 'ferroviarios-open-window-cell') openCells++;
});
assert.equal(pads, 6, 'six separate wooden shelf pads');
assert.equal(openCells, 3, 'three observed dark/open cells in the nearest window');
assert(bounds('ferroviarios-wall-clock').min.y > board.max.y, 'clock is above the whiteboard');
// Removing only the closed leaves reveals a real opening, free of dado or stripe geometry.
for (const leaf of metalLeaves) sideExit.remove(leaf);
for (const y of [1.2, 2.2]) {
  const sideExitRay = new THREE.Raycaster(
    new THREE.Vector3(5, y, 12.8),
    new THREE.Vector3(1, 0, 0),
    0,
    2,
  );
  assert.equal(
    sideExitRay.intersectObject(envGroup, true).length,
    0,
    'doorway is cut through the window wall, lower panels and stripe',
  );
}
for (const leaf of metalLeaves) sideExit.add(leaf);
envGroup.updateMatrixWorld(true);

const horseLegs = [],
  horseFeet = [];
envGroup.traverse((object) => {
  if (object.name === 'ferroviarios-horse-leg') horseLegs.push(object);
  if (object.name === 'ferroviarios-horse-foot')
    horseFeet.push(new THREE.Box3().setFromObject(object));
});
for (const leg of horseLegs) {
  const bottom = new THREE.Vector3(0, -0.5, 0).applyMatrix4(leg.matrixWorld);
  assert(
    horseFeet.some(
      (foot) =>
        bottom.x >= foot.min.x &&
        bottom.x <= foot.max.x &&
        bottom.z >= foot.min.z &&
        bottom.z <= foot.max.z &&
        bottom.y <= foot.max.y,
    ),
    'vaulting horse legs meet their rubber feet',
  );
}

// Visible black wall columns are confined to the ladder wall.
const columns = envGroup.getObjectByName('ferroviarios-black-wall-beams');
const columnMatrix = new THREE.Matrix4();
const columnPosition = new THREE.Vector3();
for (let i = 0; i < columns.count; i++) {
  columns.getMatrixAt(i, columnMatrix);
  columnPosition.setFromMatrixPosition(columnMatrix);
  assert(columnPosition.x < 0, 'no exposed black columns remain on the window wall');
}
const founder = bounds('ferroviarios-founder-frame');
const windowsFromDoor = [];
envGroup.traverse((object) => {
  if (object.name === 'ferroviarios-arched-window')
    windowsFromDoor.push(new THREE.Box3().setFromObject(object));
});
windowsFromDoor.sort((a, b) => b.min.z + b.max.z - (a.min.z + a.max.z));
assert(
  founder.max.z < windowsFromDoor[3].min.z &&
    founder.min.z > windowsFromDoor[4].max.z &&
    founder.min.x > 6,
  'founder portrait fits between the fourth and fifth full windows counted from the entrance door',
);
assert(
  founder.max.y - founder.min.y < 1.1 && founder.max.z - founder.min.z < 0.75,
  'portrait frame is smaller than the original dojo display',
);
const founderCaption = envGroup.getObjectByName('ferroviarios-founder-name');
assert.equal(founderCaption.userData.label, 'Gichin Funakoshi');
assert(
  bounds('ferroviarios-founder-name').max.y < bounds('ferroviarios-founder-portrait').min.y,
  'founder name sits beneath the unaltered photograph',
);

// Check usable kata space against actual mesh/instance transforms, not names or counts.
const protectedSpace = new THREE.Box3(
  new THREE.Vector3(-3.5, 0.02, -6.5),
  new THREE.Vector3(3.5, 2.2, 6.5),
);
const instance = new THREE.Matrix4();
let triangles = 0;
envGroup.traverse((object) => {
  if (!object.isMesh) return;
  assert(object.matrixWorld.elements.every(Number.isFinite), `${object.name}: finite transform`);
  const geometry = object.geometry;
  const positions = geometry.attributes.position;
  assert(Array.from(positions.array).every(Number.isFinite), `${object.name}: finite vertices`);
  geometry.computeBoundingBox();
  const count = object.isInstancedMesh ? object.count : 1;
  triangles += ((geometry.index?.count || positions.count) / 3) * count;
  for (let i = 0; i < count; i++) {
    if (object.isInstancedMesh) object.getMatrixAt(i, instance);
    else instance.identity();
    assert(instance.elements.every(Number.isFinite), `${object.name}: finite instance`);
    const box = geometry.boundingBox
      .clone()
      .applyMatrix4(instance)
      .applyMatrix4(object.matrixWorld);
    assert(
      !box.intersectsBox(protectedSpace),
      `${object.name}: no obstruction in the training space`,
    );
  }
});
for (const kata of KATA_CATALOG)
  for (const frame of kata.model.frames)
    for (const side of ['L', 'R']) {
      const [x, , z] = frame.p[side].p;
      assert(
        x > trainingFloor.min.x + 0.3 && x < trainingFloor.max.x - 0.3,
        `${kata.id}: foot clears the side walls`,
      );
      assert(
        z > trainingFloor.min.z + 0.3 && z < trainingFloor.max.z - 0.3,
        `${kata.id}: foot clears the stage and entrance`,
      );
    }
assert(triangles < 100000, 'hall geometry stays within a bounded mobile budget');
const roof = envGroup.getObjectByName('ferroviarios-roof');
controller.prepare({ position: new THREE.Vector3(0, 3, 5) });
assert(roof.visible, 'roof is visible from inside');
controller.prepare({ position: new THREE.Vector3(0, 8, 5) });
assert(!roof.visible, 'high orbit camera cuts away the roof');
console.log(
  `Ferroviários hall passed: one-metre stage, opposed ladders/windows, clear kata space, finite geometry, roof cutaway (${triangles} triangles).`,
);
