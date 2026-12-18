export function winterHeight(x, z) {
  const distance = Math.hypot(x, z);
  const edge = Math.max(0, Math.min(1, (distance - 8) / 9));
  return -0.02 + edge * (0.25 + 0.3 * Math.sin(x * 0.16) * Math.cos(z * 0.18));
}

const smooth = (a, b, value) => {
  const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function noise(x, z, seed) {
  const hash = (a, b) => {
    const n = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const ix = Math.floor(x),
    iz = Math.floor(z),
    fx = smooth(0, 1, x - ix),
    fz = smooth(0, 1, z - iz);
  return (
    (hash(ix, iz) * (1 - fx) + hash(ix + 1, iz) * fx) * (1 - fz) +
    (hash(ix, iz + 1) * (1 - fx) + hash(ix + 1, iz + 1) * fx) * fz
  );
}

// Merge overlapping spurs along a broken crest. Gully noise follows the
// fall line so the snowfields and exposed ribs run into the same valleys.
export function winterMountainGeometry(THREE, { width, depth, height, seed }) {
  const geo = new THREE.PlaneGeometry(width, depth, 100, 44);
  geo.rotateX(-Math.PI / 2);
  const points = geo.attributes.position;
  const peaks = Array.from({ length: 7 }, (_, i) => ({
    x: (i - 3) * 0.255 + 0.074 * Math.sin(i * 12.1 + seed),
    z: 0.22 * Math.cos(i * 2.7 + seed),
    top: 0.48 + 0.47 * noise(i * 2.7, 1, seed) + 0.12 * Math.cos(i * 2 + seed),
    taper: 1.04 + 0.72 * noise(i, 5, seed),
  }));
  for (let i = 0; i < points.count; i++) {
    const x = (2 * points.getX(i)) / width,
      z = (2 * points.getZ(i)) / depth;
    const bend = noise(x * 4, z * 3, seed) - 0.5;
    const flank = x + 0.14 * bend + 0.11 * z * Math.sin(7 * x + seed);
    let summit = 0;
    for (const peak of peaks) {
      const cross = Math.abs(flank - peak.x),
        along = Math.abs(z - peak.z);
      const rib = Math.hypot(cross * peak.taper, along * 0.88) + 0.38 * cross + 0.18 * along;
      summit = Math.max(summit, peak.top - rib);
    }
    const cut = Math.abs(noise(flank * 22, z * 3, seed) - 0.5);
    const folds =
      0.086 * bend -
      0.24 * cut +
      0.08 * (noise(x * 28, z * 16, seed) - 0.5) +
      0.04 * (noise(x * 51, z * 30, seed) - 0.5);
    const edge = (1 - smooth(0.71, 1, Math.abs(x))) * (1 - smooth(0.73, 1, Math.abs(z)));
    points.setY(i, Math.max(0, summit + folds) * height * edge - 0.44);
  }
  geo.computeVertexNormals();
  const normals = geo.attributes.normal,
    colors = [];
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      z = points.getZ(i),
      y = points.getY(i);
    const drift = noise(x * 0.13, z * 0.13, seed);
    // Store the snow line, slope and wind exposure for the shared material.
    const altitude = smooth(0.03, 0.63, y / height);
    const slope = normals.getY(i);
    const cover = 0.67 * slope + 0.29 * altitude + 0.18 * (drift - 0.5) + 0.07 * normals.getX(i);
    colors.push(cover, altitude, 0.65 + 0.35 * drift);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}

// Break up the snow line at pixel scale with the scene's existing mipmapped
// cloud noise. No additional image downloads or per-frame geometry updates.
export function winterMountainMaterial(THREE, std, noiseMap) {
  const material = std({ vertexColors: true, roughness: 1 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.screeNoise = { value: noiseMap };
    shader.vertexShader =
      'varying vec3 ridge;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n ridge=position;',
      );
    shader.fragmentShader =
      'varying vec3 ridge;\nuniform sampler2D screeNoise;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        vec2 face=vec2(ridge.x+.32*ridge.z,ridge.y-.47*ridge.z);
        float strata=texture2D(screeNoise,face*vec2(.055,.016)).r;
        float fissures=texture2D(screeNoise,face*vec2(.31,.123)+.24*strata).r;
        float grain=texture2D(screeNoise,face*vec2(.55,.91)).r;
        float dust=.43*(strata-.5)+.31*(fissures-.5)+.14*(grain-.5);
        float ledge=sin(face.y*8.6+face.x*2.7+strata*14.+fissures*5.);
        float snow=smoothstep(.584,.655,vColor.r+dust+.034*ledge);
        vec3 rock=vec3(.21,.256,.33)*(.33+.81*fissures+.38*grain+.14*ledge);
        vec3 ice=mix(vec3(.57,.681,.78),vec3(.85,.89,.947),vColor.g);
        diffuseColor.rgb*=mix(rock,ice,snow)*(.72+.24*vColor.b+.15*(grain-.5));`,
        )
        .replace(
          '#include <fog_fragment>',
          `
        #ifdef USE_FOG
        float mist=smoothstep(56.,145.,fogDepth);
        gl_FragColor.rgb=mix(gl_FragColor.rgb, fogColor, .18+.61*mist);
        #endif
      `,
        );
  };
  return material;
}
