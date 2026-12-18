import { pines } from './coastal-pines.js';

function ease(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Continuous shore, including the two headlands. The seaward face follows
// broken rock shelves, while the landward side broadens into low dunes.
export function beachHeight(x, z) {
  const dune = (cx, cz, w, d, h) => h * Math.exp(-(((x - cx) / w) ** 2) - ((z - cz) / d) ** 2);
  const inland =
    ease(7, 15, z) *
    (dune(-11, 16, 8, 8, 2.3) +
      dune(13, 19, 9, 10, 2.8) +
      dune(-23, 33, 15, 13, 3.8) +
      dune(21, 40, 17, 15, 4.1) +
      dune(-2, 49, 26, 14, 3.2));
  const shore = inland - 0.66 * ease(9, 12, -z);
  if (Math.abs(x) < 22 || z > 32) return shore;
  const east = x > 0;
  const along = z + (east ? 9 : 13);
  const cross = Math.abs(x) - (east ? 48 : 44) + 0.12 * along + 1.6 * Math.sin(along * 0.33);
  const weather =
    0.57 * Math.sin(0.82 * x + 0.46 * z) +
    0.27 * Math.cos(1.63 * z - 0.34 * x) +
    0.16 * Math.sin(x * 3.1 + z * 2.7);
  const radius =
    Math.hypot(cross / (east ? 13 : 18), along / (along > 0 ? 31 : 21)) + 0.064 * weather;
  const slope = ease(-3, 12, z);
  const plateau = 1 - ease(0.38, 1.04, radius);
  const ledge = 1 - ease(0.69, 1.19, radius);
  const relief = (east ? 4.7 : 2.6) * (0.74 * plateau + 0.26 * ledge);
  const roughness =
    weather * 0.57 + 0.44 * Math.sin(z * 0.29) + 0.23 * Math.sin(0.61 * z + 0.21 * x);
  const crest = relief + roughness * ease(0, 1.5, relief) * ease(0.8, 5, Math.hypot(x - 47, z + 8));
  const apron = dune(east ? 42 : -42, 6, 12, 10, 1.55);
  return (
    shore +
    crest * (1 - 0.59 * slope) +
    apron * ease(-9, 2, z) * ease(32, 23, z) * ease(22, 31, Math.abs(x))
  );
}

function shoreGeometry(THREE) {
  // Reserve the smaller cells for the cliff and intertidal zone.
  const axis = (first, ranges) => {
    const values = [first];
    for (const [end, n] of ranges) {
      const start = values[values.length - 1];
      for (let i = 1; i <= n; i++) values.push(start + ((end - start) * i) / n);
    }
    return values;
  };
  const xs = axis(-100, [
    [-61, 7],
    [-24, 32],
    [29, 34],
    [62, 47],
    [100, 7],
  ]);
  const zs = axis(-43, [
    [-28, 7],
    [-9, 24],
    [13, 27],
    [45, 22],
    [131, 14],
  ]);
  const geo = new THREE.PlaneGeometry(1, 1, xs.length - 1, zs.length - 1);
  const { position, uv } = geo.attributes;
  const colors = [],
    land = [];
  for (let i = 0; i < position.count; i++) {
    const x = xs[i % xs.length],
      z = zs[Math.floor(i / xs.length)],
      y = beachHeight(x, z);
    position.setXYZ(i, x, y, z);
    uv.setXY(i, 0.5 + x / 200, (131 - z) / 140);
    let light = 1;
    for (const [px, pz, lean, angle, scale] of pines) {
      const dx = x - px,
        dz = z - pz;
      const canopy =
        ((dx - lean * Math.cos(angle) - 0.63) / 2.75) ** 2 +
        ((dz + lean * Math.sin(angle) - 2.15) / 3.45) ** 2;
      light -= 0.36 * Math.exp(-canopy / scale) + 0.33 * Math.exp(-(dx * dx + dz * dz) / 1.44);
    }
    // Ground contact under the tower and its landward shadow.
    light -=
      0.46 * Math.exp(-((x - 47) ** 2 + (z + 8) ** 2)) +
      0.21 * Math.exp(-((x - 47.4) ** 2 + (z + 6.6) ** 2 * 0.36));
    light = Math.max(0.31, light);
    colors.push(light, light, light);
  }
  geo.computeVertexNormals();
  const normal = geo.attributes.normal;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i),
      y = position.getY(i);
    const area = ease(23, 32, Math.abs(x)) * (1 - ease(5, 22, z));
    const rock = area * ease(0.08, 1.3, y);
    const turf = area * ease(0.42, 2.38, y) * ease(0.73, 0.974, normal.getY(i));
    land.push(rock, turf, y);
  }
  geo.setAttribute('coast', new THREE.Float32BufferAttribute(land, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}

// Share the reef scan with the headland. Most pixels on the practice beach
// need only the existing sand texture.
function coastMaterial(material) {
  material.vertexColors = true;
  material.userData.reef = { value: null };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.reef = material.userData.reef;
    shader.vertexShader =
      'attribute vec3 coast; varying vec3 shore;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n shore=coast;',
      );
    shader.fragmentShader =
      'uniform sampler2D reef; varying vec3 shore;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
     #include <map_fragment>
     if(shore.x>.001){
       vec2 ledgeUV=vec2(groundXZ.y+.29*groundXZ.x,shore.z+.56*abs(groundXZ.x))*.134;
       vec3 shelf=texture2D(reef,ledgeUV).rgb;
       float lichen=grain(groundXZ*.83);
       float grass=smoothstep(.21,.88,shore.y+.83*(lichen-.5));
       float seam=sin(shore.z*9.+groundXZ.y*.81+lichen*2.7);
       vec3 bedrock=shelf*vec3(1.28,1.29,1.31)*(.98+.14*seam);
       vec3 turf=vec3(.39,.455,.238)*(.65+.77*lichen);
       diffuseColor.rgb=mix(diffuseColor.rgb,mix(bedrock,turf,grass),shore.x);
     }`,
      );
  };
}
export function createBeachLandscape({ THREE, envGroup, std, sandMaterial, rng }) {
  const geometry = shoreGeometry(THREE);
  coastMaterial(sandMaterial);
  const sand = new THREE.Mesh(geometry, sandMaterial);
  sand.name = 'beach-dunes';
  sand.receiveShadow = true;
  envGroup.add(sand);

  // Small asymmetric tussocks of marram grass share one batch.
  const blades = [];
  for (let i = 0; i < 11; i++) {
    const angle = i * 2.4;
    const dx = Math.cos(angle),
      dz = Math.sin(angle);
    blades.push(
      -dz * 0.018,
      0,
      dx * 0.018,
      dz * 0.018,
      0,
      -dx * 0.018,
      dx * (0.18 + 0.09 * Math.sin(i)) + 0.06,
      0.23 + (i % 4) * 0.078,
      dz * 0.21 + 0.085,
    );
  }
  const grassGeometry = new THREE.BufferGeometry();
  grassGeometry.setAttribute('position', new THREE.Float32BufferAttribute(blades, 3));
  grassGeometry.computeVertexNormals();
  const grass = new THREE.InstancedMesh(
    grassGeometry,
    std({ color: 0xffffff, side: THREE.DoubleSide, roughness: 1 }),
    520,
  );
  grass.name = 'dune-grass';
  const r = rng(73),
    transform = new THREE.Object3D();
  for (let i = 0; i < grass.count; i++) {
    const cape = i >= 332;
    const z = cape ? -19 + 27 * r() : 9 + r() * 37;
    const x = cape ? 40 + r() * 9 : (i % 2 ? -1 : 1) * (5.5 + r() * 27);
    grass.setColorAt(i, new THREE.Color([0x999851, 0xa69158, 0x737943, 0x858442][i % 4]));
    transform.position.set(x, beachHeight(x, z) - (cape ? 0.14 : 0.042), z);
    transform.rotation.set(0, r() * Math.PI * 2, 0);
    transform.scale.setScalar((cape ? 0.77 : 1) * (0.59 + r() * 0.91));
    transform.updateMatrix();
    grass.setMatrixAt(i, transform.matrix);
  }
  grass.instanceMatrix.needsUpdate = true;
  grass.receiveShadow = true;
  envGroup.add(grass);

  // A modest beach access path disappears between the dunes, behind the athlete.
  const timber = std({ color: 0x9a8467, roughness: 1 });
  const boards = new THREE.InstancedMesh(new THREE.BoxGeometry(1.35, 0.07, 0.35), timber, 44);
  boards.name = 'dune-boardwalk';
  boards.receiveShadow = true;
  envGroup.add(boards);
  for (let i = 0; i < boards.count; i++) {
    const z = 8.5 + i * 0.42;
    const x = 1.8 + Math.sin((z - 8) * 0.14) * 1.5;
    const dx = 0.21 * Math.cos((z - 8) * 0.14);
    transform.scale.set(1, 1, 1);
    transform.position.set(x, beachHeight(x, z) + 0.045, z);
    transform.rotation.set(
      -Math.atan((beachHeight(x, z + 0.2) - beachHeight(x, z - 0.2)) / 0.4),
      Math.atan(dx),
      0,
    );
    transform.updateMatrix();
    boards.setMatrixAt(i, transform.matrix);
    boards.setColorAt(i, new THREE.Color(0xffffff).multiplyScalar(0.84 + 0.19 * r()));
  }
  return beachHeight;
}
