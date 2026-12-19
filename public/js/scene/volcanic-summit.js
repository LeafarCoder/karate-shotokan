import { createWatchtower } from './volcanic-watchtower.js';
import { stoneGeometry } from './scenic-materials.js';
import {
  createVolcanicDetails,
  riverBankHeight,
  outletBed,
  VOLCANIC_CRATER,
  inSpillway,
  bankDistance,
  fallHeight,
  fallX,
  fallZ,
} from './volcanic-details.js';
import { createLavaMaterial } from './volcanic-lava.js';
import { createVolcanicLandscape, volcanicNoise } from './volcanic-landscape.js';
import { volcanicRockMaterial } from './volcanic-rock.js';

export { VOLCANIC_CRATER };
const CRATER = VOLCANIC_CRATER;
const smooth = (value) => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
};

// Approximate distance to the edge of the weathered lava shelf.
// A rounded central field covers the kata, with ledges along fractures.
function shelfEdge(x, z) {
  const u = (x + 0.21) / 2.98,
    v = (z - 0.85) / 4.32;
  const radius = Math.hypot(u, v);
  const a = Math.atan2(v, u);
  const lobes =
    0.27 * Math.sin(a * 3 + 0.4) + 0.19 * Math.sin(a * 7 - 0.65) + 0.12 * Math.cos(11 * a);
  const fractures =
    0.69 * (volcanicNoise(x * 0.84, z * 0.91) - 0.5) +
    0.27 * (volcanicNoise(2.4 * x, 2.4 * z) - 0.5);
  const spur =
    0.95 * Math.exp(-(((a - 2.27) / 0.32) ** 2)) + 0.83 * Math.exp(-(((a + 0.39) / 0.27) ** 2));
  return (radius - 1) * 3.54 - (spur + lobes + fractures) * smooth((radius - 0.8) / 0.3);
}

export function summitHeight(x, z) {
  const dx = x - CRATER.x,
    dz = z - CRATER.z;
  const radius = Math.hypot(dx, dz),
    angle = Math.atan2(dz, dx);
  if (radius < CRATER.radius) return CRATER.level - 0.15;
  const slope = radius - 4.9;
  const ridge = CRATER.level + 0.05 + 0.25 * (1 - Math.sin(angle));
  let height = ridge - slope * 0.9 - Math.max(0, slope) ** 2 * 0.012;
  height +=
    Math.min(1, Math.max(0, slope) / 3) *
    (0.32 * Math.sin(angle * 9 + radius * 0.4) + 0.18 * Math.cos(angle * 17));
  const rim = Math.exp(-((slope / 1.8) ** 2));
  height +=
    rim *
    (0.13 * Math.sin(angle * 11) +
      0.09 * Math.sin(angle * 23 + 1) +
      0.36 * (volcanicNoise(x * 1.9, z * 1.9) - 0.5) -
      0.18);
  height += Math.min(1, Math.max(0, slope) / 2) * (volcanicNoise(x * 1.6, z * 1.6) - 0.5) * 0.18;
  // Broaden the flank under the gentler flow, avoiding an elevated strip
  // as the channel diverges from the steeper sides of the volcano.
  const along = fallX * dx + fallZ * dz,
    cross = Math.abs(fallZ * dx - fallX * dz);
  if (along > CRATER.radius) {
    const run = along - CRATER.radius;
    const flank = smooth(run / 2.6) * (1 - smooth((cross - 1.6) / (1.4 + along * 0.22)));
    height += flank * (fallHeight(run) - 0.21 + 0.21 * Math.sin(cross * 2 + along) - height);
  }
  const edge = shelfEdge(x, z);
  const shoulder = smooth(edge / (2.2 + 0.65 * Math.sin(x * 1.55 + z * 0.87)));
  // A shallow apron and broken raised seams avoid a sheer perimeter wall.
  const apron = smooth(edge / 0.78) * (1 - smooth((edge - 0.48) / 1.44));
  const rough = 0.39 * apron * (volcanicNoise(2.36 * x, 1.98 * z) - 0.45);
  let surface = -0.025 + shoulder * (height + 0.025) + rough;
  // A low, continuous lip retains the pool beside the level training area.
  // Leave the rear camera a clear sightline across it.
  if (angle > 0.42 && angle < 1.94 && radius < 5.85) {
    const near =
      smooth((angle - 0.42) / 0.24) *
      smooth((1.94 - angle) / 0.27) *
      smooth((5.85 - radius) / 0.81);
    const rimHeight =
      CRATER.level + 0.095 + 0.075 * Math.sin(angle * 31) + 0.044 * Math.cos(angle * 67);
    const shelf = -0.025 + (rimHeight + 0.025) * (1 - smooth((radius - 4.32) / 0.72));

    surface += near * (shelf - surface);
  }
  return riverBankHeight(x, z, outletBed(radius, angle, surface));
}

