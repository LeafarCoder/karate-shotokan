// A few close-reading details at the edges, with an open centre for training.
export function createSceneAccents({
  THREE,
  envGroup,
  std,
  addM,
  kind,
  surfaces = null,
  heightAt = () => 0,
}) {
  const dummy = new THREE.Object3D();
  function batch(name, geometry, material, items) {
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    mesh.name = name;
    items.forEach((item, i) => {
      dummy.position.set(...item.p);
      dummy.scale.set(...item.s);
      dummy.rotation.set(...(item.r || [0, 0, 0]));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (item.color !== undefined) mesh.setColorAt(i, new THREE.Color(item.color));
    });
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    envGroup.add(mesh);
    return mesh;
  }
  if (kind === 'dojo') {
    const wood = surfaces?.wood || std({ color: 0x684d35, roughness: 0.95 });
    // A compact bench against the side wall, with a folded training towel.
    const pieces = [
      { p: [8.25, 0.48, 2.4], s: [0.55, 0.1, 1.9] },
      ...[1.72, 3.08].map((z) => ({ p: [8.25, 0.23, z], s: [0.36, 0.45, 0.12] })),
      { p: [8.25, 0.22, 2.4], s: [0.12, 0.1, 1.5] },
    ];
    batch('dojo-side-bench', new THREE.BoxGeometry(1, 1, 1), wood, pieces);
    const fabric = surfaces?.cloth || std({ color: 0xd9d3c3, roughness: 1 });
    batch('dojo-folded-towel', new THREE.BoxGeometry(1, 1, 1), fabric, [
      { p: [8.25, 0.563, 2.96], s: [0.36, 0.065, 0.37] },
      { p: [8.25, 0.603, 2.96], s: [0.33, 0.025, 0.35] },
    ]);
  } else if (kind === 'praia') {
    // Low shell fans and weathered seaweed stems in two shoreline pockets.
    const vertices = [];
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 12,
        b = ((i + 1) * Math.PI) / 12;
      vertices.push(
        0,
        0.015,
        0,
        Math.cos(a) * 0.12,
        0.025 + Math.sin(a * 6) * 0.008,
        Math.sin(a) * 0.14,
        Math.cos(b) * 0.12,
        0.025 + Math.sin(b * 6) * 0.008,
        Math.sin(b) * 0.14,
      );
    }
    const shell = new THREE.BufferGeometry();
    shell.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    shell.computeVertexNormals();
    const items = [],
      stems = [];
    for (let i = 0; i < 24; i++) {
      const sign = i % 2 ? 1 : -1,
        x = sign * (8.4 + (i % 6) * 0.23),
        z = -7.2 + Math.sin(i * 2.7) * 0.55,
        size = 0.65 + (i % 4) * 0.2;
      items.push({
        p: [x, heightAt(x, z) + 0.006, z],
        s: [size, size, size],
        r: [0, i * 2.4, 0],
        color: i % 3 ? 0xc1b39b : 0xe1d0b1,
      });
      if (i % 2 === 0)
        stems.push({
          p: [x + 0.2, heightAt(x, z) + 0.025, z + 0.3],
          s: [0.016, 0.22 + (i % 3) * 0.06, 0.016],
          r: [Math.PI / 2, 0, i],
        });
    }
    batch(
      'shoreline-shells',
      shell,
      std({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide }),
      items,
    );
    batch(
      'shoreline-wrack',
      new THREE.CylinderGeometry(0.6, 1, 1, 5),
      std({ color: 0x7d7655, roughness: 1 }),
      stems,
    );
  } else if (kind === 'vulcao') {
    const items = [],
      anchors = [
        [-9.6, 1],
        [6.8, 2],
        [-8.3, -2],
        [7, -10],
      ];
    for (let i = 0; i < 48; i++) {
      const [ax, az] = anchors[i % anchors.length],
        a = i * 2.4,
        d = 0.25 + (i % 7) * 0.09;
      const x = ax + Math.cos(a) * d,
        z = az + Math.sin(a) * d;
      items.push({
        p: [x, heightAt(x, z) + 0.018, z],
        s: [0.07 + (i % 3) * 0.025, 0.018, 0.1],
        r: [0, a, 0],
        color: i % 3 ? 0x766c47 : 0x968252,
      });
    }
    batch(
      'volcanic-mineral-crust',
      new THREE.DodecahedronGeometry(1, 0),
      std({ color: 0xffffff, roughness: 1, flatShading: true }),
      items,
    );
  } else if (kind === 'neve') {
    const items = [];
    // A sparse trail approaches the torii, well beyond the training clearing.
    for (let step = 0; step < 18; step++) {
      const x = 6 + Math.sin(step * 0.3) * 0.22,
        z = -18 + step * 0.43;
      for (const side of [-1, 1])
        items.push({
          p: [x + side * 0.12, heightAt(x, z) + 0.001, z + side * 0.14],
          s: [0.065, 0.003, 0.13],
          r: [0, side * 0.12, 0],
        });
    }
    batch(
      'snow-approach-footprints',
      new THREE.SphereGeometry(1, 9, 5),
      std({ color: 0xaebfcd, roughness: 1 }),
      items,
    );
  }
}
