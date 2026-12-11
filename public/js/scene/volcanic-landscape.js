import { volcanicRockMaterial } from './volcanic-rock.js';

export function volcanicNoise(x, z) {
  const hash = (a, b) => {
    const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const ix = Math.floor(x),
    iz = Math.floor(z);
  let fx = x - ix,
    fz = z - iz;
  fx = fx * fx * (3 - 2 * fx);
  fz = fz * fz * (3 - 2 * fz);
  return (
    (hash(ix, iz) * (1 - fx) + hash(ix + 1, iz) * fx) * (1 - fz) +
    (hash(ix, iz + 1) * (1 - fx) + hash(ix + 1, iz + 1) * fx) * fz
  );
}

// Connected, eroded caldera walls in three depths; no isolated cone primitives.
export function createVolcanicLandscape({ THREE, addM, std }) {
  const material = volcanicRockMaterial(THREE, std, {
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  for (let layer = 0; layer < 3; layer++) {
    const positions = [],
      colors = [],
      indices = [];
    const sectors = 256,
      rings = 30;
    const radius = 57 + layer * 37,
      width = 25 + layer * 6;
    const color = new THREE.Color();
    for (let ring = 0; ring <= rings; ring++) {
      const across = ring / rings;
      for (let i = 0; i <= sectors; i++) {
        const angle = (i / sectors) * Math.PI * 2;
        const warpedRadius =
          radius + Math.sin(angle * 3 + layer) * 7 + Math.sin(angle * 7 - layer) * 3;
        const distance = warpedRadius + (across * 2 - 1) * width;
        const x = Math.cos(angle) * distance,
          z = Math.sin(angle) * distance;
        const broad = volcanicNoise(Math.cos(angle) * 4.5 + layer * 11, Math.sin(angle) * 4.5);
        const spine = 0.48 + Math.sin(angle * 5 + layer) * 0.07;
        const ridge = Math.exp(-(((across - spine) / 0.25) ** 2));
        const gullies = Math.abs(Math.sin(angle * 31 + across * 9 + broad * 5));
        const erosion =
          volcanicNoise(x * 0.14, z * 0.14) * 4 +
          volcanicNoise(x * 0.43, z * 0.43) * 1.8 +
          gullies * 1.3 * ridge;
        const height = -48 - layer * 5 + ridge * (35 + broad * 27 + layer * 12) - erosion;
        positions.push(x, height, z);
        const mineral = volcanicNoise(x * 0.085, z * 0.085);
        color.set(0x302e30).lerp(new THREE.Color(0x696159), mineral * 0.65);
        color.multiplyScalar(0.72 + across * 0.24 + gullies * 0.07);
        colors.push(color.r, color.g, color.b);
        if (ring < rings && i < sectors) {
          const a = ring * (sectors + 1) + i,
            b = a + sectors + 1;
          indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    addM(geometry, material, 0, 0, 0, {
      cast: false,
      recv: true,
    }).name = 'volcanic-caldera-ridge';
  }
}