export function createVolcanicSummit({ THREE, envGroup, std, addM, rng, noiseTex, noise }) {
  const random = rng(731);
  const basalt = std({ color: 0x343130, roughness: 1, flatShading: true });
  // One continuous mountain, with an actual open crater rather than a broad flat floor.
  const vertices = [],
    colors = [],
    uvs = [],
    indices = [],
    sectors = 288,
    rings = 112;
  for (let ring = 0; ring <= rings; ring++) {
    const radius =
      ring === 0 ? CRATER.radius : CRATER.radius + 0.21 + ((ring - 1) / (rings - 1)) ** 1.8 * 67;
    for (let i = 0; i <= sectors; i++) {
      const angle = (i / sectors) * Math.PI * 2;
      const x = CRATER.x + Math.cos(angle) * radius;
      const z = CRATER.z + Math.sin(angle) * radius;
      const y = ring === 0 ? CRATER.level - 0.1 : summitHeight(x, z);
      vertices.push(x, y, z);
      uvs.push(x / 120 + 0.5, z / 120 + 0.5);
      const mineral = volcanicNoise(x * 0.35, z * 0.35);
      const color = new THREE.Color(ring < 2 ? 0x3c302b : 0x45413c);
      color.lerp(new THREE.Color(0x736b60), mineral * 0.32);
      color.multiplyScalar(0.83 + 0.17 * volcanicNoise(x * 2.8, z * 2.8));
      // Bake reflected heat into the rock at the banks, avoiding extra lights.
      const distance = Math.max(0, bankDistance(x, z));
      const heat = (1 - smooth(distance / 0.92)) ** 2 * (0.6 + 0.8 * mineral);
      colors.push(color.r + 0.33 * heat, color.g + 0.032 * heat, color.b);
      if (ring < rings && i < sectors) {
        const a = ring * (sectors + 1) + i,
          b = a + sectors + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const ground = new THREE.BufferGeometry();
  ground.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  ground.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  ground.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  ground.setIndex(indices);
  ground.computeVertexNormals();
  addM(
    ground,
    volcanicRockMaterial(THREE, std, {
      vertexColors: true,
      roughness: 1,
      side: THREE.DoubleSide,
      map: noiseTex('#aaa7a0', ['#b5b1a7', '#8d8a82', '#9e9a92'], 3600, 1, [80, 80], 44),
    }),
    0,
    0,
    0,
    { cast: false, recv: true },
  ).name = 'volcanic-mountain';

  const lava = createLavaMaterial(THREE, CRATER, fallX, fallZ);
  addM(new THREE.CircleGeometry(CRATER.radius + 0.1, 80), lava, CRATER.x, CRATER.level, CRATER.z, {
    rx: -Math.PI / 2,
    cast: false,
  }).name = 'lava-pool';
  const light = new THREE.PointLight(0xff5b22, 1.6, 26, 1.4);
  light.position.set(CRATER.x, CRATER.level + 0.35, CRATER.z);
  envGroup.add(light);

  const hot = new THREE.MeshBasicMaterial({ color: 0xffaa32 });
  // A rear orbit can cross the spray. Shrink drops near the lens so they
  // never fill the frame or abruptly clip against the camera.
  hot.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float depthToDrop=-(modelViewMatrix*instanceMatrix[3]).z;
       transformed*=smoothstep(.45,7.5,depthToDrop);`,
    );
  };
  const bubbles = [];
  for (let i = 0; i < 12; i++) {
    const a = random() * Math.PI * 2,
      d = Math.sqrt(random()) * 3.1;
    const mesh = addM(
      new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      lava,
      CRATER.x + Math.cos(a) * d,
      CRATER.level - 0.02,
      CRATER.z + Math.sin(a) * d,
      { cast: false },
    );
    mesh.name = 'lava-bubble';
    bubbles.push({
      mesh,
      phase: random() * 5,
      period: 2.6 + random() * 3,
      radius: 0.095 + random() * 0.21,
    });
  }
  const splashes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.031, 1), hot, 46);
  splashes.name = 'lava-splashes';
  splashes.frustumCulled = false;
  splashes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  envGroup.add(splashes);
  const flights = Array.from({ length: 46 }, () => ({
    angle: random() * Math.PI * 2,
    radius: random() * 3,
    phase: random() * 5,
    period: 2.3 + random() * 2.8,
    height: 0.65 + random() * 1.7,
    size: 0.4 + random(),
  }));
  const dummy = new THREE.Object3D();

  // Smoke uses a soft alpha texture; it stays behind the clear training area.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(32, 32, 2, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,0.5)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  const smokeTexture = new THREE.CanvasTexture(canvas);
  // The incandescent lower plume fades as it rises into the ash.
  const hotMist = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: smokeTexture,
      color: 0xff5517,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.65,
    }),
  );
  hotMist.name = 'crater-glow';
  hotMist.position.set(CRATER.x, CRATER.level + 0.64, CRATER.z);
  hotMist.scale.set(10, 4.1, 1);
  envGroup.add(hotMist);
  // Eroded plume edges. Keep the low additive glow smooth.
  const ash = new Uint8Array(128 * 128 * 4);
  for (let i = 0; i < 128 * 128; i++) {
    const x = (i % 128) / 64 - 1,
      y = Math.floor(i / 128) / 64 - 1;
    const eddy =
      volcanicNoise(3 * x + 12, 3 * y + 3) * 0.65 +
      volcanicNoise(10 * x, 10 * y) * 0.24 +
      volcanicNoise(22 * x, 22 * y) * 0.11;
    const alpha = smooth(1 - Math.hypot(x, y) + 0.55 * (eddy - 0.5)) * Math.min(1, eddy * 1.26);
    ash.set([255, 244, 238, Math.round(222 * alpha)], 4 * i);
  }
  const ashTexture = new THREE.DataTexture(ash, 128, 128);
  ashTexture.magFilter = ashTexture.minFilter = THREE.LinearFilter;
  ashTexture.needsUpdate = true;
  const smoke = [];
  for (let i = 0; i < 14; i++) {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: ashTexture,
        color: 0x564f52,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      }),
    );
    sprite.name = 'volcanic-smoke';
    envGroup.add(sprite);
    smoke.push(sprite);
  }
  for (let i = 0; i < 28; i++) {
    const a = random() * Math.PI * 2,
      distance = 6.5 + random() * 28;
    const x = Math.cos(a) * distance,
      z = Math.sin(a) * distance;
    if (
      Math.hypot(x, z) < 7 ||
      inSpillway(x, z, 1) ||
      Math.hypot(x - CRATER.x, z - CRATER.z) < CRATER.radius + 0.8
    )
      continue;
    addM(
      stoneGeometry(THREE, 0.2 + random() * 0.65, i, 4),
      basalt,
      x,
      summitHeight(x, z) - 0.028,
      z,
      { s: [1.4, 0.45 + random() * 0.45, 1], ry: a, cast: false },
    );
  }
  createVolcanicDetails({
    THREE,
    envGroup,
    std,
    addM,
    random,
    heightAt: summitHeight,
    lava,
  });
  createVolcanicLandscape({ THREE, addM, noise });
  const scan = createWatchtower({ THREE, envGroup, rng });
  let time = 0;
  const update = (dt) => {
    time += dt;
    scan(time);
    lava.uniforms.time.value = time;
    hotMist.material.opacity = 0.61 + 0.055 * Math.sin(time * 1.4);
    light.intensity = 1.6 + Math.sin(time * 1.4) * 0.12;
    bubbles.forEach(({ mesh, phase, period, radius }) => {
      const u = ((time + phase) % period) / period;
      const size = radius * Math.sin(Math.PI * u);
      mesh.scale.set(size, size * 0.51, size);
    });
    flights.forEach((flight, i) => {
      const u = ((time + flight.phase) % flight.period) / flight.period;
      const distance = flight.radius + u * 0.6;
      dummy.position.set(
        CRATER.x + Math.cos(flight.angle) * distance,
        CRATER.level + 4 * flight.height * u * (1 - u),
        CRATER.z + Math.sin(flight.angle) * distance,
      );
      dummy.scale.setScalar(flight.size * Math.min(1, (1 - u) * 8));
      dummy.scale.y *= 1 + 1.7 * Math.abs(1 - 2 * u);
      dummy.updateMatrix();
      splashes.setMatrixAt(i, dummy.matrix);
    });
    splashes.instanceMatrix.needsUpdate = true;
    smoke.forEach((sprite, i) => {
      const u = (time * 0.035 + i / smoke.length) % 1;
      sprite.position.set(
        CRATER.x + u * 4 + Math.sin(u * 8) * 0.6,
        CRATER.level + 0.6 + u * 12,
        CRATER.z - u * 3,
      );
      sprite.scale.setScalar(1.7 + u * 7);
      sprite.material.opacity = Math.sin(Math.PI * u) * 0.55;
      sprite.material.rotation = 0.77 * i + u * 1.6;
    });
  };
  update(0);
  return update;
}
