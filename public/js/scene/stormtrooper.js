import { stormtrooperHelmet } from './stormtrooper-helmet.js';

const white = 0xe9e9e6,
  edge = 0xd3d3d5,
  seal = 0x141418,
  steel = 0x474950;

function torso(T, body) {
  // Separate the breastplate from the abdomen. The bottom edge arches
  // over the controls and the sides scoop away beneath the arms.
  body.shell(seal, [
    [-58, 103, 145],
    [111, 122, 149],
    [260, 118, 144],
    [469, 118, 184],
    [527, 85, 128],
  ]);
  body.shell(
    seal,
    [
      [498, 94, 104],
      [565, 90, 98],
      [644, 84, 86],
    ],
    0.9,
  );
  body.shell(
    white,
    [
      [98, 137, 163],
      [186, 135, 157],
      [268, 134, 155],
      [316, 126, 150],
    ],
    0.77,
  );
  body.shell(
    white,
    [
      [234, 138, 165, 1],
      [239, 142, 169, 1],
      [246, 142, 169, 1],
      [260, 140, 165, 1],
      [375, 150, 174, 5],
      [386, 159, 171, 8],
      [452, 152, 152, 9],
      [492, 134, 143, 3],
      [534, 109, 133, -2],
      [547, 92, 126, -6],
      [549, 90, 102, -6],
    ],
    0.84,
    (x, y, z, u, v) => {
      const front = Math.max(0, u),
        rise = front ** 4;
      const hem = y <= 260 ? 47 * rise : 0;
      const sternum = y === 375 || y === 386 ? 47 * Math.exp(-21 * v * v) * front : 0;
      return [x - (y === 375 ? 17 * rise : 0), y + hem + sternum, z];
    },
    32,
  );
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const x = -70 + i * 20;
      body.block(white, x, 548 - 0.0028 * x * x, 116 * s, 18, 12, 46, -0.0056 * x);
    }
    const z = s === 1 ? 9 : -56;
    body.block(edge, 133, 197, z, 18, 72, 31);
    for (let i = 0; i < 4; i++)
      body.add(
        new T.CylinderGeometry(5, 6, 6, 10).rotateZ(Math.PI / 2),
        i === 0 ? 0x304670 : steel,
        145,
        174 + i * 15,
        z,
      );
  }
  body.block(white, 137, 195, 34, 14, 75, 27);
  for (let i = 0; i < 8; i++) body.block(edge, 145, 166 + i * 8, 34, 4, 4, 23);
  // Recessed back panel, raised frame and circular socket.
  body.block(edge, -146, 390, 0, 20, 156, 211);
  for (const s of [-1, 1]) {
    body.block(white, -158, 390, 99 * s, 21, 169, 15);
    body.block(white, -158, 390 + 77 * s, 0, 21, 15, 196);
    body.block(white, -164, 392, -50 + s * 14, 22, 61, 24);
  }
  body.add(new T.TorusGeometry(29, 6, 8, 24).rotateY(-Math.PI / 2), white, -163, 390, 39);
  body.shell(
    white,
    [
      [-92, 35, 34, 79],
      [-78, 55, 50, 73],
      [-20, 104, 86, 39],
      [39, 134, 150, 6],
      [82, 139, 163],
      [121, 133, 164],
    ],
    0.76,
  );
  body.shell(
    white,
    [
      [-78, 39, 47, -64],
      [-60, 62, 107, -70],
      [-19, 66, 154, -71],
      [57, 66, 156, -70],
      [83, 59, 144, -72],
    ],
    0.73,
  );
  body.shell(white, [
    [65, 142, 168],
    [71, 146, 172],
    [145, 146, 172],
    [149, 141, 168],
  ]);
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.314;
    body.add(
      new T.BoxGeometry(26, 79, 35).rotateY(-a),
      white,
      147 * Math.cos(a) ** 1.45,
      107,
      183 * Math.sin(a),
    );
  }
  body.axle(steel, -156, 113, 36, 164);
  body.block(white, -186, 119, 0, 17, 41, 108);
  for (const s of [-1, 1]) {
    body.add(new T.CylinderGeometry(38, 38, 21, 16).rotateX(Math.PI / 2), white, -156, 113, 84 * s);
    body.block(white, 51, 31, 173 * s, 75, 98, 24, -0.05);
  }
}

