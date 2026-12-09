const smooth = (a, b, value) => {
  const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function noise(x, z, seed) {
  const hash = (a, b) => {
    const n = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const ix = Math.floor(x),
    iz = Math.floor(z),
    fx = smooth(0, 1, x - ix),
    fz = smooth(0, 1, z - iz);
  return (
    (hash(ix, iz) * (1 - fx) + hash(ix + 1, iz) * fx) * (1 - fz) +
    (hash(ix, iz + 1) * (1 - fx) + hash(ix + 1, iz + 1) * fx) * fz
  );
}

// A continuous height field has several offset summits and branching ridges.
// Rock and snow share the same surface, avoiding overlapping snow caps.
export function winterMountainGeometry(THREE, { width, depth, height, seed }) {
  const geometry = new THREE.PlaneGeometry(width, depth, 52, 36);
  geometry.rotateX(-Math.PI / 2);
  const points = geometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = (points.getX(i) / width) * 2,
      z = (points.getZ(i) / depth) * 2;
    const warp = (noise(x * 3, z * 3, seed) - 0.5) * 0.2;
    const spine = 0.16 * Math.sin(x * 3.1 + seed) + 0.12 * Math.sin(x * 7.4 + seed * 0.7);
    const ridge = Math.exp(-(((z - spine + warp) / 0.38) ** 2));
    const peaks = 0.6 + 0.23 * Math.sin(x * 4.6 + seed) + 0.07 * Math.sin(x * 10.2 + seed * 2);
    const shoulder = Math.exp(-(((z + 0.3) / 0.65) ** 2)) * 0.28;
    const detail =
      (noise(x * 12, z * 10, seed) - 0.5) * 0.075 + (noise(x * 26, z * 23, seed) - 0.5) * 0.025;
    const edge = (1 - smooth(0.65, 1, Math.abs(x))) * (1 - smooth(0.65, 1, Math.abs(z)));
    points.setY(i, Math.max(0, ridge * peaks + shoulder + detail) * height * edge - 0.3);
  }
  geometry.computeVertexNormals();
  const normals = geometry.attributes.normal,
    colors = [];
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      z = points.getZ(i),
      y = points.getY(i);
    const drift = noise(x * 0.13, z * 0.13, seed);
    const snow =
      smooth(height * 0.12, height * 0.31, y + drift * height * 0.1) *
      smooth(0.36, 0.78, normals.getY(i));
    const rock = new THREE.Color(0x788b9d).multiplyScalar(
      0.85 + noise(x * 0.5, y * 0.8, seed) * 0.2,
    );
    const white = new THREE.Color(0xe4edf4);
    rock.lerp(white, snow);
    colors.push(rock.r, rock.g, rock.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}
