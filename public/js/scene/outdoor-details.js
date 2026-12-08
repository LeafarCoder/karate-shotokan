import { beachHeight } from './beach-landscape.js';

// Distant landmarks and small edge details give the clearing a readable scale.
function headland(THREE, envGroup, std, cx, cz, height, radiusX, radiusZ, profile) {
  const heightAt = (x, z) => {
    const u = (x - cx) / radiusX,
      v = (z - cz) / radiusZ;
    const edge = 1 - u * u - v * v;
    if (edge <= 0) return -0.08;
    if (profile === 'low-ridge') {
      // Several low, uneven crests form a long rocky coastline.
      const crests = 0.65 + 0.35 * (0.5 + 0.5 * Math.sin(u * 8 + v * 3));
      return height * edge ** 0.9 * crests;
    }
    // A narrow, steep-sided cape with a flatter grassy summit.
    return height * (1 - (1 - edge) ** 3) * (0.9 + v * 0.06 + Math.sin(u * 5 + v * 4) * 0.04);
  };
  const geometry = new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2, 28, 40);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(cx, 0, cz);
  const positions = geometry.attributes.position,
    colors = [];
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i),
      z = positions.getZ(i),
      y = heightAt(x, z);
    positions.setY(i, y);
    const color = new THREE.Color(
      profile === 'low-ridge'
        ? y > 0.35
          ? 0x87887c
          : 0xb9a382
        : y > height * 0.72
          ? 0x717650
          : y > 0.3
            ? 0x726f65
            : 0xb9a382,
    );
    color.multiplyScalar(0.94 + 0.06 * Math.sin(x * 2.4 + z));
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, std({ vertexColors: true, roughness: 1 }));
  mesh.name = 'coastal-headland';
  mesh.userData.profile = profile;
  mesh.userData.center = [cx, cz];
  mesh.receiveShadow = true;
  envGroup.add(mesh);
  return heightAt;
}

function fallenLog(THREE, addM, std, x, z, length, angle, y = 0) {
  const bark = std({ color: 0x72604b, roughness: 1 });
  const wood = std({ color: 0xc3a57a, roughness: 1 });
  const log = addM(new THREE.CylinderGeometry(0.18, 0.24, length, 11), bark, x, y + 0.22, z, {
    rz: Math.PI / 2,
    ry: angle,
    cast: false,
    recv: true,
  });
  const axis = new THREE.Vector3(0, 1, 0).applyQuaternion(log.quaternion);
  for (const sign of [-1, 1]) {
    const end = new THREE.Vector3(x, y + 0.22, z).addScaledVector(
      axis,
      sign * (length / 2 + 0.005),
    );
    const cap = addM(
      new THREE.CircleGeometry(sign > 0 ? 0.18 : 0.24, 11),
      wood,
      end.x,
      end.y,
      end.z,
      { cast: false },
    );
    cap.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      axis.clone().multiplyScalar(sign),
    );
  }
}

