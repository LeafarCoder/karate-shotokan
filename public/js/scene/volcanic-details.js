// A river skirts the kata shoulder before spilling over the mountain's front.
export const LAVA_RIVER = [
  [-4.3, 0.05, -3.4],
  [-5.1, 0.03, -0.5],
  [-4.6, 0.01, 2.8],
  [-3.6, -0.02, 4.6],
  [0, -0.04, 4.65],
  [3.8, -0.08, 4.6],
  [5.8, -4.8, 7.5],
  [8.8, -11, 12],
  [12, -21, 20],
  [17, -35, 29],
];

export function riverBankHeight(x, z, original) {
  let nearest = Infinity,
    bed = original;
  for (let i = 1; i < LAVA_RIVER.length; i++) {
    const a = LAVA_RIVER[i - 1],
      b = LAVA_RIVER[i];
    const dx = b[0] - a[0],
      dz = b[2] - a[2];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz)));
    const distance = Math.hypot(x - a[0] - t * dx, z - a[2] - t * dz);
    if (distance < nearest) {
      nearest = distance;
      bed = a[1] + (b[1] - a[1]) * t - 0.1;
    }
  }
  if (nearest >= 1.15) return original;
  const t = Math.max(0, Math.min(1, (1.15 - nearest) / 0.7));
  const shoulder = Math.max(
    0,
    Math.min(1, Math.max(Math.abs(x + 0.15) - 2.45, Math.abs(z - 0.6) - 3.45) / 0.5),
  );
  return (
    original + (bed - original) * t * t * (3 - 2 * t) * shoulder * shoulder * (3 - 2 * shoulder)
  );
}

export function createVolcanicDetails({
  THREE,
  envGroup,
  std,
  addM,
  random,
  heightAt,
  lavaMaterial,
}) {
  const curve = new THREE.CatmullRomCurve3(
    LAVA_RIVER.map((p) => new THREE.Vector3(...p)),
    false,
    'centripetal',
  );
  function ribbon(width, material, lift) {
    const positions = [],
      uvs = [],
      indices = [];
    for (let i = 0; i <= 180; i++) {
      const p = curve.getPoint(i / 180),
        tangent = curve.getTangent(i / 180);
      const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      for (const side of [-1, 1]) {
        positions.push(p.x + normal.x * width * side, p.y + lift, p.z + normal.z * width * side);
        uvs.push((side + 1) / 2, i / 18);
      }
      if (i < 180) {
        const a = i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return addM(geometry, material, 0, 0, 0, { cast: false });
  }
  const rock = std({ color: 0x211d27, roughness: 1, flatShading: true, side: THREE.DoubleSide });
  ribbon(0.65, rock, -0.06).name = 'lava-river-bed';
  const riverMaterial = lavaMaterial(THREE);
  riverMaterial.side = THREE.DoubleSide;
  const river = ribbon(0.38, riverMaterial, 0.02);
  river.name = 'lava-stream';
  river.userData.nearbyRiver = true;

  // Shared geometry makes a dense, uneven scree field cheap on phone GPUs.
  const stones = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), rock, 220);
  stones.name = 'volcanic-scree';
  const columns = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.22, 0.3, 1, 6),
    std({ color: 0x453b46, roughness: 1, flatShading: true }),
    56,
  );
  columns.name = 'basalt-columns';
  const dummy = new THREE.Object3D();
  let count = 0;
  for (let i = 0; i < 500 && count < stones.count; i++) {
    const angle = random() * Math.PI * 2,
      radius = 5 + random() * 25;
    const x = Math.cos(angle) * radius,
      z = Math.sin(angle) * radius;
    if ((Math.abs(x) < 3.5 && z > -4 && z < 4.6) || Math.hypot(x + 2.8, z + 7.2) < 5) continue;
    const y = heightAt(x, z);
    // Leave the molten channel visible between its irregular banks.
    if (Math.abs(riverBankHeight(x, z, y - 3) - (y - 3)) > 1) continue;
    const size = 0.15 + random() * 0.8;
    dummy.position.set(x, y + size * 0.15, z);
    dummy.rotation.set(random(), random() * 6, random());
    dummy.scale.set(size * (1 + random()), size * (0.6 + random()), size);
    dummy.updateMatrix();
    stones.setMatrixAt(count++, dummy.matrix);
  }
  stones.count = count;
  envGroup.add(stones);
  const outcrops = [
    [-6.4, 1],
    [6.8, 2],
    [-7, -2],
    [6, 6],
    [9, 9],
    [-10, 9],
    [7, -10],
  ];
  for (let i = 0; i < columns.count; i++) {
    const [anchorX, anchorZ] = outcrops[Math.floor(i / 8)];
    const x = anchorX + (random() - 0.5) * 0.7,
      z = anchorZ + (random() - 0.5) * 1.3;
    // Low outcrops on the outer slopes preserve sightlines in every camera view.
    const height = 0.45 + random() * 0.6;
    dummy.position.set(x, heightAt(x, z) + height * 0.48, z);
    dummy.rotation.set(0, random(), 0.12 * (random() - 0.5));
    dummy.scale.set(0.7 + random(), height, 0.7 + random());
    dummy.updateMatrix();
    columns.setMatrixAt(i, dummy.matrix);
  }
  envGroup.add(columns);

  const hot = new THREE.MeshBasicMaterial({ color: 0xf46d26 });
  for (let i = 0; i < 16; i++) {
    const angle = random() * Math.PI * 2,
      distance = 7 + random() * 17;
    const x = Math.cos(angle) * distance,
      z = Math.sin(angle) * distance;
    if (Math.hypot(x + 2.8, z + 7.2) < 5 || (Math.abs(x) < 3.5 && z < 4.6 && z > -4)) continue;
    const points = [];
    for (let j = 0; j < 5; j++) {
      const px = x + j * 0.16,
        pz = z + Math.sin(j * 1.7 + i) * 0.25;
      points.push(new THREE.Vector3(px, heightAt(px, pz) + 0.05, pz));
    }
    const mesh = addM(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 12, 0.025, 3, false),
      hot,
      0,
      0,
      0,
      { cast: false },
    );
    mesh.name = 'volcanic-fissure';
  }
  return { riverMaterial };
}
