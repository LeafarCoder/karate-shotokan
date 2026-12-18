import { detailGeometry } from './detail-geometry.js';
import { opaqueFoliage } from './woodland.js';

// Position, lean inland, rotation, scale and crown spread. The same locations
// darken the dune under each tree without extending the moving shadow map.
export const pines = [
  [-10, 13, 1.31, -0.95, 1.19, 1.16],
  [12, 16, 0.91, -1.92, 1.35, 0.96],
  [-16, 24, 1.51, -1.2, 1.08, 1.22],
  [18, 30, 0.69, -1.54, 1.36, 0.98],
  [-5, 34, 1.14, -2.16, 1.21, 1.14],
  [44.5, 0.4, 1.62, -1.23, 0.54, 1.05],
  [46.1, 3.8, 1.18, -1.61, 0.71, 1.14],
  [44.2, 6.45, 1.43, -1.21, 0.41, 1.19],
];

// One shared mipmapped spray. Each tuft grows from the end of a twig.
function needles(THREE, random) {
  if (!globalThis.document?.createElementNS) return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  function line(x, y, endX, endY, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(endX, endY);
    ctx.stroke();
  }
  line(128, 256, 128, 50, 5, '#786952');
  for (let i = 0; i < 17; i++) {
    const t = i / 16,
      side = i % 2 ? -1 : 1;
    const y = 243 - 172 * t;
    const tx = 128 + side * (42 + random() * 42) * (1 - t ** 3),
      ty = y - 28 - 18 * random();
    line(128, y, tx, ty, 3, '#675c42');
    for (let j = 0; j < 4; j++) {
      const x = tx + (random() - 0.5) * 35,
        h = ty + (random() - 0.5) * 29;
      line(tx, ty, x, h, 2, '#817955');
      for (let k = 0; k < 29; k++) {
        const a = side * 0.51 + 2.86 * (random() - 0.5),
          r = 9 + random() * 27;
        line(
          x,
          h,
          x + r * Math.sin(a),
          h - r * Math.cos(a),
          1 + random() * 1.42,
          ['#567654', '#91aa72', '#698b50', '#365940', '#628a68'][k % 5],
        );
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

// Neighbouring spans share an entire ring of vertices, even at the crooks.
// Parallel transport keeps the cross section and bark grain aligned around bends.
function timber(THREE, batch, points, start, end, segments, sides) {
  const curve = new THREE.CatmullRomCurve3(points);
  const tube = new THREE.TubeGeometry(curve, segments, 1, sides, false);
  const { position, uv } = tube.attributes;
  const length = curve.getLength(),
    p = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments,
      center = curve.getPointAt(t);
    const radius = end + (start - end) * (1 - t) ** 0.87;
    for (let j = 0; j <= sides; j++) {
      const index = i * (sides + 1) + j,
        a = (j * 2 * Math.PI) / sides;
      const ridge = 1 + 0.059 * Math.cos(3 * a + 1.9 * t) + 0.024 * Math.sin(5 * a - t);
      const flare = sides > 7 ? 0.42 * (1 - t) ** 11 : 0;
      p.fromBufferAttribute(position, index)
        .sub(center)
        .multiplyScalar(radius * (ridge + flare))
        .add(center);
      position.setXYZ(index, p.x, p.y, p.z);
      uv.setXY(index, j / sides, t * length * 0.53);
    }
  }
  tube.computeVertexNormals();
  batch.add(tube, 0xffffff);
  return curve;
}

export function createCoastalPines({ THREE, addM, heightAt, rng }) {
  const random = rng(814);
  const bark = new THREE.MeshStandardMaterial({ color: 0x493122, roughness: 1 });
  const green = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    side: THREE.DoubleSide,
    map: needles(THREE, rng(713)),
    alphaTest: 0.4,
  });
  green.onBeforeCompile = opaqueFoliage;
  const V = (...xyz) => new THREE.Vector3(...xyz);
  for (const [x, z, lean, rotation, size, spread] of pines) {
    const far = size < 0.8;
    const wood = detailGeometry(THREE);
    const positions = [],
      colors = [],
      uv = [],
      indices = [];
    function spray(root, az, len, lift, w, shade) {
      const u = V(Math.cos(az), 0, Math.sin(az)),
        v = V(-u.z, 0, u.x);
      const start = positions.length / 3,
        twist = 1.48 * (random() - 0.5);
      for (let j = 0; j < 3; j++) {
        const s = j * 0.5;
        const tint = new THREE.Color(0xc0cfb4).multiplyScalar(shade * (0.53 + 0.63 * s));
        for (const side of [-1, 1]) {
          const offset = w * side * (j === 0 ? 0.37 : 1);
          const p = root
            .clone()
            .addScaledVector(u, len * s)
            .addScaledVector(v, offset);
          p.y += lift * s + twist * offset - (j === 1 ? 0.051 : 0);
          positions.push(p.x, p.y, p.z);
          colors.push(tint.r, tint.g, tint.b);
          uv.push(side === 1 ? 1 : 0, s);
        }
        if (j) {
          const a = start + 2 * j - 2;
          indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
    }
    function tuft(hub, az, r) {
      for (let j = 0; j < (far ? 7 : 12); j++) {
        const a = az + (random() - 0.5) * 4.7;
        spray(
          hub,
          a,
          r * (0.53 + 0.54 * random()),
          r * (0.07 + 0.56 * random()),
          r * (0.27 + 0.16 * random()),
          0.72 + random() * 0.46,
        );
      }
    }
    const bend = (random() - 0.5) * 0.8;
    const trunk = timber(
      THREE,
      wood,
      [
        V(0, -0.28, 0),
        V(0.03, 0.41, 0.035),
        V(0.29 * lean, 1.05, bend * 0.36),
        V(0.52 * lean, 1.46, bend),
        V(0.54 * lean, 2.01, bend * 0.57),
        V(0.94 * lean, 2.57, -0.09),
        V(lean, 3.07, 0.06),
      ],
      0.174,
      0.021,
      far ? 12 : 24,
      far ? 6 : 10,
    );
    // Exposed root flares disappear beneath the sloped sand.
    for (let i = 0; i < (far ? 0 : 5); i++) {
      const a = i * 1.257 + random() * 0.38,
        d = V(Math.cos(a), 0, Math.sin(a));
      timber(
        THREE,
        wood,
        [
          V(0, 0.27, 0),
          d.clone().multiplyScalar(0.185).setY(0.09),
          d.multiplyScalar(0.53).setY(-0.31),
        ],
        0.088,
        0.017,
        4,
        5,
      );
    }
    const phase = random() * Math.PI * 2;
    for (let j = 0; j < (far ? 4 : 6); j++) {
      const t = 0.39 + j * (far ? 0.16 : 0.099) + random() * 0.04;
      const base = trunk.getPointAt(t),
        a = phase + j * 2.4 + random() * 0.44;
      const len = spread * (1.71 - 0.155 * j) * (0.74 + random() * 0.38);
      const d = V(Math.cos(a) + 0.21, 0, Math.sin(a)).multiplyScalar(len);
      const hub = base.clone().add(d);
      hub.y += 0.21 + random() * 0.29;
      const elbow = base.clone().addScaledVector(d, 0.51);
      elbow.y += 0.14 + random() * 0.17;
      elbow.z += 0.16 * Math.sin(a);
      const arm = timber(THREE, wood, [base, elbow, hub], 0.071 - j * 0.006, 0.019, 6, 6);
      if (!far) tuft(arm.getPointAt(0.61), a + 1.54, 0.6);
      for (const side of [-1, 0, 1]) {
        const branch = arm.getPointAt(side ? 0.52 + random() * 0.28 : 0.84);
        const tip = hub
          .clone()
          .add(V(0.31 * Math.cos(a + side), 0.08 + random() * 0.22, 0.31 * Math.sin(a + side)));
        tip.x -= 0.33 * side * Math.sin(a);
        tip.z += 0.33 * side * Math.cos(a);
        if (side) tip.addScaledVector(d, -0.28);
        const mid = branch.clone().lerp(tip, 0.57);
        mid.y -= 0.107;
        timber(THREE, wood, [branch, mid, tip], 0.034, 0.009, 3, 4);
        tuft(tip, a + side * 0.94, 0.68 + random() * 0.25);
      }
    }
    const crown = trunk.getPointAt(1);
    for (let i = 0; i < 4; i++) tuft(crown, i * 1.57, 0.96);
    const foliage = new THREE.BufferGeometry();
    foliage.setIndex(indices);
    foliage.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    foliage.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    foliage.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    foliage.computeVertexNormals();
    const opts = { s: [size, size, size], ry: rotation, cast: false };
    addM(wood.finish(), bark, x, heightAt(x, z), z, opts).name = 'coastal-pine-trunk';
    addM(foliage, green, x, heightAt(x, z), z, opts).name = 'coastal-pine-needles';
  }
}
