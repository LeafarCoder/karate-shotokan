import { softShadows } from './training-light.js';
// A weathered outcrop. Displace a rounded, split stone along several bedding
// planes, with finer erosion on the silhouette. No random calls in the render loop.
export function stoneGeometry(THREE, radius, seed = 0, detail = 5) {
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const p = geo.attributes.position;
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const seam = y + 0.23 * x - 0.17 * z;
    const fracture = Math.sin(seam * 14 + seed + 2 * x * z);
    const eroded =
      1 +
      0.096 * Math.sin(5 * x + seed) * Math.cos(6 * z + 2 * y) +
      0.046 * fracture +
      0.035 * Math.sin(x * 12 - y * 7 + seed) * Math.cos(z * 11);
    const crown = Math.min(y * eroded, 0.69 + 0.16 * z - 0.15 * x + 0.051 * Math.sin(x * 7 + seed));
    p.setXYZ(i, radius * (x * eroded + 0.19 * y), radius * crown, radius * z * eroded);
    const occlusion = 0.51 + 0.48 * THREE.MathUtils.smoothstep(y, -0.48, 0.57) + fracture * 0.05;
    colors.push(occlusion, occlusion, occlusion);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  // Polyhedron UV seams duplicate positions. Blend neighbouring face normals
  // at those positions, leaving a little definition along each fracture.
  const normals = geo.attributes.normal,
    accumulated = new Map(),
    keys = [];
  const normal = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 10000)).join('/');
    if (!accumulated.has(key)) accumulated.set(key, new THREE.Vector3());
    accumulated.get(key).add(normal.fromBufferAttribute(normals, i));
    keys.push(key);
  }
  for (let i = 0; i < p.count; i++) {
    normal
      .fromBufferAttribute(normals, i)
      .lerp(accumulated.get(keys[i]).normalize(), 0.79)
      .normalize();
    normals.setXYZ(i, normal.x, normal.y, normal.z);
  }
  geo.userData.stone = true;
  return geo;
}

// Load only the active scene's scans. A material keeps its procedural colour
// until the local image is decoded, including on an interrupted offline load.
export function applyScans(THREE, group, kind, renderer) {
  const loader = new THREE.TextureLoader();
  const maps = new Map(),
    seen = new Set();
  function texture(asset, s, t, assign) {
    const id = [asset, s, t].join('/');
    if (!maps.has(id)) {
      const waiting = [];
      maps.set(id, waiting);
      loader.load(
        new URL('../../images/materials/' + asset + '.webp', import.meta.url).href,
        (map) => {
          map.wrapS = map.wrapT = THREE.RepeatWrapping;
          map.repeat.set(s, t);
          map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
          for (const commit of waiting) commit(map);
        },
      );
    }
    maps.get(id).push(assign);
  }
  group.traverse((mesh) => {
    const m = mesh.material;
    if (seen.has(m)) return;
    if (mesh.name === 'volcanic-caldera-ridge') {
      // Share the summit's basalt scan across the distant ridgelines.
      seen.add(m);
      texture('dark_rock_02-normal', 36, 36, (map) => {
        m.uniforms.basalt.value = map;
      });
      return;
    }
    if (!m?.isMeshStandardMaterial) return;
    const surface = (name, s, t, strength, r, g, b) => {
      seen.add(m);
      texture(name, s, t, (map) => {
        m.map?.dispose();
        m.map = map;
        m.color.setRGB(r, g, b);
        m.needsUpdate = true;
      });
      if (strength)
        texture(name + '-normal', s, t, (map) => {
          m.normalMap = map;
          m.normalScale.setScalar(strength);
          m.needsUpdate = true;
        });
    };
    if (mesh.userData.stoneLantern) {
      if (kind === 'neve') surface('dark_rock_02', 2, 1, 0.43, 2.1, 2.31, 2.58);
      else surface('mossy_rock', 2, 1, 0.46, 1.85, 1.8, 1.66);
    } else if (mesh.geometry.userData.stone) {
      // Bank cobbles carry per-instance tint.
      m.vertexColors = true;
      m.flatShading = false;
      if (kind === 'vulcao') surface('dark_rock_02', 2, 1, 0.92, 1.22, 1.2, 1.24);
      else if (kind === 'praia') surface('seaside_rock', 2, 1, 0.85, 1.62, 1.65, 1.69);
      else {
        const gain = mesh.instanceColor ? 2.16 : 1.04;
        surface('mossy_rock', 2, 1, 0.74, gain, gain, gain);
      }
    } else
      switch (mesh.name) {
        case 'fortress-masonry':
          surface('old_stone_wall_02', 1, 1, 0.48, 1.72, 1.97, 2.37);
          texture('defense_wall_02', 1, 1, (map) => {
            m.userData.erosion.value = map;
            m.defines.FORT_EROSION = 1;
            m.needsUpdate = true;
          });
          break;
        case 'beach-dunes':
          texture('seaside_rock', 2, 1, (map) => {
            m.userData.reef.value = map;
            m.defines.COAST_ROCK = 1;
            m.needsUpdate = true;
          });
          surface('coast_sand_01', 31, 22, 0.31, 1.57, 1.61, 1.67);
          break;
        case 'coastal-pine-trunk':
          surface('japanese_cedar_bark', 1, 1, 0.76, 1.09, 0.98, 0.92);
          break;
        case 'fallen-log':
          surface('japanese_cedar_bark', 1, 1, 0.65, 1.53, 1.39, 1.28);
          break;
        case 'forest-floor':
          surface('forest_ground_05', 74, 74, 0.68, 1.49, 1.62, 1.83);
          break;
        case 'hearth-stones':
          surface('dark_rock_02', 2, 1, 0.6, 2.77, 2.28, 1.97);
          break;
        case 'shrine-approach':
          surface('dark_rock_02', 2, 1, 0.32, 1.65, 1.85, 2.07);
          break;
        case 'winter-clearing':
          surface('snow_02', 31, 31, 0.265, 1.01, 1.17, 1.32);
          break;
        case 'forest-branches':
          surface('japanese_cedar_bark', 1, 1, 0.85, 3.8, 4.6, 5.5);
          break;
        case 'volcanic-mountain':
          surface('dark_rock_02', 36, 36, 0.94, 3.35, 3.47, 3.78);
          break;
        case 'dojo-wood-floor':
          // The scan and its grain relief must share exactly the same joints.
          m.roughnessMap = null;
          m.roughness = 0.91;
          texture('wood_floor', 7, 6, (map) => {
            m.map.dispose();
            m.bumpMap.dispose();
            m.map = m.bumpMap = map;
            m.bumpScale = 0.003;
            m.color.setRGB(1.25, 1.24, 1.19);
            m.needsUpdate = true;
          });
          break;
      }
  });
}

