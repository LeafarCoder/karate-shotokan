import assert from 'node:assert/strict';
import * as THREE from 'three';
import { summitHeight, VOLCANIC_CRATER } from '../public/js/scene/volcanic-summit.js';
import {
  clampOrbitDistance,
  clearOutdoorOrbit,
  orbitRadius,
  keepOrbitAboveFloor,
  keepOrbitInsideRoom,
  FERROVIARIOS_CAMERA_BOUNDS,
  DOJO_CAMERA_BOUNDS,
} from '../public/js/scene/camera-orbit.js';

// Sweep the lowest requested orbit through the crater and past its far lip.
const crater = VOLCANIC_CRATER;
const centre = new THREE.Vector3(0, 0.82, 0);
for (let degrees = 0; degrees < 360; degrees++) {
  const a = (degrees * Math.PI) / 180;
  for (const r of [2.2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 16, 20, 24]) {
    const e = clearOutdoorOrbit('vulcao', centre, a, -Math.PI / 6, r);
    const target = centre.clone();
    const camera = target
      .clone()
      .add(
        new THREE.Vector3(
          Math.sin(a) * Math.cos(e) * r,
          Math.sin(e) * r,
          Math.cos(a) * Math.cos(e) * r,
        ),
      );
    keepOrbitAboveFloor(camera, target);
    const sample = new THREE.Vector3();
    for (let i = 1; i <= 100; i++) {
      const { x, y, z } = sample.lerpVectors(target, camera, i / 100);
      const surface =
        Math.hypot(x - crater.x, z - crater.z) < crater.radius + 0.1
          ? crater.level
          : summitHeight(x, z);
      assert(y > surface + 0.05, 'unobstructed view over the crater and surrounding rock');
    }
  }
  for (const r of [6, 7, 8]) {
    const e = clearOutdoorOrbit('natureza', centre, a, -Math.PI / 6, r);
    assert(centre.y + r * Math.sin(e) > 0.75, 'forest camera clears low plants and stones');
    for (const env of ['natureza', 'vulcao'])
      assert.equal(
        clearOutdoorOrbit(env, centre, a, Math.PI / 15, r),
        Math.PI / 15,
        'normal framing is unchanged',
      );
  }
}

for (const env of ['natureza', 'neve', 'praia', 'vulcao', 'dojo', 'ferroviarios']) {
  const limit = env === 'dojo' || env === 'ferroviarios' ? 8 : 24;
  assert.equal(clampOrbitDistance(env, 1), 2.2);
  assert.equal(clampOrbitDistance(env, 50), limit);
  for (const distance of [2.2, 6, 8]) assert.equal(orbitRadius(env, distance), distance);
  if (limit > 8) {
    for (const distance of [12, 18, limit]) {
      const radius = orbitRadius(env, distance);
      assert.equal(radius, env === 'vulcao' ? distance : 8, env + ' preserves orbit clearance');
    }
  }
}

for (const distance of [2.2, 5.2, 6, 8, 24])
  for (const targetHeight of [-2, 0.82, 2.5])
    for (const degrees of [-30, -15, -4, 12, 45, 85]) {
      const radians = (degrees * Math.PI) / 180;
      const target = new THREE.Vector3(1, targetHeight, -3);
      const position = target
        .clone()
        .add(new THREE.Vector3(0, Math.sin(radians) * distance, Math.cos(radians) * distance));
      const originalPosition = position.clone();
      const originalTarget = target.clone();
      const direction = target.clone().sub(position).normalize();
      keepOrbitAboveFloor(position, target);
      assert(position.y >= 0.12 - 1e-12, 'camera stays above the floor at every zoom and pan');
      assert(
        direction.distanceTo(target.clone().sub(position).normalize()) < 1e-12,
        'the floor limit preserves the requested viewing direction',
      );
      if (originalPosition.y >= 0.12) {
        assert(
          position.equals(originalPosition) && target.equals(originalTarget),
          'normal orbit framing stays unchanged',
        );
      }
      if (degrees === -30)
        assert(target.y > position.y, 'lowest orbit looks upward toward the ceiling');
    }
// Maximum zoom, moving kata focus, extreme panning and every orbit direction.
for (const room of [FERROVIARIOS_CAMERA_BOUNDS, DOJO_CAMERA_BOUNDS])
  for (const distance of [2.2, 6, 8])
    for (const [x, y, z] of [
      [0, 0.82, 0],
      [3, 0.82, -5],
      [-3, 2, 6],
      [30, -4, 40],
      [-30, 8, -40],
    ])
      for (let azimuth = 0; azimuth < 360; azimuth += 15)
        for (const elevation of [-30, 12, 45, 85]) {
          const az = (azimuth * Math.PI) / 180,
            el = (elevation * Math.PI) / 180;
          const target = new THREE.Vector3(x, y, z);
          const position = target
            .clone()
            .add(
              new THREE.Vector3(
                Math.sin(az) * Math.cos(el) * distance,
                Math.sin(el) * distance,
                Math.cos(az) * Math.cos(el) * distance,
              ),
            );
          const direction = target.clone().sub(position).normalize();
          const original = position.clone();
          keepOrbitInsideRoom(position, target, room);
          keepOrbitAboveFloor(position, target);
          assert(
            position.x >= room.minX - 1e-10 && position.x <= room.maxX + 1e-10,
            'camera clears both side walls',
          );
          assert(
            position.z >= room.minZ - 1e-10 && position.z <= room.maxZ + 1e-10,
            'camera clears stage and entrance',
          );
          assert(
            position.y >= 0.12 - 1e-10,
            'wall correction never puts the camera under the floor',
          );
          assert(
            position.distanceTo(target) > 0.5,
            'extreme panning retains a usable viewing direction',
          );
          assert(
            direction.distanceTo(target.clone().sub(position).normalize()) < 1e-10,
            'wall correction preserves the requested orbit angle',
          );
          if (
            x === 0 &&
            z === 0 &&
            original.x >= room.minX &&
            original.x <= room.maxX &&
            original.z >= room.minZ &&
            original.z <= room.maxZ &&
            original.y >= 0.12
          )
            assert(
              position.distanceTo(original) < 1e-10,
              'unobstructed orbit positions stay unchanged',
            );
        }
console.log(
  'Camera passed: upward ceiling tilt, floor clearance, hall wall limits at maximum zoom and extreme pan, unchanged normal framing and preserved viewing direction.',
);
