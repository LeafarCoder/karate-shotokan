import { birdFlights } from './bird-flights.js';
import { detailGeometry } from './detail-geometry.js';
import { stoneGeometry } from './scenic-materials.js';
import { createLighthouseBeacon } from './lighthouse-beacon.js';
import { beachHeight } from './beach-landscape.js';

function endGrain(THREE) {
  const n = 96,
    pixels = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const x = (i % n) / n - 0.48,
      y = Math.floor(i / n) / n - 0.51;
    const angle = Math.atan2(y, x);
    const r = Math.hypot(x, y) + 0.006 * Math.sin(6 * angle) + 0.008 * Math.cos(23 * y);
    const split = Math.abs(Math.sin(angle * 2.5 + 0.11 * Math.cos(40 * r))) < 0.04 && r > 0.28;
    const ring = split ? 88 : 196 + 27 * Math.sin(r * 155) + 9 * Math.sin(r * 301);
    pixels.set([ring, ring, ring, 255], i * 4);
  }
  const map = new THREE.DataTexture(pixels, n, n);
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

function fallenLog(THREE, addM, std, x, z, length, angle, y = 0) {
  const bark = std({ color: 0x72604b, roughness: 1 });
  const wood = std({ color: 0xc3a57a, roughness: 1, map: endGrain(THREE) });
  const log = addM(new THREE.CylinderGeometry(0.18, 0.24, length, 11), bark, x, y + 0.178, z, {
    rz: Math.PI / 2,
    ry: angle,
    cast: false,
    recv: true,
  });
  log.name = 'fallen-log';
  const axis = new THREE.Vector3(0, 1, 0).applyQuaternion(log.quaternion);
  for (const sign of [-1, 1]) {
    const end = new THREE.Vector3(x, y + 0.178, z).addScaledVector(
      axis,
      sign * (length / 2 + 0.005),
    );
    const cap = addM(
      new THREE.CircleGeometry(sign > 0 ? 0.146 : 0.2, 11),
      wood,
      end.x,
      end.y,
      end.z,
      { cast: false },
    );
    cap.name = 'log-end';
    cap.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      axis.clone().multiplyScalar(sign),
    );
  }
}

