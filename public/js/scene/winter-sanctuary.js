import { winterGate } from './winter-gate.js';
import { winterHearth } from './winter-hearth.js';
import { stoneLanterns } from './stone-lanterns.js';
import { snowCedars } from './woodland.js';
import {
  winterMountainGeometry,
  winterHeight,
  winterMountainMaterial,
} from './winter-mountains.js';
import { createPolarBear } from './polar-bear.js';
import { createWinterShrine } from './winter-shrine.js';
import { BEAR_WALK_BOUNDS } from './polar-bear-walk.js';

export { winterHeight };

export function createWinterSanctuary({ THREE, envGroup, std, addM, rng, noiseTex, noise }) {
  const random = rng(918);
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
  const locations = [];
  for (let i = 0; i < 28; i++) {
    const angle = i * 2.4,
      distance = 11 + random() * 33;
    const x = Math.cos(angle) * distance,
      z = Math.sin(angle) * distance;
    if ((z < -9 && x > -12 && x < 8) || Math.hypot(x + 5, z + 20) < 3) continue;
    const size = 0.7 + random() * 1.15,
      base = winterHeight(x, z);
    if (Math.hypot(x + 12, z + 30) > 6 && Math.hypot(x - 6, z + 18) > 4)
      locations.push([x, base, z, size * 0.88]);
  }
  snowCedars(THREE, envGroup, rng(492), locations);
  const sanctuary = createWinterShrine({
    THREE,
    envGroup,
    std,
    x: -12,
    y: winterHeight(-12, -30),
    z: -30,
  });
  sanctuary.scale.setScalar(0.9);

  winterGate(THREE, envGroup, winterHeight, rng(591));
  const updateFire = winterHearth(THREE, envGroup, winterHeight, noise, rng(81));
  stoneLanterns(
    THREE,
    envGroup,
    [
      [-9, -13],
      [9, -11],
      [-10, 4],
    ].map(([x, z]) => [x, winterHeight(x, z), z, 1.15]),
    'winter-lantern',
    true,
  );
  const route = BEAR_WALK_BOUNDS;
  const bearCorridor = new THREE.Box3(
    new THREE.Vector3(route.minX - route.clearance, -Infinity, route.minZ - route.clearance),
    new THREE.Vector3(route.maxX + route.clearance, Infinity, route.maxZ + route.clearance),
  );
  const mountainBounds = new THREE.Box3();
  const mountainMaterial = winterMountainMaterial(THREE, std, noise);
  for (let i = 0; i < 12; i++) {
    // Local Z runs radially: the nearest point of the entire rectangle
    // stays beyond the tree line, even at the ends of a broad ridge.
    const angle = (i * Math.PI) / 6 + 0.063 * Math.sin(7.4 * i);
    const setback = 70 + random() * 16;
    const width = 79 + random() * 26,
      depth = 42 + random() * 17;
    const distance = setback + depth / 2;
    const mountain = winterMountainGeometry(THREE, {
      width,
      depth,
      height: 19 + random() * 13,
      seed: i * 1.71 + 3,
    });
    const ridge = addM(
      mountain,
      mountainMaterial,
      Math.cos(angle) * distance,
      0,
      Math.sin(angle) * distance,
      { ry: Math.PI / 2 - angle, cast: false },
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
  // A range of crystal sizes and depths, capped near the lens so a
  // passing flake cannot obscure the karateka.
  geometry.setAttribute(
    'flakeSize',
    new THREE.Float32BufferAttribute(
      fall.map((speed, i) => 0.36 + speed * 0.32 + 0.78 * (0.5 + 0.5 * Math.sin(i * 17.53)) ** 2),
      1,
    ),
  );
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
  snowflakes.material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float flakeSize;\n' +
      shader.vertexShader.replace(
        '#include <logdepthbuf_vertex>',
        `
        gl_PointSize=clamp(gl_PointSize*flakeSize,1.1,11.)*smoothstep(.42,1.55,-mvPosition.z);
        #include <logdepthbuf_vertex>`,
      );
  };
  snowflakes.name = 'falling-snow';
  snowflakes.frustumCulled = false;
  envGroup.add(snowflakes);
  let time = 0;
  return (dt) => {
    time += dt;
    updateBear(dt);
    updateFire(dt);
    for (let i = 0; i < fall.length; i++) {
      const n = i * 3;
      const gust = Math.sin(time * 0.66 + flakes[n + 2] * 0.31);
      flakes[n] += dt * (0.15 + 0.28 * gust + 0.18 * Math.sin(time * 1.77 + i));
      flakes[n + 2] += 0.11 * dt * Math.cos(time * 1.4 + i);
      if (flakes[n] < -22) flakes[n] = 22;
      flakes[n + 1] -= dt * fall[i];
      if (flakes[n + 1] < winterHeight(flakes[n], flakes[n + 2])) flakes[n + 1] = 12;
      if (flakes[n] > 22) flakes[n] = -22;
    }
    geometry.attributes.position.needsUpdate = true;
  };
}