// A single batch of projected contact patches anchors the forest beyond
// the moving directional shadow camera. Each trunk also has a longer umbra.
export function landscapeContacts(THREE, group, kind) {
  const instances = [];
  const matrix = new THREE.Matrix4(),
    point = new THREE.Vector3(),
    patch = new THREE.Object3D();
  function stamp(x, y, z, width, length, angle) {
    patch.position.set(x, y + 0.008, z);
    patch.scale.set(width, 1, length);
    patch.rotation.y = angle;
    patch.updateMatrix();
    instances.push(patch.matrix.clone());
  }
  for (const mesh of group.children) {
    if (mesh.name === 'fallen-log') {
      stamp(
        mesh.position.x,
        0,
        mesh.position.z,
        mesh.geometry.parameters.height * 2,
        1.7,
        mesh.rotation.y,
      );
    } else if (mesh.name === 'forest-bridge') {
      mesh.getMatrixAt(7, matrix);
      point.setFromMatrixPosition(matrix);
      stamp(point.x, 0.021, point.z, 3, 6.8, 0);
    } else if (mesh.userData.stoneLantern) {
      stamp(mesh.position.x, mesh.position.y + 0.012, mesh.position.z, 2.4, 2.35, 0);
    } else if (mesh.name === 'forest-branches') {
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        point.set(0, -0.5, 0).applyMatrix4(matrix);
        if (Math.abs(point.y) > 0.01 || matrix.elements[5] < 1) continue;
        stamp(point.x, 0, point.z, 2.9, 3.8, 0.9);
        stamp(point.x - 0.86, 0, point.z - 0.57, 1.08, 6.2, 0.98);
      }
    } else if (mesh.name === 'sanctuary-cedars' || mesh.name === 'snow-cedar-grove') {
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        point.setFromMatrixPosition(matrix);
        const radius = matrix.elements[5];
        stamp(point.x, point.y + 0.074, point.z, 5.75 * radius, 6.9 * radius, -0.86);
      }
    } else if (mesh.name === 'woodland-bank-stones') {
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        point.setFromMatrixPosition(matrix);
        if (Math.abs(point.x) > 29) continue;
        stamp(point.x, 0.021, point.z, 8 * matrix.elements[5], 5 * matrix.elements[5], 0);
      }
    } else if (kind === 'natureza' && mesh.geometry?.userData.stone) {
      mesh.geometry.computeBoundingSphere();
      const r = mesh.geometry.boundingSphere.radius;
      stamp(mesh.position.x - 0.12, 0, mesh.position.z - 0.08, 4.6 * r, 3.9 * r, mesh.rotation.y);
    }
  }
  if (!instances.length) return;
  const shadows = softShadows(THREE, instances.length);
  shadows.name = 'landscape-contacts';
  instances.forEach((v, i) => shadows.setMatrixAt(i, v));
  group.add(shadows);
}
