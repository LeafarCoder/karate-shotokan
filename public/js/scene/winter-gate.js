import { detailGeometry } from './detail-geometry.js';

// Small tile of weathered lacquer. Grain follows each timber's long axis.
function lacquer(THREE, random) {
  const n = 128,
    pixels = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = (i + j * n) * 4,
        x = (i * Math.PI * 2) / n,
        y = (j * Math.PI * 2) / n;
      const ring = x + 0.069 * Math.sin(y + Math.sin(3 * x)) + 0.017 * Math.sin(2 * y - 3 * x);
      const v =
        215 +
        15 * Math.sin(7 * ring) +
        13 * Math.cos(21 * ring) +
        10 * Math.sin(42 * ring) +
        22 * (random() - 0.5);
      pixels.set([v, v, v, 255], k);
    }
  const map = new THREE.DataTexture(pixels, n, n);
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function winterGate(THREE, group, heightAt, random) {
  const frame = detailGeometry(THREE),
    trim = detailGeometry(THREE);
  const red = 0xf04b28,
    black = 0x34272a,
    bronze = 0xcd9853,
    snow = 0xeaf3ff;
  const base = heightAt(6, -18);
  for (const side of [-1, 1]) {
    const x = side * 1.15;
    trim.add(new THREE.CylinderGeometry(0.31, 0.38, 0.35, 8), 0x6a7074, x, 0.018);
    trim.add(new THREE.CylinderGeometry(0.26, 0.328, 0.085, 8), snow, x, 0.209);
    frame.add(
      new THREE.CylinderGeometry(0.132, 0.172, 3.35, 16).rotateZ(side * 0.018),
      red,
      x - side * 0.029,
      1.98,
    );
    frame.add(new THREE.CylinderGeometry(0.184, 0.213, 0.55, 16), black, x, 0.499);
    trim.add(new THREE.CylinderGeometry(0.191, 0.192, 0.036, 16), bronze, x, 0.771);
    frame.box(black, 0.46, 0.115, 0.44, x - side * 0.058, 3.57, 0);
    frame.box(red, 0.29, 0.145, 0.29, x - side * 0.058, 3.45, 0);
    frame.box(black, 0.076, 0.26, 0.226, side * 1.589, 2.77, 0);
    trim.box(snow, 0.431, 0.046, 0.255, side * 1.425, 2.902, 0);
  }
  frame.box(red, 3.19, 0.203, 0.195, 0, 2.77, 0);
  frame.box(red, 0.181, 0.845, 0.189, 0, 3.217, 0);
  // Paired curved lintels with a dark drip edge and settled snow.
  function lintel(batch, color, width, h, d, y, drift = 0) {
    const beam = new THREE.BoxGeometry(width, h, d, 24, 1, 1),
      p = beam.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      p.setY(i, p.getY(i) + 0.216 * (x / 2.06) ** 4 + drift * Math.sin(x * 5 + 0.42));
    }
    beam.computeVertexNormals();
    batch.add(beam, color, 0, y, 0, true);
  }
  lintel(frame, red, 3.92, 0.17, 0.338, 3.687);
  lintel(frame, black, 4.14, 0.167, 0.43, 3.841);
  lintel(trim, snow, 4.16, 0.093, 0.438, 3.963, 0.012);
  for (const side of [-1, 1]) {
    trim.box(bronze, 0.39, 0.63, 0.054, 0, 3.232, 0.119 * side);
    trim.box(black, 0.325, 0.553, 0.025, 0, 3.232, 0.153 * side);
    trim.add(new THREE.TorusGeometry(0.09, 0.013, 5, 16), bronze, 0, 3.24, 0.17 * side);
    for (let j = 0; j < 5; j++) {
      const a = j * Math.PI * 0.4;
      trim.add(
        new THREE.CircleGeometry(0.025, 7).rotateY(side === 1 ? 0 : Math.PI),
        bronze,
        0.047 * Math.sin(a),
        3.24 + 0.047 * Math.cos(a),
        0.171 * side,
      );
    }
  }
  // Sagging straw rope and folded paper streamers tied below the crossbar.
  const sag = (x) => 2.223 + 0.246 * x * x;
  const arc = new THREE.CatmullRomCurve3(
    Array.from({ length: 11 }, (_, i) => {
      const x = (i - 5) * 0.216;
      return new THREE.Vector3(x, sag(x), 0.086);
    }),
  );
  trim.add(new THREE.TubeGeometry(arc, 28, 0.039, 6), 0xc19a58);
  for (let i = -6; i <= 6; i++) {
    const x = i * 0.154;
    trim.add(
      new THREE.CylinderGeometry(0.043, 0.043, 0.025, 7).rotateZ(1.34 + 0.48 * x),
      0x87602d,
      x,
      sag(x),
      0.086,
    );
    if (i % 3 === 0)
      trim.add(
        new THREE.CylinderGeometry(0.022, 0.042, 0.17, 6),
        0xbd9251,
        x,
        sag(x) - 0.105,
        0.086,
      );
    else if (i % 3 === 1 || i % 3 === -1) {
      const shape = new THREE.Shape();
      shape.moveTo(-0.05, 0);
      for (const [a, b] of [
        [0.028, 0],
        [0.083, -0.085],
        [0.025, -0.15],
        [0.095, -0.224],
        [0.021, -0.327],
        [-0.062, -0.229],
        [-0.002, -0.16],
        [-0.077, -0.09],
      ])
        shape.lineTo(a, b);
      trim.add(new THREE.ShapeGeometry(shape), 0xfff8ea, x, sag(x) - 0.022, 0.114);
    }
  }
  const gate = new THREE.Group();
  gate.name = 'winter-torii';
  gate.position.set(6, base, -18);
  gate.add(
    new THREE.Mesh(
      frame.finish(),
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: lacquer(THREE, random),
        roughness: 0.72,
      }),
    ),
    new THREE.Mesh(
      trim.finish(),
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        roughness: 0.91,
      }),
    ),
  );
  group.add(gate);
  // A line of partly buried stepping stones turns from the gate to the shrine.
  const path = new THREE.CatmullRomCurve3(
    [
      [6, -13],
      [6, -18],
      [5.6, -20],
      [2, -22],
      [-4, -22.9],
      [-10.8, -23.6],
      [-12, -27.1],
    ].map(([x, z]) => new THREE.Vector3(x, 0, z)),
  );
  const cobble = new THREE.CylinderGeometry(0.86, 1.14, 0.135, 11);
  const p = cobble.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      w = 1 + 0.12 * Math.sin(x * 5 + z * 2) - 0.08 * Math.sin(z * 7);
    p.setXYZ(i, x * w, p.getY(i) + 0.016 * Math.sin(x * 4.3 + z * 2), z * w);
  }
  cobble.computeVertexNormals();
  const stones = new THREE.InstancedMesh(
    cobble,
    new THREE.MeshStandardMaterial({ color: 0x849098, roughness: 1 }),
    39,
  );
  stones.name = 'shrine-approach';
  const dummy = new THREE.Object3D();
  for (let i = 0; i < stones.count; i++) {
    const u = i / (stones.count - 1),
      p = path.getPointAt(u),
      t = path.getTangentAt(u);
    dummy.position.set(p.x, heightAt(p.x, p.z) - 0.049, p.z);
    dummy.scale.set(0.385 + random() * 0.17, 1, 0.282 + random() * 0.11);
    dummy.rotation.y = Math.atan2(t.x, t.z) + (random() - 0.5) * 0.33;
    dummy.updateMatrix();
    stones.setMatrixAt(i, dummy.matrix);
    stones.setColorAt(i, new THREE.Color(0xe0e5e9).multiplyScalar(0.77 + random() * 0.45));
  }
  group.add(stones);
}
