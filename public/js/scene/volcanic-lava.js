// Every molten surface samples the same field in metres, including across mesh seams.
export function createLavaMaterial(THREE, crater) {
  return new THREE.ShaderMaterial({
    fog: true,
    side: THREE.DoubleSide,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      time: { value: 0 },
      source: { value: new THREE.Vector2(crater.x, crater.z) },
    },
    vertexShader: `
      varying vec2 vLavaPosition;
      #include <fog_pars_vertex>
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.);
        vLavaPosition = world.xz;
        vec4 mvPosition = viewMatrix * world;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      varying vec2 vLavaPosition;
      uniform float time;
      uniform vec2 source;
      #include <fog_pars_fragment>
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
          mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main() {
        vec2 offset = vLavaPosition - source;
        vec2 drift = offset / max(length(offset), 1.);
        vec2 p = vLavaPosition * 1.28 - drift * time * .15;
        p += vec2(noise(p*.65+time*.055), noise(p*.65-time*.045)) * 1.7;
        float n = noise(p)*.65 + noise(p*2.7-time*.09)*.35;
        float crack = 1.-smoothstep(.028,.115,abs(n-.48));
        float grain = noise(p*14.);
        vec3 crust = mix(vec3(.065,.012,.009),vec3(.69,.065,.005),smoothstep(.26,.64,n));
        crust *= .86 + grain * .18;
        vec3 hot = mix(vec3(1.,.24,.012),vec3(1.,.72,.15),noise(p*.6+time*.1));
        gl_FragColor = vec4(mix(crust,hot,crack*.96),1.);
        #include <fog_fragment>
      }`,
  });
}

// Open ribbons sit in the rock, rather than forming raised, hexagonal lava pipes.
export function lavaChannelGeometry(THREE, curve, width, lift = 0, segments = 220) {
  const positions = [],
    indices = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t),
      tangent = curve.getTangentAt(t);
    const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    const bank = width * (1 + 0.1 * Math.sin(t * 43) + 0.05 * Math.sin(t * 117));
    for (const side of [-1, 0, 1]) {
      positions.push(
        p.x + normal.x * bank * side,
        p.y + lift - Math.abs(side) * 0.018,
        p.z + normal.z * bank * side,
      );
    }
    if (i < segments) {
      for (let j = 0; j < 2; j++) {
        const a = i * 3 + j;
        indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
