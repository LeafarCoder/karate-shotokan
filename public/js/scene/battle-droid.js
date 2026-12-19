// Rigid B1 components in millimetres. The hip, shoulder and neck pivots
// line up with the joints used by the patrol animation.
const enamel = 0xe6cfaa,
  highlight = 0xf5dfb9,
  inset = 0xb19a79,
  bronze = 0x856d50,
  metal = 0x62584a,
  graphite = 0x35312d,
  dark = 0x161618,
  ochre = 0xe49822;

function strut(T, part, color, a, b, radius, end = radius) {
  const from = new T.Vector3(...a),
    to = new T.Vector3(...b);
  const direction = to.clone().sub(from);
  const bar = new T.CylinderGeometry(end, radius, direction.length(), 12);
  bar.applyMatrix4(
    new T.Matrix4().makeRotationFromQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), direction.normalize()),
    ),
  );
  const center = from.lerp(to, 0.5);
  part.add(bar, color, center.x, center.y, center.z);
}

function face(T, head, crown) {
  // Turn the sections onto the long axis of the face. The top flows from
  // a high rounded cranium to a narrow downturned, open-ended snout.
  const forward = (x, y, z) => [y, -x, z];
  const profile = [
    [-99, 13, 16, -24],
    [-93, 35, 39, -24],
    [-79, 56, 59, -26],
    [-57, 70, 72, -27],
    [-25, 79, 79, -23],
    [5, 80, 81, -19],
    [32, 75, 82, -13],
    [57, 70, 80, -6],
    [72, 66.5, 77, 1],
    [82, 64, 75, 6],
    [89, 62, 73, 9],
    [127, 52, 63, 29],
    [149, 46, 57, 41],
    [153, 44, 55, 43],
    [158, 42, 53, 46],
    [194, 34, 45, 68],
    [221, 27, 38, 86],
    [231, 21, 35, 94],
  ];
  head.shell(enamel, profile, 0.94, forward, 32);
  head.shell(
    bronze,
    [
      [149, 46.6, 57.4, 41],
      [152, 45.3, 56.2, 42.5],
    ],
    0.94,
    forward,
    32,
  );
  head.shell(
    graphite,
    [
      [230, 21, 34, 94],
      [234, 18, 31, 96],
    ],
    0.93,
    forward,
    24,
  );
  head.shell(
    inset,
    [
      [230, 15, 21, 100],
      [240, 13, 19, 102],
      [242, 10, 17, 102],
    ],
    0.86,
    forward,
  );
  // Recessed mechanical spine beneath the mask and paired auditory pods.
  head.axle(graphite, -29, -14, 40, 164);
  head.axle(inset, -29, -14, 35, 172);
  head.axle(enamel, -29, -14, 29, 177);
  for (const s of [-1, 1]) {
    strut(T, head, metal, [-45, -6, s * 66], [-64, -123, s * 67], 14);
    strut(T, head, inset, [-49, -27, s * 66], [-61, -105, s * 67], 20, 14);
    for (const y of [-38, -48, -58]) head.block(graphite, -53, y, 67 * s, 44, 4, 36, -0.14);
    strut(T, head, bronze, [-68, -7, s * 37], [-79, -112, s * 37], 9);
    head.block(metal, 46, -46, s * 33, 101, 17, 15, -0.34);
    // Each eye is split by a thin strip of painted metal.
    const eye = new T.Vector3(87, 36.5, s * 52);
    const normal = new T.Vector3(0.44, 0.635, 0.673 * s).normalize();
    const frame = new T.Matrix4().makeRotationFromQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), normal),
    );
    head.add(new T.CylinderGeometry(11.5, 13, 6, 20).applyMatrix4(frame), inset, ...eye.toArray());
    const center = eye.addScaledVector(normal, 3);
    head.add(new T.CylinderGeometry(10, 10, 2, 20).applyMatrix4(frame), dark, ...center.toArray());
    head.add(
      new T.BoxGeometry(21, 2.4, 3.1).rotateY(0.42 * s).applyMatrix4(frame),
      enamel,
      ...eye.addScaledVector(normal, 1).toArray(),
    );
  }
  // An extra cap follows the leader's dome, sharing its exact head pivot.
  function cap(part, color, offset) {
    const points = [],
      indices = [];
    const n = 18;
    for (const [x, rx, rz, c] of profile.slice(1, 11)) {
      const start = points.length / 3;
      for (let j = 0; j <= n; j++) {
        const a = ((2 * j) / n - 1) * Math.sqrt(Math.max(0, 1 - ((x + 5) / 94) ** 2)) * 1.22;
        const v = Math.sin(a);
        points.push(
          x,
          (rx + offset) * Math.cos(a) ** 0.94 - c,
          (rz + offset) * Math.sign(v) * Math.abs(v) ** 0.94,
        );
        const i = start + j;
        if (start && j) indices.push(i - n - 2, i - n - 1, i - 1, i - 1, i - n - 1, i);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    part.add(geo, color);
  }
  cap(head, highlight, 1.3);
  cap(crown, ochre, 2.4);
}

function chassis(T, body, insignia) {
  body.axle(graphite, 0, 0, 45, 245);
  body.shell(
    enamel,
    [
      [-47, 40, 40],
      [-24, 58, 50],
      [55, 52, 44],
      [121, 33, 38],
      [146, 39, 45],
    ],
    0.55,
  );
  body.axle(bronze, 0, 137, 32, 118);
  body.axle(inset, 0, 137, 23, 126);
  // Open fork between the hip yoke and the hanging abdominal box.
  for (const s of [-1, 1]) {
    body.block(enamel, 8, 194, 61 * s, 47, 145, 26, 0.07);
    body.block(metal, -16, 206, 62 * s, 10, 96, 23, 0.07);
    body.block(inset, -39, 260, 65 * s, 124, 20, 19, -0.12);
  }
  body.shell(
    inset,
    [
      [226, 58, 77, 9],
      [241, 77, 85, 11],
      [342, 80, 93, 13],
    ],
    0.45,
  );
  body.shell(
    graphite,
    [
      [297, 97, 108, 13],
      [320, 103, 114, 11],
    ],
    0.56,
  );
  body.shell(
    enamel,
    [
      [310, 112, 121, 15],
      [325, 114, 122, 14],
      [438, 112, 125, 2],
      [510, 96, 114, -7],
      [551, 75, 103, -9],
      [562, 57, 91, -8],
    ],
    0.57,
    (x, y, z, u) => [x, y + (y >= 510 ? 16 * Math.max(0, -u) : 0), z],
    24,
  );
  body.axle(metal, 0, 513, 50, 407);
  body.axle(enamel, 0, 513, 66, 302);
  body.axle(bronze, 0, 513, 55, 318);
  body.block(inset, 105, 463, 0, 5, 115, 68, 0.22);
  body.block(enamel, 109, 460, 0, 5, 107, 61, 0.22);
  body.block(inset, 125, 356, 0, 7, 82, 83, 0.109);
  body.block(enamel, 129, 356, 0, 6, 78, 79, 0.109);
  for (const s of [-1, 1]) {
    body.block(enamel, 64, 537, 67 * s, 85, 20, 28, -1.03);
    strut(T, body, metal, [101, 418, 67 * s], [121, 418, 67 * s], 10);
    strut(T, body, inset, [121, 418, 67 * s], [125, 418, 67 * s], 6);
    body.block(bronze, 121, 365, 67 * s, 4, 89, 3, 0.124);
  }
  // Split the painted rank disk at the gap between chest and abdomen.
  for (const [a, x, y] of [
    [0, 134, 313],
    [Math.PI, 95, 297],
  ]) {
    const geo = new T.CircleGeometry(43, 24, a, Math.PI).rotateY(Math.PI / 2);
    if (!a) geo.rotateZ(0.11);
    insignia.add(geo, ochre, x, y, 0);
  }
  body.shell(
    bronze,
    [
      [258, 41, 98, -127],
      [304, 54, 104, -133],
      [540, 58, 105, -139],
      [587, 48, 94, -135],
    ],
    0.47,
  );
  body.shell(
    inset,
    [
      [283, 41, 87, -156],
      [302, 55, 86, -155],
      [545, 57, 85, -158],
      [579, 40, 75, -151],
    ],
    0.5,
  );
  body.block(enamel, -209, 443, 0, 15, 211, 118, 0.015);
  for (let i = 0; i < 5; i++) body.block(metal, -218, 384 + i * 16, 0, 4, 6, 81);
  for (const [z, h] of [
    [-80, 940],
    [-36, 824],
  ]) {
    strut(T, body, graphite, [-146, 550, z], [-146, h, z], 3.7);
    strut(T, body, inset, [-146, h - 63, z], [-146, h, z], 8, 6);
    strut(T, body, bronze, [-146, 575, z], [-146, 611, z], 10);
  }
  // Long angled neck with two rails and a recessed centre piston.
  strut(T, body, metal, [-4, 532, 0], [106, 803, 0], 26, 21);
  for (const s of [-1, 1]) {
    body.block(enamel, 47, 669, s * 24, 40, 286, 12, -0.39);
    body.block(inset, 47, 669, s * 30, 14, 236, 4, -0.39);
    strut(T, body, bronze, [3, 551, s * 15], [108, 788, s * 15], 8);
  }
  body.axle(metal, 103, 793, 37, 85);
}

// Both arms and the rifle pivot as one braced assembly at the shoulders.
// The right hand grips the trigger housing and the left supports the barrel.
function arms(T, brace) {
  const rod = (c, a, b, r, r2) => strut(T, brace, c, a, b, r, r2);
  for (const s of [-1, 1]) {
    const z = s * 202,
      elbow = s > 0 ? -124 : -31,
      y = s > 0 ? -301 : -325;
    const hand = s > 0 ? [198, -238, 108] : [348, -221, -92];
    const shoulder = [0, 0, z],
      joint = [elbow, y, z];
    for (const [r, w, color] of [
      [60, 59, enamel],
      [51, 65, inset],
      [44, 69, highlight],
    ]) {
      brace.add(new T.CylinderGeometry(r, r, w, 20).rotateX(Math.PI / 2), color, ...shoulder);
    }
    const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    const offset = (a, dx, dy, dz = 0) => [a[0] + dx, a[1] + dy, a[2] + dz];
    rod(graphite, shoulder, joint, 20);
    rod(inset, lerp(shoulder, joint, 0.17), lerp(shoulder, joint, 0.77), 31, 24);
    rod(enamel, lerp(shoulder, joint, 0.1), lerp(shoulder, joint, 0.33), 38, 31);
    rod(metal, [26, -39, z], offset(joint, 27, 6), 10);
    rod(highlight, [26, -49, z], offset(joint, 27, 133), 14);
    rod(bronze, [-30, -33, z], offset(joint, -22, 3), 9);
    for (const [r, w, color] of [
      [43, 67, metal],
      [37, 75, enamel],
      [27, 80, bronze],
      [21, 83, inset],
    ]) {
      brace.add(new T.CylinderGeometry(r, r, w, 16).rotateX(Math.PI / 2), color, ...joint);
    }
    const wrist = lerp(joint, hand, 0.88);
    rod(bronze, joint, wrist, 23, 19);
    rod(inset, lerp(joint, wrist, 0.18), lerp(joint, wrist, 0.74), 28, 22);
    rod(enamel, offset(joint, 10, 26), offset(wrist, 0, 35), 9);
    rod(metal, offset(joint, 7, -24), offset(wrist, 0, -18), 7);
    for (let i = 0; i < 3; i++)
      rod(graphite, lerp(joint, wrist, 0.24 + i * 0.05), lerp(joint, wrist, 0.26 + i * 0.05), 29);
    rod(metal, wrist, hand, 17);
    brace.add(new T.SphereGeometry(28, 12, 8), enamel, ...wrist);
  }
  // Coordinates relative to the grip, with the barrel angled across the chest.
  function add(geo, c, x, y, z = 0) {
    brace.add(
      geo.rotateY(Math.atan2(0.8, 0.6)),
      c,
      198 + 0.6 * x + 0.8 * z,
      y - 238,
      108 - 0.8 * x + 0.6 * z,
    );
  }
  const box = (c, x, y, z, w, h, d) => add(new T.BoxGeometry(w, h, d), c, x, y, z);
  const tube = (c, x, y, r, w) =>
    add(new T.CylinderGeometry(r, r, w, 14).rotateZ(-Math.PI / 2), c, x, y);
  tube(dark, 106, 52, 29, 486);
  tube(graphite, 382, 52, 22, 157);
  tube(dark, 453, 52, 28, 63);
  tube(metal, 487, 52, 18, 8);
  tube(dark, 491, 52, 13, 6);
  box(dark, 45, 43, 0, 211, 64, 69);
  box(graphite, 0, 6, 0, 36, 81, 35);
  box(graphite, 127, 81, 0, 243, 12, 21);
  tube(graphite, 116, 100, 12, 237);
  tube(dark, 15, 100, 17, 56);
  for (const x of [-120, -70, 202, 320, 434]) tube(graphite, x, 52, 32, 12);
  for (const x of [0, 250]) {
    box(inset, x, x ? 14 : 0, 0, 75, 24, 55);
    for (let i = -1; i <= 1; i++) {
      const u = x + i * 28;
      box(enamel, u, x ? 38 : 9, 34, 17, 48, 15);
      box(bronze, u, x ? 61 : 31, 34, 16, 10, 13);
      box(highlight, u, x ? 66 : 34, 21, 17, 13, 24);
    }
  }
}

function legs(T, thigh, shin, boot) {
  thigh.axle(metal, 0, 0, 57, 91);
  thigh.axle(inset, 0, 0, 53, 102);
  thigh.axle(enamel, 0, 0, 43, 110);
  thigh.axle(bronze, 0, 0, 29, 114);
  thigh.block(metal, 1, -243, 0, 39, 415, 39);
  thigh.shell(
    enamel,
    [
      [-406, 28, 27, 1],
      [-364, 33, 32, 3],
      [-252, 44, 37, 8],
      [-165, 52, 41, 4],
      [-87, 52, 42],
      [-59, 42, 38],
    ],
    0.54,
  );
  for (const s of [-1, 1]) {
    thigh.block(bronze, 8, -153, s * 41, 38, 64, 4);
    thigh.block(inset, 9, -150, s * 44, 30, 53, 4);
    thigh.block(metal, 10, -139, s * 47, 22, 5, 3);
    strut(T, thigh, inset, [-33, -207, s * 29], [-14, -410, s * 19], 7);
  }
  shin.axle(graphite, 0, 0, 55, 77);
  shin.axle(enamel, 0, 0, 51, 86);
  shin.axle(metal, 0, 0, 44, 93);
  shin.axle(inset, 0, 0, 38, 97);
  shin.axle(enamel, 0, 0, 21, 100);
  strut(T, shin, metal, [0, 0, 0], [0, -465, 0], 21);
  shin.shell(
    inset,
    [
      [-417, 23, 22],
      [-366, 26, 23, -4],
      [-213, 39, 29, -11],
      [-148, 43, 34, -13],
      [-88, 33, 33, -7],
      [-46, 20, 22],
    ],
    0.55,
  );
  shin.block(enamel, 20, -229, 0, 17, 375, 49, -0.018);
  for (const s of [-1, 1]) {
    strut(T, shin, bronze, [5, -48, s * 28], [5, -420, s * 22], 6);
    strut(T, shin, highlight, [-27, -64, s * 25], [-49, -165, s * 26], 8);
    strut(T, shin, enamel, [-49, -165, s * 26], [-18, -401, s * 18], 8);
  }
  boot.axle(metal, 0, 0, 36, 82);
  boot.axle(enamel, 0, 0, 29, 95);
  boot.block(graphite, 58, -78, 0, 246, 14, 97);
  boot.shell(
    enamel,
    [
      [-73, 113, 53, 48],
      [-55, 109, 52, 47],
      [-30, 78, 51, 17],
      [2, 50, 45],
      [26, 23, 41],
    ],
    0.57,
  );
  boot.block(bronze, 122, -52, 0, 14, 37, 106, -0.32);
  boot.block(inset, 161, -59, 0, 72, 29, 104, -0.17);
  for (const s of [-1, 1]) boot.block(enamel, 161, -46, 27 * s, 71, 7, 48, -0.17);
}

export function battleDroid(T, piece) {
  const parts = {};
  for (const key of ['body', 'head', 'brace', 'thigh', 'shin', 'boot', 'crown', 'insignia'])
    parts[key] = piece(T);
  face(T, parts.head, parts.crown);
  chassis(T, parts.body, parts.insignia);
  arms(T, parts.brace);
  legs(T, parts.thigh, parts.shin, parts.boot);
  return parts;
}
