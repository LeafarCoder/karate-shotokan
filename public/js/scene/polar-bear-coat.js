// Sections from muzzle to rump: longitudinal position, lower and upper
// contour, half width. The back rises gently from the shoulder to a
// broad high point over the hips, even with the neck fully lowered.
const profile = [
  [-2.02, 0.905, 0.99, 0.056],
  [-1.988, 0.84, 1.044, 0.093],
  [-1.933, 0.812, 1.086, 0.11],
  [-1.862, 0.827, 1.135, 0.12],
  [-1.795, 0.856, 1.185, 0.131],
  [-1.726, 0.871, 1.263, 0.17],
  [-1.642, 0.854, 1.323, 0.227],
  [-1.525, 0.825, 1.368, 0.272],
  [-1.386, 0.798, 1.375, 0.287],
  [-1.205, 0.772, 1.358, 0.296],
  [-1.04, 0.699, 1.363, 0.341],
  [-0.85, 0.586, 1.376, 0.383],
  [-0.657, 0.518, 1.392, 0.41],
  [-0.414, 0.489, 1.402, 0.425],
  [-0.116, 0.435, 1.428, 0.444],
  [0.185, 0.408, 1.462, 0.463],
  [0.42, 0.436, 1.477, 0.471],
  [0.653, 0.485, 1.462, 0.457],
  [0.856, 0.551, 1.409, 0.41],
  [1.029, 0.651, 1.305, 0.318],
  [1.12, 0.777, 1.151, 0.188],
  [1.157, 0.882, 1.037, 0.072],
  [1.162, 0.939, 0.978, 0.018],
];

// Depth below the shoulder/hip, front and back edges, half width.
// The heel fans into the toes in the same skin, without a separate paw cap.
const foreleg = [
  [-0.285, -0.052, 0.08, 0.041],
  [-0.199, -0.181, 0.202, 0.11],
  [0.028, -0.247, 0.249, 0.17],
  [0.235, -0.225, 0.289, 0.207],
  [0.414, -0.153, 0.292, 0.191],
  [0.54, -0.152, 0.249, 0.177],
  [0.704, -0.17, 0.179, 0.157],
  [0.79, -0.172, 0.142, 0.152],
];
const hindleg = [
  [-0.321, -0.08, 0.058, 0.042],
  [-0.248, -0.232, 0.244, 0.134],
  [0.008, -0.32, 0.308, 0.21],
  [0.219, -0.368, 0.265, 0.223],
  [0.392, -0.355, 0.204, 0.21],
  [0.535, -0.276, 0.179, 0.185],
  [0.665, -0.184, 0.199, 0.168],
  [0.727, -0.16, 0.18, 0.152],
  [0.792, -0.161, 0.161, 0.15],
];
const toes = [
  [0.839, -0.208, 0.147, 0.16],
  [0.89, -0.269, 0.144, 0.17],
  [0.943, -0.271, 0.133, 0.161],
  [0.976, -0.238, 0.099, 0.136],
  [0.98, -0.17, 0.013, 0.081],
];