function beachLandmarks({ THREE, envGroup, std, addM, rng }) {
  headland(THREE, envGroup, std, -43, -13, 2.4, 17, 18, 'low-ridge');
  const cliff = headland(THREE, envGroup, std, 48, -12, 3.8, 8.5, 19, 'steep-cape');
  const stone = std({ color: 0x6a6d65, roughness: 1, flatShading: true });
  const r = rng(125);
  // Irregular low reefs to the west; a few taller stacks below the eastern cape.
  for (let i = 0; i < 8; i++) {
    addM(
      new THREE.DodecahedronGeometry(0.65 + r() * 0.55, 1),
      stone,
      -29 - i * 2.7,
      0.12 + r() * 0.2,
      -11 - i * 1.6 + r() * 2,
      { s: [1.5, 0.4 + r() * 0.3, 1], ry: r() * 6, cast: false, recv: true },
    );
  }
  for (let i = 0; i < 3; i++) {
    addM(
      new THREE.DodecahedronGeometry(0.8 + r() * 0.4, 0),
      stone,
      38 + i * 2.7,
      0.3,
      -18 - i * 3.2,
      { s: [0.8, 1.2 + i * 0.2, 1], ry: r() * 6, cast: false, recv: true },
    );
  }
  // A small coastal beacon distinguishes the right-hand promontory.
  const x = 47,
    z = -8,
    y = cliff(x, z);
  const plaster = std({ color: 0xe7dfc8, roughness: 0.9 });
  const roof = std({ color: 0x8c4a3e, roughness: 0.9 });
  const dark = std({ color: 0x3f4b4d });
  addM(new THREE.CylinderGeometry(0.28, 0.4, 1.7, 12), plaster, x, y + 0.85, z, { cast: false });
  addM(new THREE.CylinderGeometry(0.38, 0.38, 0.1, 12), dark, x, y + 1.75, z, { cast: false });
  addM(new THREE.CylinderGeometry(0.23, 0.23, 0.34, 8), dark, x, y + 1.96, z, { cast: false });
  addM(new THREE.ConeGeometry(0.38, 0.25, 12), roof, x, y + 2.25, z, { cast: false });
  fallenLog(THREE, addM, std, -10.5, -4.5, 2.1, 0.35);
  // A weathered fence follows the inland dune edge, outside the practice area.
  const fence = std({ color: 0x9b896d, roughness: 1 });
  let previous;
  for (let i = 0; i < 9; i++) {
    const px = -12.5 - i * 0.45,
      pz = 6.5 + i * 1.5;
    const point = new THREE.Vector3(px, beachHeight(px, pz) + 0.65, pz);
    addM(new THREE.CylinderGeometry(0.045, 0.06, 0.95, 6), fence, px, point.y - 0.15, pz, {
      cast: false,
    });
    if (previous) {
      const rail = addM(
        new THREE.CylinderGeometry(0.025, 0.025, previous.distanceTo(point), 5),
        fence,
        (previous.x + point.x) / 2,
        (previous.y + point.y) / 2,
        (previous.z + point.z) / 2,
        { cast: false },
      );
      rail.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        point.clone().sub(previous).normalize(),
      );
    }
    previous = point;
  }
}

