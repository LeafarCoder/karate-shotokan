import { capeOffset } from './coastal-surf.js';
import { pines } from './coastal-pines.js';

function ease(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Continuous shore, including the two headlands. The seaward face follows
// broken rock shelves, while the landward side broadens into low dunes.
export function beachHeight(worldX, z) {
  const dune = (cx, cz, w, d, h) => h * Math.exp(-(((worldX - cx) / w) ** 2) - ((z - cz) / d) ** 2);
  const inland =
    ease(7, 15, z) *
    (dune(-11, 16, 8, 8, 2.3) +
      dune(13, 19, 9, 10, 2.8) +
      dune(-23, 33, 15, 13, 3.8) +
      dune(21, 40, 17, 15, 4.1) +
      dune(-2, 49, 26, 14, 3.2));
  const shore = inland - 0.66 * ease(9, 12, -z);
  if (Math.abs(worldX) < 22 + capeOffset || z > 32) return shore;
  // Evaluate the cliff in its original coordinates so its fissures and ledges move together.
  const x = worldX - Math.sign(worldX) * capeOffset;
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
  // The upper shelf ends abruptly below the lighthouse. A lower shelf
  // slopes into the wash. Both share the same continuous terrain mesh.
  const ledge = 1 - ease(0.69, 1.19, radius);
  const relief = east
    ? 3.41 * (1 - ease(0.39, 0.77, radius)) + 1.48 * ledge + 0.79 * (1 - ease(0.72, 0.93, radius))
    : 2.6 * (0.74 * (1 - ease(0.38, 1.04, radius)) + 0.26 * ledge);
  const roughness =
    weather * 0.57 + 0.44 * Math.sin(z * 0.29) + 0.23 * Math.sin(0.61 * z + 0.21 * x);
  const crest =
    relief +
    (east ? 1.36 : 1) * roughness * ease(0, 1.5, relief) * ease(0.8, 5, Math.hypot(x - 47, z + 8));
  const apron = dune(east ? 42 + capeOffset : -42 - capeOffset, 6, 12, 10, east ? 0.48 : 1.55);
  // The western battery sits above a low, rocky foreshore.
  const foreshore = east ? 0 : ease(-42, -35, x) * ease(-27, -16, z) * (1 - ease(-4, 5, z));
  // The dune ends at the lower battery. Keep the seabed below the troughs
  // here so the ocean can wash directly against the foundations.
  const headland = east ? 1 : 1 - ease(12.5, 18.5, -z + weather * 0.58);
  return (
    shore +
    crest * (1 - 0.59 * slope) * (1 - 0.38 * foreshore) * headland +
    apron * ease(-9, 2, z) * ease(32, 23, z) * ease(22, 31, Math.abs(x))
  );
}

const boardwalkX = (z) => 1.8 + Math.sin((z - 8) * 0.14) * 1.5;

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
    [-61 - capeOffset, 7],
    [-24 - capeOffset, 32],
    [-24, 5],
    [29, 34],
    [29 + capeOffset, 5],
    [62 + capeOffset, 47],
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
      0.46 * Math.exp(-((x - 47 - capeOffset) ** 2 + (z + 8) ** 2)) +
      0.21 * Math.exp(-((x - 47.4 - capeOffset) ** 2 + (z + 6.6) ** 2 * 0.36));
    // Contact shade below the long west rampart.
    light -=
      0.52 *
      Math.exp(-(((x + 35 + capeOffset) / 2.2) ** 2)) *
      ease(-24, -16, z) *
      (1 - ease(-2, 4, z));
    light -=
      0.29 *
      Math.exp(-(((x - boardwalkX(z)) / 0.94) ** 2)) *
      ease(7.9, 9.2, z) *
      (1 - ease(48, 52, z));
    light = Math.max(0.31, light);
    colors.push(light, light, light);
  }
  geo.computeVertexNormals();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i),
      y = position.getY(i);
    const area = ease(23, 32, x - capeOffset) * (1 - ease(5, 22, z));
    // Exposed rock fades straight into sand, even on level ledges.
    land.push(area * ease(-0.2, 0.78, y), y);
  }
  geo.setAttribute('coast', new THREE.Float32BufferAttribute(land, 2));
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
      'attribute vec2 coast; varying vec2 shore;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n shore=coast;',
      );
    shader.fragmentShader =
      'uniform sampler2D reef; varying vec2 shore;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
     #ifdef USE_MAP
       // Let patches of finer sand cross the tile boundaries without
       // stretching individual grains, even in a steep overhead view.
       vec3 coarse=texture2D(map,vUv).rgb;
       vec3 fine=texture2D(map,mat2(1.11,.86,-.86,1.11)*vUv).rgb;
       float mixSand=smoothstep(.22,.74,grain(groundXZ*.39));
       diffuseColor.rgb*=mix(coarse,fine,.14+.72*mixSand);
     #endif
     if(shore.x>.001){
       float weather=grain(groundXZ*.83);
       float bedding=shore.y+.15*groundXZ.y+.23*weather;
       vec2 ledgeUV=vec2(groundXZ.y+.29*groundXZ.x,bedding+.45*groundXZ.x)*.18;
       #ifdef COAST_ROCK
         vec3 shelf=texture2D(reef,ledgeUV).rgb;
       #else
         vec3 shelf=vec3(.29,.27,.25);
       #endif
       float split=smoothstep(.71,.96,sin(bedding*10.+2.6*weather));
       vec3 bedrock=shelf*vec3(1.46,1.43,1.4)*(.88+.21*weather-.19*split);
       diffuseColor.rgb=mix(diffuseColor.rgb,bedrock,smoothstep(.0,.9,shore.x+.44*(weather-.5)));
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
    332,
  );
  grass.name = 'dune-grass';
  const r = rng(73),
    transform = new THREE.Object3D();
  for (let i = 0; i < grass.count; i++) {
    const z = 9 + r() * 37;
    const x = (i % 2 ? -1 : 1) * (5.5 + r() * 27);
    grass.setColorAt(i, new THREE.Color([0x999851, 0xa69158, 0x737943, 0x858442][i % 4]));
    transform.position.set(x, beachHeight(x, z) - 0.042, z);
    transform.rotation.set(0, r() * Math.PI * 2, 0);
    transform.scale.setScalar(0.59 + r() * 0.91);
    transform.updateMatrix();
    grass.setMatrixAt(i, transform.matrix);
  }
  grass.instanceMatrix.needsUpdate = true;
  grass.receiveShadow = true;
  envGroup.add(grass);

  // A modest beach access path disappears between the dunes, behind the athlete.
  const timber = std({ color: 0x9a8467, roughness: 1 });
  const boards = new THREE.InstancedMesh(new THREE.BoxGeometry(1.35, 0.09, 0.38), timber, 100);
  boards.name = 'dune-boardwalk';
  boards.receiveShadow = true;
  envGroup.add(boards);
  for (let i = 0; i < boards.count; i++) {
    const z = 8.5 + i * 0.42;
    const x = boardwalkX(z);
    const dx = 0.21 * Math.cos((z - 8) * 0.14);
    transform.scale.set(1, 1, 1);
    transform.position.set(x, beachHeight(x, z) + 0.052, z);
    transform.rotation.set(
      -Math.atan((beachHeight(x, z + 0.2) - beachHeight(x, z - 0.2)) / 0.4),
      Math.atan(dx),
      Math.atan((beachHeight(x + 0.6, z) - beachHeight(x - 0.6, z)) / 1.2),
    );
    transform.updateMatrix();
    boards.setMatrixAt(i, transform.matrix);
    boards.setColorAt(i, new THREE.Color(0xffffff).multiplyScalar(0.84 + 0.19 * r()));
  }
  return beachHeight;
}
