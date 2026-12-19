import { valleyHaze } from './volcanic-landscape.js';

// Every molten surface samples the same field in metres, including across mesh seams.
export function createLavaMaterial(THREE, crater, fallX, fallZ) {
  return new THREE.ShaderMaterial({
    fog: true,
    side: THREE.DoubleSide,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      time: { value: 0 },
      // Downstream speed in metres per second for the main and side channels.
      speed: { value: new THREE.Vector2(0.13, 0.072) },
      level: { value: crater.level },
      fall: { value: new THREE.Vector2(fallX, fallZ) },
      source: { value: new THREE.Vector2(crater.x, crater.z) },
    },
    vertexShader: `
      varying vec3 vLavaPosition;
      varying float crown, bank;
      uniform float level;
      #include <fog_pars_vertex>
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.);
        vLavaPosition = world.xyz;
        bank = uv.x*2.-1.;
        crown = smoothstep(.002,.135,world.y-level);
        vec4 mvPosition = viewMatrix * world;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      varying vec3 vLavaPosition;
      varying float crown, bank;
      uniform float time;
      uniform vec2 source, fall, speed;
      #include <fog_pars_fragment>
      ${valleyHaze}
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
          mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main() {
        vec2 offset = vLavaPosition.xz - source;
        vec2 drift = offset / max(length(offset), 1.);
        // A thin dark skin breaks into drifting plates. Both the wide
        // glowing margin and the yellow fissure use the same distance field.
        // Stretch incandescent strands along the fall, with cooler rafts
        // drifting through the middle. Bound the displacement at the lip.
        float run = dot(offset,fall);
        float side = dot(offset,vec2(fall.y,-fall.x));
        float cascade = smoothstep(3.84,4.52,run)*(1.-smoothstep(1.15,1.58,abs(side)));
        float slow=time*.29;
        vec2 p = vLavaPosition.xz*1.64 - drift*sin(slow*.25)*.46;
        p += cascade*(offset-fall*run)*.85;
        p -= fall*cascade*(.18*(run-4.)+sin(slow*.8)*.16);
        p+=vec2(noise(p*.74+slow*.09),noise(p*.7-slow*.12))*.65;
        float coarse=noise(p*.67+slow*.075);
        float fine=noise(p*8.15-slow*.14);
        float grain=noise(p*24.3+slow*.24);
        float n=noise(p)*.55+noise(p*2.7-slow*.09)*.24+fine*.15+grain*.06;
        // Advect both scales together so plates drift downhill as a unit.
        // Radial coordinates also carry the side outlets away from the pool.
        float distanceFromVent=length(offset);
        float channel=smoothstep(4.09,4.78,distanceFromVent);
        float mainStream=step(.93,dot(drift,fall));
        float across=mix(atan(offset.y,offset.x+.00001)*6.,side,mainStream);
        float downstream=mix(distanceFromVent-speed.y*time,run-speed.x*time,mainStream);
        float ribbons=noise(vec2(across*4.4+coarse*1.5,downstream*2.7));
        float broken=noise(vec2(12.*across+coarse*2.7,downstream*7.));
        n=mix(n, .35*n+.42*ribbons+.23*broken,channel);
        float crack=abs(n-.48+.07*(coarse-.5));
        float hot=1.-smoothstep(.0,.052,crack);
        float glow=1.-smoothstep(.023,.16,crack);
        float seams=1.-smoothstep(.006,.041,abs(fine+.12*grain-.47));
        float heat=clamp(.17+glow*.58+hot*.33+.14*seams+.24*(coarse-.56)+.26*crown+cascade*(.18*broken-.045*abs(side)),0.,1.);
        // The rough edges cool first. Leave incandescent cracks in the crust.
        heat-=channel*smoothstep(.57,1.04,abs(bank)+.28*(fine-.5))*(.23+.36*coarse);
        vec3 crust=mix(vec3(.073,.047,.045),vec3(.31,.063,.029),smoothstep(.01,.43,heat));
        crust*=.56+.57*grain+.31*fine;
        vec3 molten=mix(vec3(.97,.125,.007),vec3(1.,.51,.017),smoothstep(.49,.88,heat));
        molten+=vec3(.0,.35,.36)*smoothstep(.86,1.,heat);
        gl_FragColor=vec4(mix(crust,molten,smoothstep(.33,.69,heat)),1.);
        #include <fog_fragment>
        gl_FragColor.rgb = valleyHaze(gl_FragColor.rgb, vLavaPosition.y);
      }`,
  });
}

// Open ribbons sit in the rock, rather than forming raised, hexagonal lava pipes.
export function lavaChannelGeometry(THREE, segments, crossSection) {
  const positions = [],
    uvs = [],
    indices = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    for (const point of crossSection(t)) positions.push(...point);
    uvs.push(0, t, 0.5, t, 1, t);
    if (i < segments) {
      for (let j = 0; j < 2; j++) {
        const a = i * 3 + j;
        indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