function forestDetails({ THREE, envGroup, std, addM, rng }) {
  const r = rng(52);
  fallenLog(THREE, addM, std, 9.5, 5, 3, -0.45);
  const bark = std({ color: 0x705840, roughness: 1 });
  const cut = std({ color: 0xba9e70, roughness: 1 });
  addM(new THREE.CylinderGeometry(0.36, 0.5, 0.65, 9), bark, -9, 0.325, 2, {
    cast: false,
    recv: true,
  });
  addM(new THREE.CircleGeometry(0.34, 16), cut, -9, 0.654, 2, { rx: -Math.PI / 2, cast: false });
  // A short woodland path leaves the clearing and vanishes between the trees.
  const trail = std({ color: 0x9b8e70, roughness: 1 });
  for (let i = 0; i < 16; i++) {
    const x = 5.8 + i * 0.65,
      z = 2.6 + Math.sin(i * 0.18) * 2.1;
    addM(new THREE.CircleGeometry(0.65, 10), trail, x, 0.006, z, {
      rx: -Math.PI / 2,
      cast: false,
      recv: true,
    });
  }
  // Fern-like leaf clusters, instanced so detail does not multiply draw calls.
  const vertices = [];
  for (let branch = 0; branch < 7; branch++) {
    const angle = (branch * Math.PI * 2) / 7;
    for (let leaf = 1; leaf <= 4; leaf++) {
      const t = leaf / 5,
        length = 0.6 * t,
        width = 0.16 * (1 - t);
      const cx = Math.cos(angle) * length,
        cz = Math.sin(angle) * length;
      vertices.push(
        cx,
        0.5 * Math.sin(t * 2),
        cz,
        cx - Math.sin(angle) * width,
        0.35 * Math.sin(t * 2),
        cz + Math.cos(angle) * width,
        cx + Math.cos(angle) * 0.14,
        0.5 * Math.sin(t * 2 + 0.2),
        cz + Math.sin(angle) * 0.14,
      );
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  const ferns = new THREE.InstancedMesh(
    geometry,
    std({ color: 0x436d3d, roughness: 1, side: THREE.DoubleSide }),
    180,
  );
  ferns.name = 'woodland-ferns';
  const transform = new THREE.Object3D();
  for (let i = 0; i < ferns.count; i++) {
    const a = r() * Math.PI * 2,
      distance = 9 + r() * 15;
    const x = Math.cos(a) * distance,
      z = 1.6 + Math.sin(a) * distance;
    transform.position.set(x, 0.012, z);
    // Leave the stream, its bridge, and the path open.
    if (Math.abs(z + 6.4) < 2.2 || (x > 5 && Math.abs(z - 4) < 1.6)) transform.position.z += 4.5;
    transform.rotation.y = r() * Math.PI * 2;
    transform.scale.setScalar(0.6 + r() * 1.1);
    transform.updateMatrix();
    ferns.setMatrixAt(i, transform.matrix);
  }
  ferns.instanceMatrix.needsUpdate = true;
  envGroup.add(ferns);
}

function createSkyLife({ THREE, envGroup, kind, rng }) {
  const coastal = kind === 'praia',
    r = rng(coastal ? 91 : 92);
  const cloudGeometry = new THREE.SphereGeometry(1, 14, 9);
  const cloudColors = [];
  const underside = new THREE.Color(coastal ? 0xcba6ac : 0xd2dfea);
  const sunlit = new THREE.Color(coastal ? 0xffddbe : 0xf9fbfa);
  for (let i = 0; i < cloudGeometry.attributes.position.count; i++) {
    const t = (cloudGeometry.attributes.position.getY(i) + 1) / 2;
    const color = underside.clone().lerp(sunlit, t);
    cloudColors.push(color.r, color.g, color.b);
  }
  cloudGeometry.setAttribute('color', new THREE.Float32BufferAttribute(cloudColors, 3));
  const clouds = new THREE.InstancedMesh(
    cloudGeometry,
    new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }),
    48,
  );
  clouds.name = 'distant-clouds';
  const transform = new THREE.Object3D();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4 + 0.25,
      radius = 85 + r() * 20;
    const x = Math.cos(angle) * radius,
      z = Math.sin(angle) * radius;
    const height = 3.6 + r() * 1.7;
    for (let puff = 0; puff < 6; puff++) {
      transform.position.set(
        x + (puff - 2.5) * 3.2,
        height + Math.sin((puff / 5) * Math.PI) * 1.1,
        z + Math.cos(puff) * 1.4,
      );
      transform.rotation.y = angle;
      transform.scale.set(3.2 + r() * 1.7, 1.1 + r() * 0.9, 2.4 + r() * 1.4);
      transform.updateMatrix();
      clouds.setMatrixAt(i * 6 + puff, transform.matrix);
    }
  }
  clouds.instanceMatrix.needsUpdate = true;
  envGroup.add(clouds);

  const wingGeometry = new THREE.BufferGeometry();
  wingGeometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [0, 0, 0, 0.42, 0.07, -0.05, 0.85, 0, 0.17, 0, 0, 0, 0.85, 0, 0.17, 0.18, 0, 0.13],
      3,
    ),
  );
  wingGeometry.computeVertexNormals();
  const feather = new THREE.MeshBasicMaterial({
    color: coastal ? 0x666168 : 0x46525b,
    side: THREE.DoubleSide,
  });
  const bodyGeometry = new THREE.SphereGeometry(1, 7, 5);
  const birds = Array.from({ length: 9 }, (_, i) => {
    const bird = new THREE.Group();
    bird.name = 'flying-bird';
    const body = new THREE.Mesh(bodyGeometry, feather);
    body.scale.set(0.08, 0.07, 0.24);
    const left = new THREE.Mesh(wingGeometry, feather),
      right = new THREE.Mesh(wingGeometry, feather);
    left.scale.x = -1;
    bird.add(body, left, right);
    bird.scale.setScalar(coastal ? 0.6 : 0.45);
    envGroup.add(bird);
    return {
      bird,
      left,
      right,
      phase: i * 0.54,
      radius: 25 + (i % 3) * 2.5,
      height: (coastal ? 2.6 : 3.1) + (i % 4) * 0.22,
    };
  });
  let time = 0;
  const update = (dt) => {
    time += dt;
    clouds.rotation.y = time * 0.0008;
    birds.forEach(({ bird, left, right, phase, radius, height }) => {
      const angle = time * 0.055 + phase;
      bird.position.set(
        Math.cos(angle) * radius,
        height + Math.sin(angle * 2) * 0.35,
        -3 + Math.sin(angle) * radius * 0.8,
      );
      bird.rotation.y = Math.atan2(-Math.sin(angle), Math.cos(angle) * 0.8);
      bird.rotation.z = Math.sin(angle) * 0.1;
      const flap = Math.sin(time * 3.5 + phase * 4) * 0.32;
      left.rotation.z = -flap;
      right.rotation.z = flap;
    });
  };
  update(0); // Reduced-motion users see a complete, static scene.
  return update;
}

export function createOutdoorDetails(dependencies) {
  if (dependencies.kind === 'praia') beachLandmarks(dependencies);
  else forestDetails(dependencies);
  return createSkyLife(dependencies);
}
