import { winterHeight } from './winter-mountains.js';

// The cutouts are individual sprays of needles or small leaves. Each tree
// has a three-dimensional structure, so its crown changes throughout an orbit.
export function foliageMap(THREE, name) {
  // Geometry-only tests run without an image decoder.
  if (!globalThis.document?.createElementNS) return null;
  const url = new URL('../../images/materials/' + name + '.webp', import.meta.url);
  return new THREE.TextureLoader().load(url.href);
}

// The renderer has a transparent canvas. Preserve the silhouette from
// alpha-test, but prevent intermediate mip alpha from punching through to the page.
export function opaqueFoliage(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <alphatest_fragment>',
    '#include <alphatest_fragment>\n diffuseColor.a = 1.;',
  );
}

function cedarMaterial(THREE, winter) {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    side: THREE.DoubleSide,
    map: foliageMap(THREE, winter ? 'snow-cedar' : 'cedar'),
    alphaTest: 0.39,
  });

  // Offset whorls on each individual and vary their opening angles,
  // crown profile and lean. Each branch remains attached to the stem.
  material.onBeforeCompile = (shader) => {
    opaqueFoliage(shader);
    shader.vertexShader =
      'attribute vec3 habit;\nattribute float whorl;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
          #include <begin_vertex>
          float angle=habit.x*sin(whorl*12.1+habit.y);
          float extent=(1.+habit.z*(whorl-.5))*(1.+.15*sin(whorl*27.+habit.y));
          transformed.xz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*position.xz*extent;
          transformed.y+=.21*length(position.xz)*sin(habit.y+whorl*5.);
          transformed.x+=.018*habit.x*position.y*position.y;
        `,
      );
  };
  return material;
}

function treeGeometry(THREE, random, winter) {
  const positions = [],
    colors = [],
    uv = [],
    whorls = [],
    indices = [];
  const point = (p, color, u, v, t) => {
    positions.push(...p);
    colors.push(color.r, color.g, color.b);
    uv.push(u, v);
    whorls.push(t);
  };
  const quad = (i) => indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  function stem(start, end, radius, tip) {
    const from = new THREE.Vector3(...start),
      to = new THREE.Vector3(...end);
    const axis = to.clone().sub(from).normalize();
    const right = axis
      .clone()
      .cross(new THREE.Vector3(0, 0, 1))
      .normalize();
    const up = right.clone().cross(axis);
    const shift = new THREE.Vector3();
    const base = positions.length / 3;
    for (let i = 0; i <= 7; i++) {
      const a = (i * Math.PI * 2) / 7;
      shift.copy(right).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
      const wood = new THREE.Color(0x584339).multiplyScalar(0.77 + random() * 0.33);
      point(from.clone().addScaledVector(shift, radius).toArray(), wood, 0.017, 0.01, 0);
      point(to.clone().addScaledVector(shift, tip).toArray(), wood, 0.017, 0.01, 0);
      if (i) quad(base + (i - 1) * 2);
    }
  }
  // Loft two intersecting sprays along each bough with a curved midrib.
  function bough(base, az, length, drop, width, t) {
    const dx = Math.cos(az),
      dz = Math.sin(az);
    const tint = new THREE.Color(winter ? 0xf4faff : 0x5a824b).multiplyScalar(
      0.73 + random() * 0.32 + t * 0.18,
    );
    const sag = (0.065 + random() * 0.16) * length;
    const roll = random() * 0.48;
    for (let side = 0; side < 2; side++) {
      const pitch = roll + (side ? 0.99 : -0.63);
      const n = positions.length / 3;
      for (let j = 0; j <= 2; j++) {
        const s = j * 0.5;
        const shade = tint.clone().multiplyScalar(0.48 + 0.47 * s);
        for (const sign of [-1, 1]) {
          const offset = sign * width * (j === 0 ? 0.81 : 1);
          point(
            [
              base[0] + s * length * dx - dz * offset * Math.cos(pitch),
              base[1] + drop * s - (j === 1 ? sag : 0) + offset * Math.sin(pitch),
              base[2] + s * length * dz + dx * offset * Math.cos(pitch),
            ],
            shade,
            sign > 0 ? 0.96 : 0.04,
            s,
            t,
          );
        }
        if (j) quad(n + 2 * j - 2);
      }
    }
  }
  if (winter) {
    stem([0, -0.3, 0], [0, 0.36, 0], 0.21, 0.121);
    stem([0, 0.34, 0], [0, 6.45, 0], 0.122, 0.012);
  } else stem([0, -0.3, 0], [0, 6.45, 0], 0.17, 0.012);
  const start = 0.95 + random() * 0.4;
  const count = 86 + Math.floor(random() * 18);
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const length = (1.68 * (1 - t) ** 0.72 + 0.05) * (0.51 + 0.65 * random());
    const drop = length * ((winter ? -0.52 : -0.33) + t * 0.6 + random() * 0.24);
    const y = start + (6.6 - start) * t + 0.08 * random();
    bough(
      [0, y, 0],
      i * 2.39996 + random() * 0.35,
      length,
      drop,
      length * (0.19 + random() * 0.15),
      t,
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('whorl', new THREE.Float32BufferAttribute(whorls, 1));
  geo.computeVertexNormals();
  return geo;
}

function grove(THREE, group, random, winter, name, locations) {
  const geometry = treeGeometry(THREE, random, winter);
  const trees = new THREE.InstancedMesh(geometry, cedarMaterial(THREE, winter), locations.length);
  trees.name = name;
  const dummy = new THREE.Object3D();
  const habits = [];
  locations.forEach(([x, y, z, scale], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.y = random() * 6.28;
    dummy.scale.set(scale * (0.59 + 0.61 * random()), scale, scale * (0.64 + 0.55 * random()));
    dummy.updateMatrix();
    trees.setMatrixAt(i, dummy.matrix);
    trees.setColorAt(
      i,
      new THREE.Color(winter ? 0xffffff : random() > 0.5 ? 0xc7dacc : 0xf3ebbb).multiplyScalar(
        0.8 + random() * 0.29,
      ),
    );
    habits.push((random() - 0.5) * 1.32, random() * 6.28, (random() - 0.5) * 1.2);
  });
  geometry.setAttribute('habit', new THREE.InstancedBufferAttribute(new Float32Array(habits), 3));
  group.add(trees);
}

export function addWoodland(THREE, group, random, winter) {
  const locations = [];
  for (let i = 0; i < (winter ? 95 : 90); i++) {
    const a = 2.39996 * i;
    const r = (winter ? 34 : 22) + random() * 20;
    const x = r * Math.cos(a),
      z = r * Math.sin(a);
    const scale = 0.74 + random() * 1.28;
    // Keep the approach clear. Fill this sector with smaller cedars
    // behind the bear instead of shifting full-sized trees uphill.
    if (winter && z < 0 && x > -18 && x < 9) continue;
    locations.push([x, winter ? winterHeight(x, z) : -0.65, z, scale]);
  }
  if (winter)
    for (let i = 0; i < 34; i++) {
      const x = -19 + i * 0.97 + random(),
        z = -59 - random() * 3.5;
      locations.push([x, winterHeight(x, z), z, 0.46 + random() * 0.61]);
    }
  grove(THREE, group, random, winter, winter ? 'snow-cedar-grove' : 'forest-ridgeline', locations);
}

export function snowCedars(THREE, group, random, locations) {
  grove(THREE, group, random, true, 'sanctuary-cedars', locations);
}