function arms(T, upper, forearm) {
  upper.shell(
    seal,
    [
      [-336, 53, 51],
      [-238, 56, 52],
      [0, 66, 61],
      [36, 49, 45],
    ],
    0.88,
  );
  upper.shell(
    white,
    [
      [-269, 65, 62],
      [-262, 69, 65],
      [-126, 73, 71],
      [-93, 69, 65],
    ],
    0.9,
  );
  upper.shell(
    white,
    [
      [-135, 90, 80],
      [-128, 96, 86],
      [-71, 97, 85],
      [-20, 91, 85],
      [26, 77, 73],
      [55, 52, 52],
      [64, 27, 34],
    ],
    0.94,
    (x, y, z, u) => [x, y + (y <= -128 ? 11 * u * u : 0), z],
  );
  forearm.axle(seal, 0, 0, 53, 104);
  forearm.shell(seal, [
    [-360, 42, 38],
    [-248, 43, 39],
    [-30, 50, 50],
  ]);
  forearm.shell(
    white,
    [
      [-278, 50, 47],
      [-271, 53, 49],
      [-217, 58, 53],
      [-118, 72, 64, -4],
      [-49, 70, 62, -4],
      [-39, 63, 59, -4],
    ],
    0.82,
    (x, y, z, u) => [x, y + (y >= -49 ? Math.max(0, -u) * 40 : 0), z],
  );
  for (const s of [-1, 1]) {
    forearm.add(new T.BoxGeometry(19, 218, 9).rotateX(0.076 * s), white, 0, -160, 56 * s);
    forearm.block(white, 5, -332, 42 * s, 69, 75, 14, 0.09);
  }
  for (let i = 0; i < 10; i++) forearm.block(edge, -73 + i * 2, -80 - i * 17, 0, 7, 9, 24, 0.11);
  forearm.shell(
    seal,
    [
      [-398, 34, 32, 14],
      [-381, 56, 41, 9],
      [-322, 53, 44],
      [-291, 44, 40],
    ],
    0.8,
  );
  for (let i = 0; i < 4; i++) forearm.block(seal, 50 - i * 23, -376, 0, 21, 62, 81, 0.1);
  forearm.block(seal, 49, -347, 0, 38, 69, 59, -0.3);
}

function legs(THREE, thigh, shin, boot, band, knee) {
  thigh.shell(seal, [
    [-478, 68, 64],
    [-313, 72, 65],
    [-40, 89, 82],
    [43, 86, 79],
  ]);
  thigh.shell(
    white,
    [
      [-418, 82, 73],
      [-411, 87, 76],
      [-378, 87, 76],
      [-197, 112, 91, 2],
      [-99, 116, 97],
      [-46, 107, 95],
      [-37, 99, 89],
    ],
    0.89,
    (x, y, z, u, v) => [x, y + (y >= -99 ? 39 * Math.abs(v) ** 2 : 0), z],
  );
  thigh.block(white, 100, -226, 0, 12, 348, 24, -0.094);
  band.shell(
    white,
    [
      [-420, 91, 82],
      [-366, 94, 83],
    ],
    0.9,
  );
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.405;
    band.add(
      new THREE.BoxGeometry(17, 48, 20).rotateY(-a),
      white,
      95 * Math.cos(a),
      -390,
      86 * Math.sin(a),
    );
  }
  shin.axle(seal, 0, 0, 68, 121);
  shin.shell(seal, [
    [-448, 49, 41],
    [-90, 65, 56],
    [-20, 65, 60],
  ]);
  shin.shell(
    white,
    [
      [-404, 64, 59],
      [-390, 65, 59],
      [-306, 70, 61, -4],
      [-170, 94, 79, -10],
      [-116, 92, 78, -7],
      [-36, 79, 70],
      [-27, 75, 66],
    ],
    0.92,
    (x, y, z, u) => [x, y + (y >= -36 ? u * 21 : 0), z],
  );
  shin.block(white, 75, -217, 0, 11, 363, 20, -0.058);
  knee.shell(
    white,
    [
      [-73, 20, 56, 77],
      [-55, 27, 67, 77],
      [-18, 25, 61, 76],
      [40, 20, 33, 78],
      [46, 15, 28, 77],
    ],
    0.45,
  );
  knee.block(edge, 100, -17, 0, 9, 67, 58);
  boot.shell(
    seal,
    [
      [-85, 149, 67, 54],
      [-61, 151, 68, 54],
      [-56, 146, 66, 54],
    ],
    0.68,
  );
  boot.shell(
    white,
    [
      [-62, 147, 67, 54],
      [-42, 145, 67, 52],
      [-24, 130, 65, 41],
      [-6, 98, 61, 17],
      [24, 72, 56, 1],
      [99, 55, 49],
    ],
    0.79,
  );
}

function blaster(T, prop) {
  const black = 0x191b21;
  function tube(x, y, r, width, color = black) {
    prop.add(new T.CylinderGeometry(r, r, width, 16).rotateZ(-Math.PI / 2), color, x, y, 0);
  }
  tube(62, 60, 25, 423);
  tube(-148, 60, 32, 21);
  tube(279, 60, 30, 31);
  tube(300, 60, 19, 17, steel);
  tube(306, 60, 13, 9);
  prop.block(black, 0, 2, 0, 34, 93, 33, -0.19);
  prop.block(black, -8, 94, 0, 146, 17, 21);
  tube(0, 116, 19, 132);
  tube(-61, 116, 25, 34);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      prop.block(steel, 187, 45 + 15 * i, s * (i === 1 ? 25 : 20), 139, 6, 6);
    prop.block(black, 163, 26, s * 14, 226, 14, 11);
  }
  prop.block(black, 63, 54, 39, 48, 34, 92);
  prop.block(black, 266, 93, 0, 16, 24, 10);
}

export function stormtrooper(THREE, piece) {
  const parts = {};
  for (const key of [
    'body',
    'head',
    'upper',
    'forearm',
    'thigh',
    'shin',
    'boot',
    'knee',
    'band',
    'blaster',
  ])
    parts[key] = piece(THREE);
  stormtrooperHelmet(THREE, parts.head);
  torso(THREE, parts.body);
  arms(THREE, parts.upper, parts.forearm);
  legs(THREE, parts.thigh, parts.shin, parts.boot, parts.band, parts.knee);
  blaster(THREE, parts.blaster);
  return parts;
}