function beachLandmarks({ THREE, envGroup, std, addM, rng }) {
  const stone = std({ color: 0x6a6d65, roughness: 1, flatShading: true });
  const r = rng(125);
  // Broken shelves at the foot of the cape meet the moving wash.
  const ledges = new THREE.InstancedMesh(stoneGeometry(THREE, 1, 23, 1), stone, 47);
  ledges.name = 'cape-outcrops';
  const dummy = new THREE.Object3D();
  for (let i = 0; i < ledges.count; i++) {
    const west = i < 12,
      sign = west ? -1 : 1;
    const z = west ? -10 - i * 1.65 : -5 - (i - 12) * 0.77;
    // Search from the bay up to the waterline, then bury each rock's foot.
    let x = 23;
    while (x < 48 && beachHeight(sign * x, z) < 0.135) x += 0.17;
    x = sign * (x - 0.3 - r() * 1.42);
    const scale = 0.33 + r() ** 2 * 1.18;
    dummy.position.set(x, Math.max(-0.24, beachHeight(x, z)) - 0.095 * scale, z);
    dummy.rotation.set(0.16 * r(), r() * Math.PI, 0.19 - r() * 0.42);
    dummy.scale.set(scale * (1.1 + r() * 0.49), scale * (0.46 + r() * 0.32), scale);
    dummy.updateMatrix();
    ledges.setMatrixAt(i, dummy.matrix);
    ledges.setColorAt(i, new THREE.Color(0xffffff).multiplyScalar(0.69 + r() * 0.32));
  }
  envGroup.add(ledges);
  // A small coastal beacon distinguishes the right-hand promontory.
  const x = 47,
    z = -8,
    y = beachHeight(x, z);
  const tower = detailGeometry(THREE);
  const dark = 0x323336,
    red = 0x9e3930;
  function course(bottom, top, lo, hi, color) {
    tower.add(new THREE.CylinderGeometry(top, bottom, hi - lo, 16), color, 0, (lo + hi) / 2);
  }
  course(0.625, 0.583, -0.22, 0.19, 0x645955);
  course(0.483, 0.313, 0.15, 2.25, 0xf5ebd3);
  course(0.378, 0.36, 1.52, 1.79, red);
  course(0.315, 0.506, 2.13, 2.26, dark);
  course(0.521, 0.521, 2.25, 2.318, dark);
  course(0.336, 0.336, 2.31, 2.357, red);
  course(0.38, 0.424, 2.784, 2.841, dark);
  course(0.423, 0.042, 2.84, 3.126, red);
  course(0.024, 0.017, 3.102, 3.37, dark);
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI * 0.2;
    const post = new THREE.CylinderGeometry(0.013, 0.013, 0.25, 5);
    tower.add(post, dark, 0.467 * Math.sin(angle), 2.42, 0.467 * Math.cos(angle));
    if (i % 2 === 0)
      tower.add(
        new THREE.CylinderGeometry(0.017, 0.017, 0.452, 5),
        dark,
        0.26 * Math.sin(angle),
        2.57,
        0.26 * Math.cos(angle),
      );
  }
  tower.add(new THREE.TorusGeometry(0.466, 0.016, 5, 20).rotateX(Math.PI / 2), dark, 0, 2.55);
  for (let i = 0; i < 3; i++)
    tower.box(dark, 0.041, 0.19, 0.091, -0.438 + 0.039 * i, 0.62 + 0.48 * i, 0);
  addM(tower.finish(), std({ vertexColors: true, roughness: 0.88 }), x, y, z, {
    cast: false,
  }).name = 'beach-lighthouse';
  addM(
    new THREE.CylinderGeometry(0.255, 0.255, 0.44, 10),
    std({ color: 0xffe6ba, roughness: 0.2, transparent: true, opacity: 0.26, depthWrite: false }),
    x,
    y + 2.57,
    z,
    { cast: false },
  );
  const updateBeacon = createLighthouseBeacon({ THREE, envGroup, x, y: y + 2.57, z });
  fallenLog(THREE, addM, std, -10.5, -4.5, 2.1, 0.35);
  // A weathered fence follows the inland dune edge, outside the practice area.
  const fence = std({ color: 0x9b896d, roughness: 1 });
  let previous;
  for (let i = 0; i < 9; i++) {
    const px = -12.5 - i * 0.45,
      pz = 6.5 + i * 1.5;
    const point = new THREE.Vector3(px, beachHeight(px, pz) + 0.65, pz);
    addM(new THREE.CylinderGeometry(0.045, 0.06, 0.95, 6), fence, px, point.y - 0.15, pz, {
      cast: false,
    });
    if (previous) {
      const rail = addM(
        new THREE.CylinderGeometry(0.025, 0.025, previous.distanceTo(point), 5),
        fence,
        (previous.x + point.x) / 2,
        (previous.y + point.y) / 2,
        (previous.z + point.z) / 2,
        { cast: false },
      );
      rail.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        point.clone().sub(previous).normalize(),
      );
    }
    previous = point;
  }
  return updateBeacon;
}

function forestDetails({ THREE, std, addM }) {
  fallenLog(THREE, addM, std, 9.5, 6.55, 3, -0.34);
  const bark = std({ color: 0x705840, roughness: 1 });
  const cut = std({ color: 0xba9e70, roughness: 1, map: endGrain(THREE) });
  addM(new THREE.CylinderGeometry(0.36, 0.5, 0.65, 9), bark, -9, 0.325, 2, {
    cast: false,
    recv: true,
  }).name = 'fallen-log';
  addM(new THREE.CircleGeometry(0.34, 16), cut, -9, 0.654, 2, { rx: -Math.PI / 2, cast: false });
}

export function createOutdoorDetails(dependencies) {
  let updateLandmarks = () => {};
  if (dependencies.kind === 'praia') updateLandmarks = beachLandmarks(dependencies);
  else forestDetails(dependencies);
  const updateSky = birdFlights(dependencies);
  return (dt) => {
    updateLandmarks(dt);
    updateSky(dt);
  };
}
