import { stoneLanterns } from './stone-lanterns.js';
import { inlandWater } from './inland-water.js';
import { stoneGeometry } from './scenic-materials.js';
export const NATURE_STREAM_LENGTH = 200;
export const natureStreamCenter = (x) =>
  -6.4 + Math.sin(x * 0.24) * 0.85 + Math.sin(x * 0.49) * 0.25;

// Shallow water ribbons stay outside the practice area and use lightweight moving textures.
export function waterRibbon(THREE, center, halfWidth, y, material, length = 48) {
  const positions = [],
    uvs = [],
    indices = [];
  const segments = Math.max(120, Math.ceil(length * 3));
  for (let i = 0; i <= segments; i++) {
    const t = i / segments,
      x = (t - 0.5) * length;
    const z = center(x);
    const width = typeof halfWidth === 'function' ? halfWidth(x) : halfWidth;
    positions.push(x, y, z - width, x, y, z + width);
    uvs.push(t, 0, t, 1);
    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

export function createNatureStream({ THREE, envGroup, std, addM, rng, noise, ctex }) {
  const center = natureStreamCenter;
  const water = inlandWater(THREE, { noise, random: rng(114), repeats: NATURE_STREAM_LENGTH / 4 });
  const waterWidth = (x) => 0.78 + Math.sin(x * 0.4) * 0.05 + Math.sin(x * 2.71) * 0.034;
  // Exposed muddy gravel, repeated in short strips at the edges of the current.
  const gravel = ctex(
    512,
    256,
    (ctx, w, h) => {
      const random = rng(317);
      ctx.fillStyle = '#594d37';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 7200; i++) {
        const radius = 0.45 + random() ** 3 * 3;
        ctx.fillStyle = ['#342e22', '#877954', '#596037', '#6f654b', '#453f30'][i % 5];
        ctx.beginPath();
        ctx.ellipse(
          random() * w,
          random() * h,
          radius,
          radius * 0.7,
          random() * Math.PI,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    },
    [NATURE_STREAM_LENGTH / 4, 1],
  );
  const bank = waterRibbon(
    THREE,
    center,
    (x) => 1.04 + Math.sin(x * 0.6) * 0.04 + Math.sin(x * 2.16) * 0.053,
    0.008,
    std({ map: gravel, bumpMap: gravel, bumpScale: 0.017, roughness: 0.92 }),
    NATURE_STREAM_LENGTH,
  );
  const stream = waterRibbon(THREE, center, waterWidth, 0.021, water, NATURE_STREAM_LENGTH);
  bank.name = 'woodland-stream-bank';
  stream.name = 'woodland-stream';
  envGroup.add(bank, stream);
  const bridgeX = -5.3,
    r = rng(39),
    dummy = new THREE.Object3D();
  // The river and its irregular banks continue well beyond the fog horizon.
  const stones = new THREE.InstancedMesh(
    stoneGeometry(THREE, 1, 6, 1),
    std({ color: 0xffffff, roughness: 1, flatShading: true }),
    440,
  );
  stones.name = 'woodland-bank-stones';
  let count = 0;
  for (let i = 0; i < 260; i++) {
    const x = -98 + (i * 196) / 259 + (r() - 0.5) * 0.24,
      side = i % 2 ? -1 : 1;
    if (Math.abs(x - bridgeX) < 1.0) continue;
    const z = center(x) + side * (waterWidth(x) + 0.14 + r() * 0.24),
      size = 0.13 + r() * 0.22;
    dummy.position.set(x, size * 0.35, z);
    dummy.scale.set(size * (1.1 + r() * 0.5), size * 0.65, size);
    dummy.rotation.set(0, r() * 6, 0);
    dummy.updateMatrix();
    stones.setMatrixAt(count, dummy.matrix);
    stones.setColorAt(count++, new THREE.Color(i % 5 ? 0x777e70 : 0x657947));
  }
  // Small stones form discontinuous clusters along the part visible from the clearing.
  for (let i = 0; i < 180; i++) {
    const x = (r() - 0.5) * 34,
      side = i % 2 ? 1 : -1;
    if (Math.abs(x - bridgeX) < 0.85 || Math.abs(x - 3.2) < 0.43) continue;
    const z = center(x) + side * (waterWidth(x) + 0.315 * r() - 0.055);
    const size = 0.04 + 0.092 * r();
    dummy.position.set(x, size * 0.267, z);
    dummy.scale.set(size * (0.83 + r()), size * 0.58, size * 0.86);
    dummy.rotation.set(0, 6 * r(), 0);
    dummy.updateMatrix();
    stones.setMatrixAt(count, dummy.matrix);
    stones.setColorAt(count++, new THREE.Color(i % 3 ? 0x847765 : 0x5c613c));
  }
  stones.count = count;
  stones.receiveShadow = true;
  envGroup.add(stones);
  // Stepping stones downstream from the bridge.
  const steppingStone = std({ color: 0x827665, roughness: 0.68 });
  for (let i = 0; i < 5; i++) {
    const x = 3.2 + Math.sin(i) * 0.17,
      z = center(x) - 0.9 + i * 0.45;
    addM(stoneGeometry(THREE, 0.257, i, 4), steppingStone, x, 0.052, z, {
      cast: false,
      recv: true,
      s: [1.19, 0.4, 0.78],
      ry: i,
    });
  }
  const grain = ctex(512, 128, (ctx, w, h) => {
    const random = rng(587);
    ctx.fillStyle = '#714d35';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 520; i++) {
      const x = random() * w,
        y = random() * h;
      ctx.strokeStyle = i % 3 ? 'rgba(26,12,8,.12)' : 'rgba(255,230,197,.21)';
      ctx.lineWidth = 0.25 + random() * 1.08;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + 66, y + 2, x + 121, y - 3, x + 172, y + random() * 3);
      ctx.stroke();
    }
  });
  const timber = std({ map: grain, bumpMap: grain, bumpScale: 0.002, roughness: 0.82 }),
    bridgeZ = center(bridgeX);
  const arch = (t) => 0.12 + Math.sin(t * Math.PI) * 0.35;
  // The entire bridge is two draws, including the arch and sloping handrails.
  const boards = new THREE.InstancedMesh(new THREE.BoxGeometry(), timber, 29);
  const rails = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 7), timber, 12);
  boards.name = 'forest-bridge';
  rails.name = 'forest-bridge-rails';
  boards.receiveShadow = true;
  envGroup.add(boards, rails);
  let plank = 0,
    rail = 0;
  for (let i = 0; i < 15; i++) {
    const t = i / 14;
    dummy.position.set(bridgeX, arch(t), bridgeZ - 1.5 + 3 * t);
    dummy.rotation.set(-Math.atan(((0.35 * Math.PI) / 3) * Math.cos(t * Math.PI)), 0, 0);
    dummy.scale.set(1.4, 0.09, 0.211);
    dummy.updateMatrix();
    boards.setMatrixAt(plank++, dummy.matrix);
  }
  const up = new THREE.Vector3(0, 1, 0);
  for (const dx of [-0.66, 0.66]) {
    for (let i = 0; i <= 6; i++) {
      const t = i / 6,
        z = bridgeZ - 1.5 + 3 * t;
      dummy.position.set(bridgeX + dx, arch(t) + 0.3, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.07, 0.65, 0.07);
      dummy.updateMatrix();
      boards.setMatrixAt(plank++, dummy.matrix);
      if (i === 6) continue;
      const direction = new THREE.Vector3(0, arch((i + 1) / 6) - arch(t), 0.5);
      dummy.position.y += 0.32;
      dummy.position.addScaledVector(direction, 0.5);
      dummy.scale.set(1, direction.length(), 1);
      dummy.quaternion.setFromUnitVectors(up, direction.normalize());
      dummy.updateMatrix();
      rails.setMatrixAt(rail++, dummy.matrix);
    }
  }
  // A low stone lantern at the near bank marks the bridge approach.
  stoneLanterns(THREE, envGroup, [[-6.65, 0, bridgeZ + 1.6]], 'forest-lantern');
  return (dt) => {
    water.uniforms.clock.value += dt;
    water.map.offset.x = (water.map.offset.x - dt * 0.06 + 1) % 1;
  };
}
