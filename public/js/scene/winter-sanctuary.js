import { winterMountainGeometry } from './winter-mountains.js';
import { createPolarBear } from './polar-bear.js';
import { createWinterShrine } from './winter-shrine.js';
import { BEAR_WALK_BOUNDS } from './polar-bear-walk.js';

export function winterHeight(x, z) {
  const distance = Math.hypot(x, z);
  const edge = Math.max(0, Math.min(1, (distance - 8) / 9));
  return -0.02 + edge * (0.25 + 0.3 * Math.sin(x * 0.16) * Math.cos(z * 0.18));
}

export function createWinterSanctuary({ THREE, envGroup, std, addM, rng, noiseTex }) {
  const random = rng(918);
  const snow = std({ color: 0xe2ebf2, roughness: 1 });
  const cedar = std({ color: 0x233d47, roughness: 1, flatShading: true });
  const wood = std({ color: 0x59423d, roughness: 0.95 });
  const stone = std({ color: 0x72818c, roughness: 1 });
  const ground = new THREE.PlaneGeometry(200, 200, 90, 90);
  ground.rotateX(-Math.PI / 2);
  const positions = ground.attributes.position;
  for (let i = 0; i < positions.count; i++)
    positions.setY(i, winterHeight(positions.getX(i), positions.getZ(i)));
  ground.computeVertexNormals();
  addM(
    ground,
    std({
      color: 0xc3d3df,
      roughness: 1,
      map: noiseTex('#bdcfde', ['#c5d5e1', '#b6cbdc', '#cdddE8'], 1800, 2, [22, 22], 45),
    }),
    0,
    0,
    0,
    { cast: false, recv: true },
  ).name = 'winter-clearing';

  // Snow-covered cedar branches frame the clearing without intruding into kata footwork.
  for (let i = 0; i < 28; i++) {
    const angle = i * 2.4,
      distance = 11 + random() * 33;
    const x = Math.cos(angle) * distance,
      z = Math.sin(angle) * distance;
    if ((z < -9 && x > -12 && x < 8) || Math.hypot(x + 5, z + 20) < 3) continue;
    const size = 0.7 + random() * 1.15,
      base = winterHeight(x, z);
    addM(
      new THREE.CylinderGeometry(0.09 * size, 0.16 * size, 2.8 * size, 7),
      wood,
      x,
      base + 1.4 * size,
      z,
      { cast: false },
    );
    for (let tier = 0; tier < 3; tier++) {
      const radius = (1.45 - tier * 0.35) * size,
        height = 2.2 * size;
      const y = base + (1.7 + tier * 0.95) * size;
      addM(new THREE.ConeGeometry(radius, height, 9), cedar, x, y, z, { ry: angle, cast: false });
      addM(new THREE.ConeGeometry(radius * 0.86, height * 0.83, 9), snow, x, y + height * 0.13, z, {
        ry: angle,
        cast: false,
      });
    }
  }
  const sanctuary = createWinterShrine({
    THREE,
    envGroup,
    std,
    x: -12,
    y: winterHeight(-12, -30),
    z: -30,
  });
  sanctuary.scale.setScalar(0.9);

  const vermilion = std({ color: 0xa53d37, roughness: 0.8 });
  const tx = 6,
    tz = -18;
  for (const dx of [-1.15, 1.15])
    addM(new THREE.CylinderGeometry(0.12, 0.16, 3.8, 10), vermilion, tx + dx, 1.9, tz, {
      cast: false,
    });
  addM(new THREE.BoxGeometry(3.8, 0.2, 0.35), wood, tx, 3.9, tz, { cast: false });
  addM(new THREE.BoxGeometry(3.85, 0.12, 0.39), snow, tx, 4.04, tz, { cast: false });
  addM(new THREE.BoxGeometry(3.2, 0.15, 0.25), vermilion, tx, 2.9, tz, { cast: false });
  addM(new THREE.BoxGeometry(0.15, 0.85, 0.2), vermilion, tx, 3.38, tz, { cast: false });

  const amber = new THREE.MeshBasicMaterial({ color: 0xffc778 });
  for (const [x, z] of [
    [-9, -13],
    [9, -11],
    [-10, 4],
  ]) {
    const base = winterHeight(x, z);
    addM(new THREE.CylinderGeometry(0.48, 0.6, 0.2, 6), stone, x, base + 0.1, z, { cast: false });
    addM(new THREE.CylinderGeometry(0.13, 0.2, 0.75, 8), stone, x, base + 0.57, z, { cast: false });
    addM(new THREE.BoxGeometry(0.45, 0.38, 0.45), amber, x, base + 1.13, z, { cast: false }).name =
      'winter-lantern';
    for (const dx of [-0.24, 0.24])
      for (const dz of [-0.24, 0.24])
        addM(new THREE.BoxGeometry(0.07, 0.45, 0.07), stone, x + dx, base + 1.13, z + dz, {
          cast: false,
        });
    const cap = addM(new THREE.ConeGeometry(0.61, 0.3, 4), snow, x, base + 1.55, z, {
      ry: Math.PI / 4,
      cast: false,
    });
    cap.scale.z = 0.95;
    const glow = new THREE.PointLight(0xffbf73, 0.65, 5, 2);
    glow.position.set(x, base + 1.2, z);
    envGroup.add(glow);
  }
  const route = BEAR_WALK_BOUNDS;
  const bearCorridor = new THREE.Box3(
    new THREE.Vector3(route.minX - route.clearance, -Infinity, route.minZ - route.clearance),
    new THREE.Vector3(route.maxX + route.clearance, Infinity, route.maxZ + route.clearance),
  );
  const mountainBounds = new THREE.Box3();
  for (let i = 0; i < 12; i++) {
    const angle = i * 2.4,
      distance = 72 + random() * 30;
    const mountain = winterMountainGeometry(THREE, {
      width: 60 + random() * 25,
      depth: 40 + random() * 20,
      height: 14 + random() * 12,
      seed: i * 1.71 + 3,
    });
    const ridge = addM(
      mountain,
      std({ vertexColors: true, roughness: 1 }),
      Math.cos(angle) * distance,
      0,
      Math.sin(angle) * distance,
      { ry: angle, cast: false },
    );
    ridge.name = 'winter-mountain';
    // Broad, rotated ridge meshes reach much farther than their centre points.
    // Move the entire mountain outward until even its foothills leave room for
    // every randomized lap and the bear's full silhouette.
    ridge.updateMatrixWorld(true);
    mountainBounds.setFromObject(ridge);
    if (mountainBounds.intersectsBox(bearCorridor)) {
      const dx = Math.cos(angle),
        dz = Math.sin(angle);
      const exitX =
        Math.abs(dx) < 1e-8
          ? Infinity
          : (dx > 0
              ? bearCorridor.max.x - mountainBounds.min.x
              : bearCorridor.min.x - mountainBounds.max.x) / dx;
      const exitZ =
        Math.abs(dz) < 1e-8
          ? Infinity
          : (dz > 0
              ? bearCorridor.max.z - mountainBounds.min.z
              : bearCorridor.min.z - mountainBounds.max.z) / dz;
      const shift = Math.min(exitX, exitZ) + 0.1;
      ridge.position.x += dx * shift;
      ridge.position.z += dz * shift;
    }
  }
  const updateBear = createPolarBear({ THREE, envGroup, std, heightAt: winterHeight, random });

  const snowCount = 2400;
  const flakes = new Float32Array(snowCount * 3);
  for (let i = 0; i < 12; i++) {
    const z = -27 + i * 1.5,
      x = -12 + (i / 11) * 4 + Math.sin(i * 0.5) * 0.35;
    addM(new THREE.CylinderGeometry(0.35, 0.44, 0.07, 7), stone, x, winterHeight(x, z) + 0.04, z, {
      s: [1.2, 1, 0.8],
      ry: i,
      cast: false,
    });
  }
  const fall = [];
  for (let i = 0; i < snowCount; i++) {
    flakes[i * 3] = (random() - 0.5) * 44;
    flakes[i * 3 + 1] = random() * 12;
    flakes[i * 3 + 2] = (random() - 0.5) * 44;
    fall.push(0.5 + random() * 0.9);
  }
  const snowCanvas = document.createElement('canvas');
  snowCanvas.width = snowCanvas.height = 32;
  const context = snowCanvas.getContext('2d');
  const alpha = context.createRadialGradient(16, 16, 1, 16, 16, 16);
  alpha.addColorStop(0, 'rgba(255,255,255,1)');
  alpha.addColorStop(0.5, 'rgba(255,255,255,0.8)');
  alpha.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = alpha;
  context.fillRect(0, 0, 32, 32);
  const snowTexture = new THREE.CanvasTexture(snowCanvas);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(flakes, 3));
  const snowflakes = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      color: 0xf3f8ff,
      map: snowTexture,
      alphaTest: 0.02,
      size: 0.12,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  );
  snowflakes.name = 'falling-snow';
  snowflakes.frustumCulled = false;
  envGroup.add(snowflakes);
  let time = 0;
  return (dt) => {
    time += dt;
    updateBear(dt);
    for (let i = 0; i < fall.length; i++) {
      const n = i * 3;
      flakes[n] += dt * (0.2 + Math.sin(time * 0.35 + i) * 0.12);
      flakes[n + 1] -= dt * fall[i];
      if (flakes[n + 1] < winterHeight(flakes[n], flakes[n + 2])) flakes[n + 1] = 12;
      if (flakes[n] > 22) flakes[n] = -22;
    }
    geometry.attributes.position.needsUpdate = true;
  };
}
