import { detailGeometry } from './detail-geometry.js';
// The roof and snow mantle follow the same swept profile. Every layer overlaps
// its support, including the top of the window frame and the lotus finial.
function eaves(THREE, snow) {
  const geo = new THREE.CylinderGeometry(
    0.085,
    0.56,
    snow ? 0.165 : 0.201,
    4,
    5,
    false,
    Math.PI / 4,
  );
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i), p.getZ(i));
    const t = (r - 0.085) / 0.475;
    if (r > 0.001) p.setY(i, p.getY(i) - 0.061 * Math.sin(t * Math.PI) + 0.02 * t ** 4);
  }
  geo.computeVertexNormals();
  return geo;
}
export function stoneLanterns(THREE, parent, placements, name, snow = false) {
  const stone = detailGeometry(THREE),
    frost = detailGeometry(THREE);
  function course(bottom, top, y0, y1, color, sides = 8) {
    stone.add(
      new THREE.CylinderGeometry(top, bottom, y1 - y0, sides, 1, false, Math.PI / sides),
      color,
      0,
      (y0 + y1) / 2,
    );
  }
  course(0.409, 0.389, -0.09, 0.084, 0x93958a);
  course(0.39, 0.267, 0.083, 0.177, 0xc0c1ae);
  course(0.22, 0.15, 0.17, 0.248, 0x8c877d);
  course(0.128, 0.104, 0.238, 0.644, 0xa6a597);
  course(0.152, 0.163, 0.634, 0.687, 0x90897c);
  course(0.154, 0.311, 0.68, 0.776, 0x8b857b);
  course(0.337, 0.335, 0.768, 0.84, 0xc2bba9, 4);
  for (const x of [-0.157, 0.157])
    for (const z of [-0.157, 0.157]) stone.box(0x9b998d, 0.064, 0.345, 0.064, x, 0.998, z);
  for (const sign of [-1, 1]) {
    stone.box(0x50443a, 0.017, 0.32, 0.022, 0, 0.998, 0.139 * sign);
    stone.box(0x50443a, 0.022, 0.32, 0.017, 0.139 * sign, 0.998, 0);
    stone.box(0x50443a, 0.28, 0.018, 0.02, 0, 1.083, 0.139 * sign);
    stone.box(0x50443a, 0.02, 0.018, 0.28, 0.139 * sign, 1.083, 0);
  }
  course(0.299, 0.319, 1.144, 1.198, 0x797265, 4);
  course(0.354, 0.554, 1.182, 1.24, 0x88867a, 4);
  course(0.555, 0.561, 1.234, 1.291, 0xaaa79a, 4);
  stone.add(eaves(THREE, false), 0xb9b8a6, 0, 1.364);
  course(0.108, 0.076, 1.45, 1.503, 0x807d72);
  stone.add(new THREE.SphereGeometry(0.071, 10, 7), 0xa39e91, 0, 1.54);
  course(0.063, 0.006, 1.56, 1.66, 0x99978a);
  if (snow) {
    // Fill the vertical fascia between the snow surface and the stone eave.
    frost.add(
      new THREE.CylinderGeometry(0.56, 0.562, 0.081, 4, 1, false, Math.PI / 4),
      0xd9e4ed,
      0,
      1.316,
    );
    frost.add(eaves(THREE, true), 0xffffff, 0, 1.413);
    frost.add(new THREE.SphereGeometry(0.071, 8, 5).scale(1, 0.54, 1), 0xffffff, 0, 1.601);
    frost.add(
      new THREE.CylinderGeometry(0.229, 0.39, 0.093, 8, 1, false, Math.PI / 8),
      0xdde8f4,
      0,
      0.158,
    );
  }
  const body = new THREE.Mesh(
    stone.finish(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
  );
  body.userData.stoneLantern = true;
  const paper = new THREE.Mesh(
    new THREE.BoxGeometry(0.267, 0.312, 0.267),
    new THREE.MeshBasicMaterial({ color: snow ? 0xffbe64 : 0xffda92 }),
  );
  paper.position.y = 0.997;
  const cap = snow
    ? new THREE.Mesh(
        frost.finish(),
        new THREE.MeshStandardMaterial({ color: 0xe1ecf8, vertexColors: true, roughness: 1 }),
      )
    : null;
  for (const [x, y, z, scale = 1] of placements) {
    const post = body.clone();
    post.name = name;
    post.position.set(x, y, z);
    post.scale.setScalar(scale);
    post.add(paper.clone());
    if (cap) post.add(cap.clone());
    parent.add(post);
  }
}