export function coatGeometry(THREE, limb) {
  const sections = limb ? [...(limb === 'front' ? foreleg : hindleg), ...toes] : profile;
  const vertices = [],
    colors = [],
    indices = [];
  const sides = limb ? 24 : 32;
  const steps = limb ? 2 : 4;
  const last = (sections.length - 1) * steps;
  const smooth = THREE.MathUtils.smoothstep;
  for (let i = 0; i <= last; i++) {
    const j = Math.floor(i / steps),
      u = i / steps - j;
    const at = (k) => sections[Math.max(0, Math.min(sections.length - 1, j + k))];
    const [axis, low, high, radius] = at(0).map((b, k) => {
      const a = at(-1)[k],
        c = at(1)[k],
        d = at(2)[k];
      return b + u * 0.5 * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * b - a - 3 * c + d)));
    });
    for (let n = 0; n < sides; n++) {
      const angle = (n * 2 * Math.PI) / sides;
      const t = Math.cos(angle);
      let z = radius * Math.sin(angle) * (1 - 0.065 * t);
      let h = (low + high + t * (high - low)) * 0.5;
      let shade;
      if (limb) {
        const toe = smooth(-h, 0.145, 0.249);
        const groove = Math.abs(Math.cos(z * 59)) ** 6 * toe;
        vertices.push(h + groove * 0.017, -axis - 0.014 * groove, z);
        shade =
          0.91 - 0.13 * smooth(axis, 0.04, 0.68) - 0.16 * smooth(axis, 0.89, 0.98) - 0.32 * groove;
      } else {
        const skull = smooth(axis, -1.89, -1.58) * (1 - smooth(axis, -1.52, -1.27));
        const muzzle = 1 - smooth(axis, -1.86, -1.72);
        // Flatten the crown and jaw. Pinch the bridge between the eyes
        // and give the lower cheeks and whisker pads more volume.
        z *= 1 + skull * (0.06 * t * t - 0.11 * t) + muzzle * (0.18 * t * t - 0.12 * t);
        h += skull * 0.021 * t * (1 - t * t);
        const socket = Math.exp(-(((axis + 1.728) / 0.063) ** 2 + ((h - 1.177) / 0.043) ** 2));
        z *= 1 - 0.092 * socket;
        const lip =
          Math.exp(-(((h - 0.882 - 0.185 * (axis + 2)) / 0.023) ** 2)) *
          (1 - smooth(axis, -1.945, -1.831));
        z *= 1 - 0.057 * lip * muzzle;
        const trunk = smooth(axis, -1.27, -0.67);
        z *= 1 + trunk * (0.19 * t * t + 0.085 * t);
        const flank = Math.sin(17 * axis + 3 * t) + 0.5 * Math.sin(27 * axis - 4 * t);
        z *= 1 + trunk * 0.014 * flank;
        vertices.push(axis, h, z);
        shade =
          0.9 + 0.105 * t + 0.023 * trunk * flank - 0.22 * muzzle - 0.085 * skull * (1 - t * t);
        // Dark skin and shorter fur around the lips and eyes.
        shade -= muzzle * (0.285 * lip + 0.07 * (1 - t * t));
        shade -= 0.265 * (1 - smooth(axis, -2.015, -1.865)) * (1 - smooth(h, 0.95, 1.052));
        shade -= 0.32 * socket;
        shade -= 0.18 * Math.exp(-(((axis + 1.7) / 0.087) ** 2 + ((h - 1.19) / 0.05) ** 2));
      }
      colors.push(shade, shade * 0.962, shade * (limb ? 0.846 : 0.86 + 0.042 * t));
      if (i < last) {
        const a = i * sides + n,
          b = i * sides + ((n + 1) % sides);
        indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
  }
  for (let n = 1; n < sides - 1; n++) {
    const r = last * sides;
    indices.push(0, n + 1, n, r, r + n, r + n + 1);
  }
  if (limb) {
    // Short, curved claw tips emerge from each toe. Keep them within the
    // paw's rigid skin region, including when the wrist rolls forward.
    for (let toe = -2; toe <= 2; toe++) {
      const start = vertices.length / 3;
      const front = -0.27 + 0.015 * toe * toe;
      for (let ring = 0; ring <= 3; ring++) {
        const u = ring / 3;
        const radius = 0.013 * (1 - 0.91 * u * u);
        for (let j = 0; j < 6; j++) {
          const angle = (j * Math.PI) / 3;
          vertices.push(
            front + 0.027 - 0.053 * u,
            -0.924 - 0.032 * u * u + radius * Math.cos(angle),
            toe * (0.049 + 0.003 * u) + radius * Math.sin(angle),
          );
          colors.push(0.112, 0.09, 0.078);
          if (ring === 3) continue;
          const a = start + ring * 6 + j,
            b = start + ring * 6 + ((j + 1) % 6);
          indices.push(a, a + 6, b, b, a + 6, b + 6);
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  addTufts(THREE, geo, limb);
  const position = geo.attributes.position;
  const uv = [];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    const bend = 0.012 * Math.sin(13 * y + 7 * x) + 0.008 * Math.cos(23 * x + 11 * z);
    if (limb) {
      const root = smooth(y, -0.5, 0.2);
      uv.push(
        -1.6 * y + root * x,
        2.8 * (x + (0.27 + 0.67 * root) * y + 0.33 * Math.abs(z) + bend),
      );
    } else uv.push(1.48 * (x - y), 2.65 * (y + 1.08 * x + 0.45 * Math.abs(z) + bend));
  }
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geo;
}

// Lay tapered locks along the surface. They share the coat's draw call
// and skin weights. Only the longer fringe breaks the silhouette.
function addTufts(THREE, geo, limb) {
  const p = geo.attributes.position,
    n = geo.attributes.normal,
    color = geo.attributes.color;
  const indices = Array.from(geo.index.array);
  const vertices = Array.from(p.array),
    normals = Array.from(n.array),
    colors = Array.from(color.array);
  const normal = new THREE.Vector3(),
    flow = new THREE.Vector3(),
    cross = new THREE.Vector3();
  let seed = 437;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < geo.index.count; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2];
    if (limb && p.getY(a) < -0.83) continue;
    const count = limb ? 2 : p.getX(a) < -1.73 ? 1 : 3;
    for (let k = 0; k < count; k++) {
      const u = Math.sqrt(random()),
        w = random() * u;
      const mix = (attr, j) =>
        attr.array[3 * a + j] * (1 - u) +
        attr.array[3 * b + j] * (u - w) +
        attr.array[3 * c + j] * w;
      const x = mix(p, 0),
        y = mix(p, 1),
        z = mix(p, 2);
      normal.set(mix(n, 0), mix(n, 1), mix(n, 2)).normalize();
      const long = limb ? 0.066 : x < -1.74 ? 0.012 : x < -1.32 ? 0.05 : 0.067 - 0.028 * normal.y;
      const length = long * (0.45 + 0.85 * random());
      const wave = Math.sin(18 * x + 7 * y + 12 * z) + 0.5 * Math.sin(36 * x + 19 * z - 15 * y);
      flow.set(
        (limb ? 0.12 : 0.49) + 0.23 * wave,
        -0.99 + 0.15 * Math.sin(21 * x),
        random() * 0.32 - 0.16,
      );
      flow.addScaledVector(normal, 0.34 + 0.099 * wave - flow.dot(normal)).normalize();
      cross
        .crossVectors(flow, normal)
        .normalize()
        .multiplyScalar(0.001 + length * 0.069);
      const start = vertices.length / 3;
      vertices.push(
        x - cross.x,
        y - cross.y,
        z - cross.z,
        x + cross.x,
        y + cross.y,
        z + cross.z,
        x + length * flow.x,
        y + length * flow.y,
        z + length * flow.z,
      );
      indices.push(start, start + 1, start + 2);
      const shade = 0.795 + 0.243 * random();
      for (let j = 0; j < 3; j++) {
        normals.push(normal.x, normal.y, normal.z);
        const tone = shade * (j === 2 ? 1.17 : 1);
        colors.push(mix(color, 0) * tone, mix(color, 1) * tone, mix(color, 2) * tone);
      }
    }
  }
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
}

// A small, mipmapped undercoat fades into a continuous tone as the bear
// recedes. Stroke direction runs along U. No per-frame texture updates.
export function furTexture(THREE) {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  let seed = 127;
  const noise = new Float32Array(size * size);
  for (let i = 0; i < noise.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    noise[i] = seed / 4294967296 - 0.5;
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      let streak = 0;
      for (let k = 0; k < 11; k++) streak += noise[y * size + ((x + k) % size)];
      const value = THREE.MathUtils.clamp(231 + streak * 21 + noise[i] * 20, 0, 255);
      data[4 * i] = data[4 * i + 1] = data[4 * i + 2] = value;
      data[4 * i + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
