import { battleDroid } from './battle-droid.js';
import { stormtrooper } from './stormtrooper.js';
import { detailGeometry } from './detail-geometry.js';

// Geometry is built once in millimetres. Each moving part has its origin
// at its joint, faces +X and shares one indexed mesh across the entire patrol.
function piece(THREE) {
  const mesh = detailGeometry(THREE);
  // Horizontal sections from bottom to top [height, depth radius, half width,
  // forward offset]. Flatten the flanks to give the shells a machined edge.
  function shell(color, rows, exponent = 0.68, shape, n = 16) {
    const vertices = [],
      indices = [];
    const curve = (v) => Math.sign(v) * Math.abs(v) ** exponent;
    for (const [y, rx, rz, x = 0] of rows) {
      const start = vertices.length / 3;
      for (let j = 0; j < n; j++) {
        const angle = ((j + 0.5) * 2 * Math.PI) / n;
        const u = curve(Math.cos(angle)),
          v = curve(Math.sin(angle));
        if (shape) vertices.push(...shape(x + rx * u, y, rz * v, u, v));
        else vertices.push(x + rx * u, y, rz * v);
        if (start) {
          const a = start + j,
            b = start + ((j + 1) % n);
          indices.push(a - n, a, b, b, b - n, a - n);
        }
      }
    }
    const last = (rows.length - 1) * n;
    for (let i = 1; i < n - 1; i++) indices.push(0, i, i + 1, last, last + i + 1, last + i);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    mesh.add(geometry, color);
  }
  function axle(color, x, y, r, width) {
    mesh.add(new THREE.CylinderGeometry(r, r, width, 12).rotateX(Math.PI / 2), color, x, y, 0);
  }
  function block(color, x, y, z, w, h, d, tilt = 0) {
    mesh.add(new THREE.BoxGeometry(w, h, d).rotateZ(tilt), color, x, y, z);
  }
  return {
    shell,
    axle,
    block,
    add: mesh.add,
    finish: () => mesh.finish().scale(0.001, 0.001, 0.001),
  };
}

export function patrolModels(THREE, robot) {
  const pieces = robot ? battleDroid(THREE, piece) : stormtrooper(THREE, piece);
  return Object.fromEntries(Object.entries(pieces).map(([name, part]) => [name, part.finish()]));
}
