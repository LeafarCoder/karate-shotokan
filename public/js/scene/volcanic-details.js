import { stoneGeometry } from './scenic-materials.js';
import { lavaChannelGeometry } from './volcanic-lava.js';
import { volcanicNoise } from './volcanic-landscape.js';

// A straight spillway cut into the same height field as the mountain.
// Coordinates are metres along the fall line and across its two banks.
export const VOLCANIC_CRATER = { x: -2.8, z: -7.2, radius: 4.1, level: 0.43 };
const crater = VOLCANIC_CRATER;
export const fallX = -0.48,
  fallZ = Math.sqrt(1 - fallX * fallX);
const halfWidth = 1.19;
const lip = crater.radius + 0.08;
// Carry the flow and its banks beneath the far side of the valley.
const length = 56;
// Thirty degrees below horizontal. The banks and molten surface use
// exactly the same grade, including under the broken edges of the crust.
const grade = Math.tan(Math.PI / 6);
export const fallHeight = (run) => crater.level - Math.max(0, run) * grade;
const bankWidth = (run) =>
  halfWidth * (1 + 0.085 * Math.sin(run * 1.35) + 0.038 * Math.sin(run * 4.4));

// Each outlet follows a separate fault. Distances along and across the
// channel are in metres so changes in width stay local on the radial mesh.
const outlets = [
  { angle: 2.8, length: 39, width: 0.89, seed: 8 },
  { angle: -0.68, length: 42, width: 0.67, seed: 17 },
  { angle: 0.39, length: 46, width: 0.78, seed: 32 },
  { angle: -1.6, length: 40, width: 1.06, seed: 49 },
];

function section({ angle, width, seed }, radius) {
  const run = Math.max(0, radius - crater.radius);
  const noise = (rate, offset) => volcanicNoise(run * rate + 0.3, seed + offset) - 0.5;
  const shift =
    Math.min(1, run / 4) * (2.2 * noise(0.17, 0) + 0.71 * noise(0.53, 1)) + 0.19 * noise(1.44, 2);
  const spread = width * (1 + 0.56 * noise(0.32, 3) + 0.21 * noise(1.28, 4));
  // Keep the distant channel wider than the angular spacing of the terrain.
  const bank = (side) =>
    Math.max(0.48, radius * 0.021, spread + 0.29 * noise(0.84, side) + 0.13 * noise(3.4, side + 1));
  return {
    angle: angle + shift / radius,
    left: bank(5),
    right: bank(7),
    level: crater.level - 0.92 * run + 0.86 * (1 - Math.exp(-run * 0.6)) - 0.012 * run * run,
  };
}

function outletAt(radius, angle) {
  if (radius < crater.radius - 0.35) return null;
  for (const outlet of outlets) {
    if (radius > crater.radius + outlet.length + 2) continue;
    const delta =
      Math.atan2(Math.sin(angle - outlet.angle), Math.cos(angle - outlet.angle)) * radius;
    if (Math.abs(delta) > 5) continue;
    const sample = section(outlet, radius);
    const side = delta - (sample.angle - outlet.angle) * radius;
    const edge = Math.abs(side) - (side < 0 ? sample.left : sample.right);
    if (edge < 1.22) return { edge, level: sample.level };
  }
  return null;
}

export function outletBed(radius, angle, height) {
  const cut = outletAt(radius, angle);
  if (!cut) return height;
  const ledge = smooth((cut.edge + 0.18) / 0.42);
  const blend = smooth((1.22 - cut.edge) / 0.98);
  const bed = cut.level - 0.17 + ledge * (0.32 + 0.17 * volcanicNoise(radius * 2, angle * 9));
  return height + (bed - height) * blend;
}

const smooth = (value) => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
};

function acrossRiver(x, z) {
  return Math.abs((x - crater.x) * fallZ - (z - crater.z) * fallX);
}

export function bankDistance(x, z) {
  const run = (x - crater.x) * fallX + (z - crater.z) * fallZ - lip;
  const edge = run > -0.5 ? acrossRiver(x, z) - bankWidth(run) : Infinity;
  const dx = x - crater.x,
    dz = z - crater.z;
  const cut = outletAt(Math.hypot(dx, dz), Math.atan2(dz, dx));
  return Math.min(edge, cut?.edge ?? Infinity);
}

export function inSpillway(x, z, margin = 0) {
  return bankDistance(x, z) < margin;
}

