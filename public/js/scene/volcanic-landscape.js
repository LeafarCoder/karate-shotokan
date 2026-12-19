// Bearing from the practice platform, in the same frame as the orbit camera.
export const TOWER_BEARING = (154 * Math.PI) / 180;
export const TOWER_RANGE = 132;

// Low ash obscures the lava and its banks together where the cone meets
// the shaded foot of the caldera wall.
export const valleyHaze = `
  vec3 valleyHaze(vec3 color, float height) {
    return mix(color, vec3(.218,.178,.165), smoothstep(6.,25.,-height));
  }`;

export function volcanicNoise(x, z) {
  const hash = (a, b) => {
    const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const ix = Math.floor(x),
    iz = Math.floor(z);
  let fx = x - ix,
    fz = z - iz;
  fx = fx * fx * (3 - 2 * fx);
  fz = fz * fz * (3 - 2 * fz);
  return (
    (hash(ix, iz) * (1 - fx) + hash(ix + 1, iz) * fx) * (1 - fz) +
    (hash(ix, iz + 1) * (1 - fx) + hash(ix + 1, iz + 1) * fx) * fz
  );
}

// The same mipmapped noise used by the sky breaks up the slopes at several
// scales. Project along the ridge so steep cliff faces retain their texture.
function ridgeMaterial(THREE, noise) {
  return new THREE.ShaderMaterial({
    uniforms: { strata: { value: noise }, basalt: { value: null } },
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 face;
      varying vec3 relief;
      void main(){
        face=uv;
        float sun=dot(normal,vec3(-.80,.51,.31));
        float light=.25+.68*sun+.24*normal.y;
        relief=vec3(light,length(position.xz),position.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D strata, basalt;
      varying vec2 face;
      varying vec3 relief;
      void main(){
        float warp=texture2D(strata,face*.5).r-.5;
        vec2 p=face+vec2(.092,.048)*warp;
        p.x+=face.y*.26;
        vec3 rock=texture2D(basalt,p*vec2(3.,1.62)).rgb;
        float fracture=dot(rock.xy-.5,vec2(.85,-.65))*rock.z;
        float ribs=texture2D(strata,p*vec2(3.,1.4)).r-.5;
        float seams=texture2D(strata,p*vec2(2.,6.)+ribs*.012).r-.5;
        float chips=texture2D(strata,p*13.).r-.5;
        float stone=clamp(.17+relief.x*.68+warp*.32+ribs*.53+seams*.44+chips*.26+fracture*.94,0.,1.);
        vec3 col=mix(vec3(.045,.037,.044),vec3(.302,.244,.196),stone*stone);
        float depth=smoothstep(42.,155.,relief.y);
        float valley=1.-smoothstep(-26.,6.,relief.z+warp*5.);
        float haze=.04+.37*depth+.45*valley;
        vec3 ash=mix(vec3(.398,.324,.291),vec3(.57,.489,.432),depth);
        gl_FragColor=vec4(mix(col,ash,haze),1.);
      }`,
  });
}

// Sample the exposed face and the skyline most densely. The hidden backs of
// the ridges only need a handful of rings to close the valleys.
const profile = [-1, -0.63, -0.43, -0.29, -0.19, -0.11, -0.05, 0, 0.05, 0.15, 0.39, 1];
// Continue the valley floor under the cone even where the inner ridge
// bends away from it. Steep camera angles can see all the way to its foot.
const innerProfile = [-1.65, ...profile];

export function createVolcanicLandscape({ THREE, addM, noise }) {
  const material = ridgeMaterial(THREE, noise);
  const bearing = 1.5 * Math.PI - TOWER_BEARING;
  const sectors = 944;
  for (let layer = 0; layer < 3; layer++) {
    const rings = layer === 0 ? innerProfile : profile;
    const positions = [],
      uvs = [],
      indices = [];
    const radius = 57 + layer * 37,
      width = 25 + layer * 6;
    for (let i = 0; i <= sectors; i++) {
      const u = (i / sectors - 0.5) * 2 * Math.PI;
      const offset = u * (1 - 0.57 * Math.exp(-((u / 0.55) ** 2)));
      const angle = bearing + offset;
      const dx = Math.cos(angle),
        dz = Math.sin(angle);
      const broad = volcanicNoise(dx * 4.5 + layer * 11, dz * 4.5);
      const spine =
        radius +
        Math.sin(angle * 3 + layer) * 7 +
        Math.sin(angle * 7 - layer) * 3 +
        Math.sin(angle * 5 + layer) * 0.14 * width;
      const pass = offset + (layer - 1) * 0.025;
      const gorge = Math.exp(-((pass / 0.205) ** 2));
      const cut = [10.5, 18.3, 15.2][layer] * gorge;
      const peak = 37 + broad * 27 + layer * 12 - cut;
      for (const across of rings) {
        const distance = spine + across * width;
        const x = dx * distance,
          z = dz * distance;
        // Steep broken spines with long drainage cuts running down the face.
        const ridge = Math.exp(-((Math.abs(across) / 0.58) ** 1.6));
        const bend = volcanicNoise(x * 0.088, z * 0.088);
        const run = spine + across * width * 0.46 + bend * 4;
        const fissure = Math.abs(volcanicNoise(dx * run * 0.23, dz * run * 0.23) - 0.47);
        const tooth =
          volcanicNoise(x * 0.82, z * 0.89) + 0.48 * volcanicNoise(x * 1.93, z * 2.37) - 0.74;
        const erosion =
          (bend - 0.5) * 6.5 +
          (fissure - 0.2) * 9 +
          (volcanicNoise(x * 0.44, z * 0.39) - 0.5) * 2.85 +
          tooth * 1.82;
        let height = -53 - layer * 5 + ridge * (peak - erosion);
        // The rock under the tower is part of the outer wall. Spread its
        // roots down the face and merge the shoulders into adjacent crags.
        if (layer === 2 && Math.abs(offset) < 0.24) {
          const side = offset * TOWER_RANGE,
            depth = distance - TOWER_RANGE;
          const flank = Math.abs(side + 0.18 * depth + (bend - 0.5) * 2);
          const apron = Math.max(0, flank - 2.6) + Math.max(0, Math.abs(depth) - 2.5) * 0.64;
          const crag =
            -1.6 +
            tooth * 0.96 +
            (bend - 0.5) * 0.68 -
            apron * (0.48 + 0.034 * apron) +
            Math.min(1, apron * 0.32) * erosion * 0.58;
          height = Math.max(height, crag);
        }
        const a = positions.length / 3,
          b = a + rings.length;
        positions.push(x, height, z);
        uvs.push(
          (offset / Math.PI + 1) * (8 + layer * 6),
          (height * 0.78 + distance * 0.52) * 0.039,
        );
        if (i < sectors && across < 1) indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    addM(geometry, material, 0, 0, 0, { cast: false, recv: false }).name = 'volcanic-caldera-ridge';
  }
}
