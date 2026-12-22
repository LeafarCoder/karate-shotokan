// Bake the small facial features into one vertex-coloured mesh. Coordinates
// are in the same rest pose as the skull, before the head starts tracking.
export function addFace(THREE, head, std) {
  const vertices = [],
    colors = [],
    indices = [];
  const sphere = new THREE.SphereGeometry(1, 12, 8);
  const point = new THREE.Vector3();
  function part(color, x, y, z, rx, ry, rz, yaw = 0, tilt = 0, shape) {
    const start = vertices.length / 3;
    const tint = new THREE.Color(color);
    const rotation = new THREE.Euler(0, yaw, tilt, 'YZX');
    for (let i = 0; i < sphere.attributes.position.count; i++) {
      point.fromBufferAttribute(sphere.attributes.position, i);
      if (shape) shape(point);
      point.set(point.x * rx, point.y * ry, point.z * rz).applyEuler(rotation);
      vertices.push(x + point.x - head.position.x, y + point.y - head.position.y, z + point.z);
      colors.push(tint.r, tint.g, tint.b);
    }
    for (const index of sphere.index.array) indices.push(index + start);
  }

  // Shallow ear cup recessed in the ruff. The inner fold darkens into
  // the canal, and the back of the rim disappears beneath the coat.
  function ear(side) {
    const rings = [
      // radius, forward offset, brightness
      [0.01, 0.016, 0.085],
      [0.3, 0.022, 0.25],
      [0.55, 0.033, 0.64],
      [0.78, 0.045, 0.84],
      [0.96, 0.037, 0.94],
      [1, 0.018, 0.88],
      [0.94, -0.014, 0.83],
      [0.64, -0.038, 0.78],
      [0.01, -0.049, 0.77],
    ];
    const sides = 24;
    for (const [i, [radius, depth, tone]] of rings.entries()) {
      const start = vertices.length / 3;
      for (let j = 0; j < sides; j++) {
        const angle = (2 * Math.PI * j) / sides;
        const up = radius * Math.cos(angle) * (1 + 0.036 * Math.cos(angle * 7));
        const across = radius * Math.sin(angle) * side;
        const y = 0.052 * up - 0.015 * across;
        const z = 0.043 * across + 0.021 * up;
        vertices.push(
          -1.455 + 0.44 * z - 0.9 * depth - head.position.x,
          1.273 + y - head.position.y,
          side * (0.211 + 0.9 * z + 0.44 * depth),
        );
        const shade = tone * (0.94 + 0.06 * Math.cos(angle * 9 + i));
        colors.push(shade, shade * 0.949, shade * 0.828);
        if (!i) continue;
        const a = start - sides + j,
          b = start - sides + ((j + 1) % sides);
        indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
  }

  part(0x16161a, -2.002, 0.959, 0, 0.061, 0.059, 0.074, 0, 0, (p) => {
    p.z *= 1 + 0.32 * p.y;
    p.y = Math.min(0.86, p.y - 0.24 * Math.abs(p.z));
    p.x -= 0.13 * p.y;
  });
  part(0x231e21, -2.012, 0.914, 0, 0.014, 0.025, 0.032);
  for (const s of [-1, 1]) {
    ear(s);
    part(0x010102, -2.05, 0.96, s * 0.039, 0.012, 0.011, 0.024, s * 0.55, -0.26);
    // Dark almond-shaped lids set inside the scooped bridge of the nose.
    part(0x413b32, -1.741, 1.177, s * 0.11, 0.041, 0.02, 0.012, -s * 0.76, 0.14);
    part(0x171413, -1.746, 1.177, s * 0.115, 0.029, 0.016, 0.012, -s * 0.76, 0.14);
    part(0x060609, -1.749, 1.176, s * 0.117, 0.016, 0.013, 0.012, -s * 0.76);
    part(0xede8da, -1.76, 1.18, s * 0.121, 0.0027, 0.0027, 0.0027);
  }
  sphere.dispose();
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  head.add(new THREE.Mesh(geometry, std({ vertexColors: true, roughness: 0.72 })));
}