export function riverBankHeight(x, z, original) {
  const run = (x - crater.x) * fallX + (z - crater.z) * fallZ - lip;
  if (run < -0.7 || run > length + 4) return original;
  const edge = acrossRiver(x, z) - bankWidth(run);
  if (edge > 1.5) return original;
  const t = Math.min(1, (1.5 - edge) / 1.23, (run + 0.7) * 3, (length + 4 - run) * 0.25);
  // Allow the lava edges to sink into the rock. Keep the near bank low
  // enough to see the drop from the practice platform.
  const ledge = Math.min(1, Math.max(0, (edge + 0.23) * 2));
  const bed = fallHeight(run) - 0.14 + ledge * (0.34 + 0.09 * Math.sin(7 * run));
  return original + (bed - original) * t * t * (3 - 2 * t);
}

export function createVolcanicDetails({ THREE, envGroup, std, addM, random, heightAt, lava }) {
  const rock = std({ color: 0x252321, roughness: 1, flatShading: true, side: THREE.DoubleSide });
  const point = (run) =>
    new THREE.Vector3(
      crater.x + fallX * (lip + run),
      fallHeight(run),
      crater.z + fallZ * (lip + run),
    );
  for (const outlet of outlets) {
    const geometry = lavaChannelGeometry(THREE, 220, (t) => {
      const radius = crater.radius - 0.24 + t ** 1.42 * outlet.length;
      const { angle, level, left, right } = section(outlet, radius);
      return [-left, 0, right].map((offset) => {
        const a = angle + offset / radius;
        return [
          crater.x + Math.cos(a) * radius,
          level - (offset ? 0.018 : 0),
          crater.z + Math.sin(a) * radius,
        ];
      });
    });
    addM(geometry, lava, 0, 0, 0, { cast: false }).name = 'lava-stream';
  }
  const channel = lavaChannelGeometry(THREE, 360, (t) => {
    const run = -0.45 + t * (length + 0.45);
    const { x, y, z } = point(run);
    const width = bankWidth(run);
    return [-width, 0, width].map((offset) => [
      x - fallZ * offset,
      y - (offset ? 0.018 : 0),
      z + fallX * offset,
    ]);
  });
  const river = addM(channel, lava, 0, 0, 0, { cast: false });
  river.name = 'lava-stream';
  river.userData.nearbyRiver = true;

  // Shared geometry makes a dense, uneven scree field cheap on phone GPUs.
  const stones = new THREE.InstancedMesh(stoneGeometry(THREE, 1, 7, 2), rock, 220);
  stones.name = 'volcanic-scree';
  const columns = new THREE.InstancedMesh(
    stoneGeometry(THREE, 1, 15, 1).scale(0.32, 0.89, 0.34),
    std({ color: 0x49453e, roughness: 1, flatShading: true }),
    56,
  );
  columns.name = 'basalt-columns';
  const dummy = new THREE.Object3D();
  let count = 0;
  const perimeterStart = stones.count - 46;
  for (let i = 0; i < 500 && count < perimeterStart; i++) {
    const angle = random() * Math.PI * 2,
      radius = 5 + random() * 25;
    const x = Math.cos(angle) * radius,
      z = Math.sin(angle) * radius;
    if (
      radius < 6.8 ||
      (Math.abs(x) < 3.5 && z > -4 && z < 4.6) ||
      Math.hypot(x + 2.8, z + 7.2) < 5
    )
      continue;
    const y = heightAt(x, z);
    // Leave the molten channel visible between its irregular banks.
    if (inSpillway(x, z, 0.85)) continue;
    const size = 0.15 + random() * 0.8;
    dummy.position.set(x, y - size * 0.08, z);
    dummy.rotation.set(random(), random() * 6, random());
    dummy.scale.set(size * (1 + random()), size * (0.6 + random()), size);
    dummy.updateMatrix();
    stones.setMatrixAt(count++, dummy.matrix);
  }
  // Sink small clusters of broken basalt into the sloping perimeter.
  // Reserve the inner shelf for footwork, including the long rear steps.
  for (let i = 0; i < 120 && count < stones.count; i++) {
    const a = 2.4 * Math.floor(i / 5) + 0.22 * (random() - 0.5);
    const r = 3.12 + random() * 1.85;
    const x = -0.22 + Math.cos(a) * r,
      z = 0.85 + Math.sin(a) * r * 1.35;
    const y = heightAt(x, z);
    if (
      y > -0.065 ||
      y < -0.84 ||
      inSpillway(x, z, 0.63) ||
      Math.hypot(x - crater.x, z - crater.z) < 4.8
    )
      continue;
    const size = 0.12 + 0.34 * random();
    dummy.position.set(x, y - 0.07, z);
    dummy.rotation.set(random(), a, random());
    dummy.scale.set(size * 1.5, size * 0.72, size);
    dummy.updateMatrix();
    stones.setMatrixAt(count++, dummy.matrix);
  }
  stones.count = count;
  envGroup.add(stones);
  const outcrops = [
    [-9.6, 1],
    [6.8, 2],
    [-8.3, -2],
    [6, 6],
    [9, 9],
    [-14.3, 9],
    [7, -10],
  ];
  for (let i = 0; i < columns.count; i++) {
    const [anchorX, anchorZ] = outcrops[Math.floor(i / 8)];
    const x = anchorX + (random() - 0.5) * 0.7,
      z = anchorZ + (random() - 0.5) * 1.3;
    // Low outcrops on the outer slopes preserve sightlines in every camera view.
    const height = 0.45 + random() * 0.6;
    dummy.position.set(x, heightAt(x, z) + height * 0.22, z);
    dummy.rotation.set(0, random(), 0.12 * (random() - 0.5));
    dummy.scale.set(0.7 + random(), height, 0.7 + random());
    dummy.updateMatrix();
    columns.setMatrixAt(i, dummy.matrix);
  }
  envGroup.add(columns);

  // Broken clinker gathers on the crater lip, with the outlets and kata shoulder clear.
  const clinker = new THREE.InstancedMesh(stoneGeometry(THREE, 1, 7, 2), rock, 180);
  clinker.name = 'volcanic-crater-clinker';
  let clinkerCount = 0;
  // Partially submerged blocks break up both edges of the cascade.
  for (let i = 0; i < 78; i++) {
    const run = random() ** 1.5 * 8.6;
    const bank = (i % 2 ? 1 : -1) * (bankWidth(run) + 0.1 + random() * 0.23);
    const size = 0.064 + random() * 0.2;
    const { x, z } = point(run);
    dummy.position.set(x + fallZ * bank, fallHeight(run) + size * 0.25, z - fallX * bank);
    dummy.rotation.set(random(), random() * 6, random());
    dummy.scale.set(size, size * 0.85, size * 1.25);
    dummy.updateMatrix();
    clinker.setMatrixAt(clinkerCount++, dummy.matrix);
  }
  for (let i = 0; i < 400 && clinkerCount < clinker.count; i++) {
    const angle = random() * Math.PI * 2,
      radius = 4.68 + random() * 1.32;
    const x = -2.8 + Math.cos(angle) * radius,
      z = -7.2 + Math.sin(angle) * radius;
    const y = heightAt(x, z);
    if (Math.hypot(x, z) < 6 || inSpillway(x, z, 0.23) || y < crater.level - 0.1) continue;
    const size = 0.07 + random() * 0.23;
    dummy.position.set(x, y - size * 0.25, z);
    dummy.rotation.set(random(), angle, random());
    dummy.scale.set(size * (1 + random()), size * 0.7, size);
    dummy.updateMatrix();
    clinker.setMatrixAt(clinkerCount++, dummy.matrix);
  }
  clinker.count = clinkerCount;
  envGroup.add(clinker);

  const hot = new THREE.MeshBasicMaterial({ color: 0xf46d26 });
  for (let i = 0; i < 16; i++) {
    const angle = random() * Math.PI * 2,
      distance = 7 + random() * 17;
    const x = Math.cos(angle) * distance,
      z = Math.sin(angle) * distance;
    if (Math.hypot(x + 2.8, z + 7.2) < 5 || (Math.abs(x) < 3.5 && z < 4.6 && z > -4)) continue;
    if (inSpillway(x, z, 1)) continue;
    const points = [];
    for (let j = 0; j < 5; j++) {
      const px = x + j * 0.16,
        pz = z + Math.sin(j * 1.7 + i) * 0.25;
      points.push(new THREE.Vector3(px, heightAt(px, pz) + 0.05, pz));
    }
    const mesh = addM(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 12, 0.025, 3, false),
      hot,
      0,
      0,
      0,
      { cast: false },
    );
    mesh.name = 'volcanic-fissure';
  }
}
