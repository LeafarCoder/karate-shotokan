// Millimetres in helmet space. +X looks forward, +Y points up.
// The mask is lofted separately from the cap so it can tuck under the brow.
export function stormtrooperHelmet(T, head) {
  const white = 0xe9e9e6,
    rubber = 0x101116,
    graphite = 0x414751,
    smoke = 0x071816;
  head.shell(
    white,
    [
      [-108, 117, 116, -32],
      [-100, 119, 122, -33],
      [-80, 119, 123, -33],
      [-59, 112, 115, -32],
      [-45, 105, 109, -29],
      [19, 100, 110, -32],
      [59, 111, 113, -20],
      [76, 114, 112, -11],
      [96, 110, 109, -11],
      [113, 104, 104, -11],
      [129, 94, 96, -11],
      [141, 79, 82, -11],
      [150, 61, 65, -11],
      [156, 39, 42, -11],
      [158, 16, 16, -11],
    ],
    0.9,
    undefined,
    36,
  );
  head.shell(
    rubber,
    [
      [-116, 114, 111, -32],
      [-108, 119, 118, -32],
      [-104, 116, 116, -32],
    ],
    0.93,
    undefined,
    32,
  );
  head.shell(
    rubber,
    [
      [55, 118, 119, -8],
      [57, 122, 120, -8],
      [72, 120, 117, -8],
      [74, 118, 116, -8],
    ],
    0.85,
    (x, y, z, u) => [x - 24 * Math.max(0, -u), y - 9 * (1 - u), z],
    36,
  );
  function oval(color, x, y, z, a, b, c) {
    head.add(new T.SphereGeometry(1, 16, 12).scale(a, b, c), color, x, y, z);
  }
  // Loft mirrored strips with the same vertex order on both sides.
  function panel(color, side, rows) {
    const points = [],
      indices = [],
      n = rows[0].length;
    for (const row of rows)
      for (const [x, y, z] of row) {
        const k = points.length / 3;
        if (k >= n && k % n) {
          const a = k - n - 1,
            b = k - n,
            c = k - 1;
          if (side > 0) indices.push(a, b, c, b, k, c);
          else indices.push(a, c, b, b, c, k);
        }
        points.push(x, y, z * side);
      }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    // Match normals at the mask centreline.
    const normals = geo.attributes.normal;
    for (let i = 0; i < normals.count; i++) {
      if (points[3 * i + 2] === 0) normals.setZ(i, 0);
    }
    geo.normalizeNormals();
    head.add(geo, color);
  }
  for (const s of [-1, 1]) {
    // Recessed lenses and the rolled lower edge of the eye sockets.
    const brow = [
      [106, 62, 0],
      [106, 62, 20],
      [104, 61, 33],
      [99, 60, 54],
      [90, 59, 76],
      [81, 58, 89],
      [71, 57, 96],
      [48, 55, 107],
      [0, 54, 112],
    ];
    const top = [
      [110, 51, 0],
      [107, 50, 20],
      [106, 50, 33],
      [100, 49, 54],
      [92, 47, 76],
      [82, 46, 89],
      [75, 44, 96],
      [50, 44, 108],
      [0, 41, 113],
    ];
    const bottom = [
      [119, 39, 0],
      [111, 43, 20],
      [105, 32, 33],
      [96, 22, 54],
      [85, 12, 74],
      [76, 15, 87],
      [71, 39, 96],
      [48, 26, 109],
      [0, 16, 115],
    ];
    const cheek = [
      [127, 27, 0],
      [121, 24, 20],
      [114, 17, 33],
      [103, 5, 54],
      [91, -5, 76],
      [81, -8, 89],
      [71, 2, 96],
      [49, 19, 108],
      [0, -4, 115],
    ];
    panel(white, s, [brow, top]);
    panel(white, s, [top.slice(0, 2), bottom.slice(0, 2)]);
    panel(white, s, [top.slice(6), bottom.slice(6)]);
    const inset = (row) => row.slice(1, 7).map(([x, y, z]) => [x - 4, y, z]);
    const edge = (row) => row.slice(1, 7);
    const socket = [inset(top), inset(bottom)];
    panel(0x797978, s, [edge(top), socket[0]]);
    panel(smoke, s, socket);
    panel(0xbdbebf, s, [socket[1], edge(bottom)]);
    panel(white, s, [bottom, cheek]);
    const ridge = [
      [129, 29, 0],
      [124, 23, 20],
      [117, 15, 33],
      [105, 3, 54],
      [94, -7, 76],
      [83, -11, 89],
      [73, -1, 96],
      [51, 17, 108],
      [0, -8, 115],
    ];
    const frown = [
      [135, -11, 0],
      [127, -18, 20],
      [117, -27, 33],
      [101, -41, 54],
      [83, -55, 76],
      [72, -60, 89],
      [59, -52, 96],
      [29, -43, 108],
      [0, -47, 116],
    ];
    const jaw = [
      [140, -31, 0],
      [130, -36, 20],
      [119, -42, 33],
      [103, -51, 54],
      [85, -60, 76],
      [73, -63, 89],
      [60, -61, 96],
      [31, -56, 108],
      [0, -63, 116],
    ];
    panel(white, s, [cheek, ridge, frown]);
    panel(0x747780, s, [frown, jaw]);
    for (let i = 0; i < 4; i++) {
      const section = (z, d) => {
        const row = d ? jaw : frown;
        const k = row.findIndex((p) => p[2] >= z);
        const a = row[k - 1],
          b = row[k],
          w = (z - a[2]) / (b[2] - a[2]);
        return [a[0] + w * (b[0] - a[0]) + 1, a[1] + w * (b[1] - a[1]), z];
      };
      const a = i * 16 + 1,
        b = a + 9 - i;
      panel(rubber, s, [
        [section(a, 0), section(b, 0)],
        [section(a, 1), section(b, 1)],
      ]);
    }
    panel(white, s, [
      jaw,
      [
        [151, -68, 0],
        [145, -72, 20],
        [136, -78, 33],
        [121, -84, 54],
        [104, -88, 76],
        [87, -88, 89],
        [70, -87, 96],
        [48, -88, 108],
        [0, -90, 116],
      ],
      [
        [143, -81, 0],
        [142, -105, 20],
        [131, -117, 33],
        [118, -121, 54],
        [102, -120, 76],
        [83, -113, 89],
        [64, -105, 96],
        [44, -103, 108],
        [0, -100, 116],
      ],
      [
        [129, -133, 0],
        [123, -135, 20],
        [116, -138, 33],
        [96, -139, 54],
        [81, -130, 76],
        [70, -128, 89],
        [59, -117, 96],
        [38, -109, 108],
        [0, -104, 116],
      ],
    ]);
    panel(graphite, s, [
      [
        [73, 0, 98],
        [41, 14, 112],
      ],
      [
        [61, -38, 99],
        [31, -24, 111],
      ],
    ]);
    for (let i = 0; i < 6; i++) {
      const x = 42 + i * 5,
        z = 113 - i * 2.15;
      panel(0x202327, s, [
        [
          [x + 2, 11 - i * 2, z],
          [x, 12 - i * 2, z + 1],
        ],
        [
          [x - 9, -25 - i * 2, z],
          [x - 11, -24 - i * 2, z + 1],
        ],
      ]);
    }
    // Swept cheek tubes with inset blue vents and recessed circular filters.
    const path = new T.CatmullRomCurve3(
      [
        [-91, -71, 45],
        [-24, -69, 111],
        [37, -78, 109],
        [73, -102, 86],
        [78, -115, 65],
      ].map(([x, y, z]) => new T.Vector3(x, y, s * z)),
    );
    oval(white, -54, -70, s * 92, 49, 38, 34);
    head.add(new T.TubeGeometry(path, 32, 36, 16), white);
    for (let i = 0; i < 14; i++) {
      const t = 0.294 + i * 0.03;
      const ring = (u) => {
        const p = path.getPoint(u),
          v = path.getTangent(u);
        const out = new T.Vector3(-v.z * s, 0, v.x * s).normalize();
        const up = new T.Vector3().crossVectors(out, v).multiplyScalar(s);
        return [0.95, 0.75, 0.55, 0.35].map((a) => {
          const point = p
            .clone()
            .addScaledVector(out, 37 * Math.cos(a))
            .addScaledVector(up, 37 * Math.sin(a));
          return [point.x, point.y, s * point.z];
        });
      };
      panel(0x285995, s, [ring(t), ring(t + 0.014)]);
    }
    oval(white, 92, -111, s * 65, 43, 48, 53);
    for (const [x, r, c] of [
      [131, 23, 0xa5a5a2],
      [134, 19, graphite],
      [136, 13, rubber],
      [140, 9, 0x64666b],
      [142, 6, rubber],
    ])
      head.add(new T.CylinderGeometry(r, r + 2, 6, 20).rotateZ(-Math.PI / 2), c, x, -125, s * 55);
    oval(white, -41, 12, s * 117, 34, 36, 13);
    head.block(graphite, -42, 12, s * 130, 35, 19, 3, -0.08);
    for (let j = 0; j < 4; j++) head.block(rubber, -54 + j * 8, 12, s * 132, 3, 15, 3, -0.08);
    panel(graphite, s, [
      [
        [25, 85, 110],
        [-7, 86, 114],
      ],
      [
        [43, 56, 106],
        [-13, 53, 116],
      ],
    ]);
    // Rear trapezoids follow the curvature of the dome.
    const rear = (t, h, r = 0) => {
      const a = 0.27 + t * 0.4;
      return [
        -12 - 9 * h - (114 + 3 * h + r) * Math.cos(a) ** 0.9,
        104 - h * 42,
        (110 + 6 * h + r) * Math.sin(a) ** 0.9,
      ];
    };
    const arc = (h) => Array.from({ length: 7 }, (_, i) => rear(1 - i / 6, h));
    panel(graphite, s, [arc(0), arc(0.55), arc(1)]);
    for (let j = 0; j < 8; j++) {
      const a = 0.08 + j * 0.112;
      panel(
        rubber,
        s,
        [0.31, 0.86].map((h) => [rear(a + 0.052, h, 1), rear(a, h, 1)]),
      );
    }
  }
  oval(rubber, 132, -116, 0, 20, 33, 27);
  for (let i = -3; i <= 3; i++) {
    const h = 32 - i * i * 1.6;
    head.block(0x25272a, 151 - i * i * 0.72, -116, i * 6, 7, 2 * h, 3, 0.13);
  }
}
