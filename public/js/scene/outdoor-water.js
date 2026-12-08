// Shallow water ribbons stay outside the practice area and use lightweight moving textures.
export function waterRibbon(THREE, center, halfWidth, y, material, length = 48) {
  const positions = [],
    uvs = [],
    indices = [];
  const segments = 120;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments,
      x = (t - 0.5) * length;
    const z = center(x);
    positions.push(x, y, z - halfWidth, x, y, z + halfWidth);
    uvs.push(t, 0, t, 1);
    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

export function waterTexture(ctex, coastal = false) {
  return ctex(
    512,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = coastal ? '#557e88' : '#638d89';
      ctx.fillRect(0, 0, w, h);
      for (let row = 0; row < 20; row++) {
        ctx.strokeStyle = row % 3 ? 'rgba(217,236,221,.18)' : 'rgba(30,75,79,.2)';
        ctx.lineWidth = row % 3 ? 1 : 2;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 4) {
          const y = row * 7 + Math.sin((x / w) * Math.PI * 4 + row * 1.7) * 2.5;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    },
    coastal ? [36, 36] : [12, 1],
  );
}

export function createNatureStream({ THREE, envGroup, std, addM, ctex, rng }) {
  const center = (x) => -6.4 + Math.sin(x * 0.24) * 0.85 + Math.sin(x * 0.49) * 0.25;
  const water = waterTexture(ctex);
  const bank = waterRibbon(THREE, center, 1.15, 0.008, std({ color: 0x9b9980, roughness: 1 }));
  const stream = waterRibbon(
    THREE,
    center,
    0.78,
    0.021,
    std({ map: water, roughness: 0.38, metalness: 0 }),
  );
  envGroup.add(bank, stream);
  const rock = std({ color: 0x777e70, roughness: 1, flatShading: true });
  const moss = std({ color: 0x657947, roughness: 1 });
  const r = rng(39);
  for (let i = 0; i < 54; i++) {
    const x = -22 + i * 0.83,
      side = i % 2 ? -1 : 1;
    const z = center(x) + side * (0.9 + r() * 0.2);
    const size = 0.14 + r() * 0.2;
    addM(new THREE.DodecahedronGeometry(size, 0), i % 5 ? rock : moss, x, size * 0.35, z, {
      cast: false,
      recv: true,
      s: [1.4, 0.65, 1],
      ry: r() * 6,
    });
  }
  // Stepping stones downstream from the bridge.
  for (let i = 0; i < 5; i++) {
    const x = 3.2 + Math.sin(i) * 0.17,
      z = center(x) - 0.9 + i * 0.45;
    addM(new THREE.CylinderGeometry(0.26, 0.31, 0.1, 8), rock, x, 0.075, z, {
      cast: false,
      recv: true,
      s: [1.2, 1, 0.85],
      ry: i,
    });
  }
  const timber = std({ color: 0x77523b, roughness: 0.9 });
  const bridgeX = -5.3,
    bridgeZ = center(bridgeX);
  const arch = (t) => 0.12 + Math.sin(t * Math.PI) * 0.35;
  const rail = (a, b) => {
    const start = new THREE.Vector3(...a),
      end = new THREE.Vector3(...b);
    const mid = start.clone().add(end).multiplyScalar(0.5);
    const mesh = addM(
      new THREE.CylinderGeometry(0.035, 0.035, start.distanceTo(end), 7),
      timber,
      mid.x,
      mid.y,
      mid.z,
      { cast: false },
    );
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.sub(start).normalize());
  };
  for (let i = 0; i < 15; i++) {
    const t = i / 14;
    addM(new THREE.BoxGeometry(1.4, 0.09, 0.21), timber, bridgeX, arch(t), bridgeZ - 1.5 + t * 3, {
      cast: false,
      recv: true,
    });
  }
  [-0.66, 0.66].forEach((dx) => {
    for (let i = 0; i <= 6; i++) {
      const t = i / 6,
        z = bridgeZ - 1.5 + t * 3;
      addM(new THREE.BoxGeometry(0.07, 0.65, 0.07), timber, bridgeX + dx, arch(t) + 0.3, z, {
        cast: false,
      });
      if (i < 6)
        rail([bridgeX + dx, arch(t) + 0.62, z], [bridgeX + dx, arch((i + 1) / 6) + 0.62, z + 0.5]);
    }
  });
  // A low stone lantern at the near bank marks the bridge approach.
  const lx = -6.65,
    lz = bridgeZ + 1.6;
  addM(new THREE.CylinderGeometry(0.29, 0.38, 0.15, 8), rock, lx, 0.1, lz, { cast: false });
  addM(new THREE.CylinderGeometry(0.09, 0.15, 0.65, 8), rock, lx, 0.48, lz, { cast: false });
  addM(new THREE.BoxGeometry(0.42, 0.35, 0.42), rock, lx, 0.95, lz, { cast: false });
  addM(new THREE.PlaneGeometry(0.21, 0.18), std({ color: 0x363c32 }), lx, 0.96, lz + 0.215, {
    cast: false,
  });
  addM(new THREE.ConeGeometry(0.45, 0.22, 4), rock, lx, 1.25, lz, { cast: false, ry: Math.PI / 4 });
  addM(new THREE.SphereGeometry(0.07, 8, 6), rock, lx, 1.42, lz, { cast: false });
  return (dt) => {
    water.offset.x = (water.offset.x - dt * 0.025 + 1) % 1;
  };
}

export function createCoastalPines({ THREE, std, addM, heightAt = () => 0 }) {
  const bark = std({ color: 0x665342, roughness: 1 });
  const needles = std({ color: 0x3e5946, roughness: 1 });
  [
    [-10, 13, 1],
    [12, 16, -1],
    [-16, 24, 1],
    [18, 30, -1],
    [-5, 34, 1],
  ].forEach(([x, z, lean]) => {
    const groundY = heightAt(x, z);
    addM(new THREE.CylinderGeometry(0.11, 0.19, 2.5, 9), bark, x, groundY + 1.2, z, {
      rz: -lean * 0.17,
      cast: false,
    });
    for (let i = 0; i < 4; i++) {
      const dx = lean * (0.15 + i * 0.24);
      addM(
        new THREE.CylinderGeometry(0.045, 0.065, 0.8, 7),
        bark,
        x + dx,
        groundY + 1.7 + i * 0.28,
        z,
        {
          rz: lean * 0.95,
          cast: false,
        },
      );
      addM(
        new THREE.IcosahedronGeometry(0.85 - i * 0.09, 2),
        needles,
        x + dx + lean * 0.2,
        groundY + 2 + i * 0.27,
        z + Math.sin(i) * 0.3,
        { s: [1.35, 0.32, 0.85], cast: false },
      );
    }
  });
}
