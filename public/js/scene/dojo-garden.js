// An enclosed tsuboniwa, seen through the dojo's open sliding entrance.
export function createDojoGarden({ THREE, envGroup, std, addM, ctex, ceilingGroup }) {
  const stone = std({ color: 0x92958b, roughness: 1, flatShading: true });
  const darkStone = std({ color: 0x555e56, roughness: 1 });
  const timber = std({ color: 0x493729, roughness: 0.95 });
  const moss = std({ color: 0x627349, roughness: 1 });
  const leaf = std({ color: 0x486144, roughness: 1 });
  const bamboo = std({ color: 0x74835a, roughness: 1 });
  const box = (w, h, d, mat, x, y, z) =>
    addM(new THREE.BoxGeometry(w, h, d), mat, x, y, z, { cast: false, recv: true });

  const gravel = ctex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#b7b4a1';
      ctx.fillRect(0, 0, w, h);
      // Fine deterministic grit and gently raked arcs, without a noisy large-scale pattern.
      for (let i = 0; i < 1600; i++) {
        const x = (i * 73.31) % w,
          y = (i * 47.17) % h;
        ctx.fillStyle = i % 2 ? '#c8c4b3' : '#a6a693';
        ctx.fillRect(x, y, 1.5, 1);
      }
      ctx.strokeStyle = '#a4a590';
      ctx.lineWidth = 1;
      for (let r = 28; r < 330; r += 13) {
        ctx.beginPath();
        ctx.arc(40, 100, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    },
    [2, 2],
  );
  box(4.8, 0.1, 5.4, std({ map: gravel, roughness: 1 }), -5.7, -0.07, -11.7);
  const plaster = std({ color: 0xb9b5a0, roughness: 1 });
  box(5.1, 3.8, 0.18, plaster, -5.7, 1.8, -14.45);
  [-8.2, -3.2].forEach((x) => {
    box(0.18, 3.8, 5.6, plaster, x, 1.8, -11.7);
    box(0.28, 0.14, 5.6, timber, x, 3.75, -11.7);
  });
  box(5.2, 0.14, 0.3, timber, -5.7, 3.75, -14.45);
  box(5, 0.38, 0.22, darkStone, -5.7, 0.09, -14.3);

  // A low engawa landing and irregular stones guide the eye into the courtyard.
  box(4.75, 0.1, 0.7, timber, -5.7, -0.015, -9.35);
  for (let i = 0; i < 5; i++) {
    addM(
      new THREE.CylinderGeometry(0.3, 0.34, 0.09, 9),
      stone,
      -5.55 + Math.sin(i * 1.4) * 0.27,
      0.01,
      -9.95 - i * 0.72,
      { cast: false, recv: true, s: [1.2, 1, 0.8], ry: i * 0.7 },
    );
  }
  const rock = (x, z, size, stretch = 1) => {
    addM(new THREE.DodecahedronGeometry(size, 1), darkStone, x, size * 0.32 - 0.03, z, {
      cast: false,
      recv: true,
      s: [stretch, 0.65, 0.85],
      ry: x,
    });
    addM(new THREE.SphereGeometry(size * 1.3, 12, 6), moss, x, -0.04, z, {
      cast: false,
      s: [1.3, 0.14, 1],
    });
  };
  rock(-7.3, -12.8, 0.6, 1.2);
  rock(-7.65, -12.05, 0.33);
  rock(-4, -13.6, 0.45);

  // Stone tōrō with a recessed warm chamber and a broad pagoda cap.
  const lx = -4.25,
    lz = -11.7;
  box(0.64, 0.13, 0.64, stone, lx, 0.05, lz);
  addM(new THREE.CylinderGeometry(0.1, 0.17, 0.65, 8), stone, lx, 0.43, lz, { cast: false });
  box(0.48, 0.1, 0.48, stone, lx, 0.8, lz);
  const glow = new THREE.MeshBasicMaterial({ color: 0xffdba0 });
  box(0.24, 0.26, 0.24, glow, lx, 0.98, lz);
  [-0.18, 0.18].forEach((dx) =>
    [-0.18, 0.18].forEach((dz) => box(0.08, 0.36, 0.08, stone, lx + dx, 1, lz + dz)),
  );
  addM(new THREE.ConeGeometry(0.52, 0.27, 4), stone, lx, 1.3, lz, { cast: false, ry: Math.PI / 4 });
  addM(new THREE.SphereGeometry(0.085, 10, 6), stone, lx, 1.49, lz, { cast: false });

  // Tsukubai basin: a stone ring contains still water below the rim.
  const bx = -7.25,
    bz = -10.6;
  addM(new THREE.CylinderGeometry(0.42, 0.48, 0.32, 14), darkStone, bx, 0.11, bz, { cast: false });
  addM(new THREE.TorusGeometry(0.32, 0.1, 8, 20), stone, bx, 0.28, bz, {
    cast: false,
    rx: -Math.PI / 2,
  });
  addM(
    new THREE.CircleGeometry(0.28, 24),
    std({ color: 0x536d65, roughness: 0.3, metalness: 0 }),
    bx,
    0.265,
    bz,
    { cast: false, rx: -Math.PI / 2 },
  );
  box(0.85, 0.035, 0.045, bamboo, bx, 0.39, bz);

  // Slender bamboo against the courtyard wall, with joint rings and leaf sprays.
  const leafGeo = new THREE.SphereGeometry(1, 8, 5);
  for (let i = 0; i < 7; i++) {
    const x = -7.75 + i * 0.27,
      z = -13.9 + (i % 3) * 0.13;
    const height = 2.25 + (i % 3) * 0.28;
    addM(new THREE.CylinderGeometry(0.027, 0.037, height, 7), bamboo, x, height / 2, z, {
      cast: false,
    });
    for (let y = 0.35; y < height; y += 0.38) {
      addM(new THREE.CylinderGeometry(0.041, 0.041, 0.025, 7), leaf, x, y, z, { cast: false });
    }
    for (let j = 0; j < 5; j++) {
      const side = j % 2 ? 1 : -1;
      addM(leafGeo, leaf, x + side * 0.14, height - 0.13 - j * 0.17, z + 0.06, {
        cast: false,
        s: [0.24, 0.035, 0.065],
        rz: side * 0.45,
        ry: j,
      });
    }
  }

  // A small pruned maple has layered burgundy foliage and a visible branching trunk.
  const bark = std({ color: 0x655044, roughness: 1 });
  addM(new THREE.CylinderGeometry(0.055, 0.1, 1.65, 9), bark, -6.6, 0.8, -12.6, {
    cast: false,
    rz: -0.1,
  });
  const maple = [0x824f3f, 0x985444, 0x75483b].map((color) => std({ color, roughness: 1 }));
  [
    [-0.5, 1.65, 0, 0.7],
    [0.45, 1.9, 0.15, 0.7],
    [0, 2.25, -0.1, 0.65],
    [-0.15, 1.85, 0.4, 0.6],
  ].forEach(([dx, y, dz, size], i) => {
    const branch = addM(
      new THREE.CylinderGeometry(0.025, 0.045, 0.75, 7),
      bark,
      -6.6 + dx / 2,
      y - 0.3,
      -12.6 + dz / 2,
      { cast: false },
    );
    branch.rotation.z = dx > 0 ? -0.65 : 0.65;
    addM(new THREE.IcosahedronGeometry(size, 2), maple[i % 3], -6.6 + dx, y, -12.6 + dz, {
      cast: false,
      s: [1, 0.48, 0.85],
    });
  });

  // Overcast courtyard light and broad ceiling fixtures keep sunlight off the floor.
  const gardenLight = new THREE.PointLight(0xe4ebe2, 0.55, 9, 2);
  gardenLight.position.set(-5.7, 3.4, -11.3);
  envGroup.add(gardenLight);
  const ceiling = new THREE.MeshBasicMaterial({ color: 0xffeed3 });
  [-3.6, 3.6].forEach((x) => {
    ceilingGroup.add(box(0.9, 0.08, 1.6, timber, x, 4.23, -1.5));
    ceilingGroup.add(box(0.78, 0.025, 1.48, ceiling, x, 4.18, -1.5));
    const light = new THREE.PointLight(0xffedda, 0.25, 10, 2);
    light.position.set(x, 3.9, -1.5);
    envGroup.add(light);
  });
}
