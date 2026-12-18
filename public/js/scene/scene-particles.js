// Atmospherics use the scenery clock. Freezing the background also freezes
// the small details, independent of the playback speed and the lesson.
export function sceneParticles(THREE, group, kind, random) {
  const effects = [];
  if (kind === 'natureza' || kind === 'dojo')
    effects.push(fallingLeaves(THREE, group, kind === 'dojo', random));
  if (kind === 'vulcao' || kind === 'dojo' || kind === 'ferroviarios' || kind === 'natureza') {
    effects.push(motes(THREE, group, kind, random));
  }
  let elapsed = 0;
  function tick(dt) {
    elapsed += dt;
    for (const animate of effects) animate(elapsed);
  }
  tick(0);
  return tick;
}

function fallingLeaves(THREE, group, garden, random) {
  // Raised midrib and irregular curved margins, visible even edge-on.
  const positions = [],
    colors = [];
  const row = (x, t) => [
    x * 0.29 * Math.pow(Math.sin(Math.PI * t), 0.76) + 0.038 * Math.sin(t * 5),
    t - 0.5,
    0.08 * Math.abs(x) + 0.17 * (t * t - t) + 0.058 * x * t,
  ];
  function triangle(...points) {
    for (const [x, t] of points) {
      positions.push(...row(x, t));
      const v = x === 0 ? 1 : 0.64 + 0.21 * t;
      colors.push(v, v, v * 0.92);
    }
  }
  for (const sign of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const a = i / 6,
        b = (i + 1) / 6;
      triangle([0, a], [sign, a], [0, b]);
      triangle([0, b], [sign, a], [sign, b]);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(
    geo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.94,
      emissive: 0x261608,
    }),
    garden ? 36 : 116,
  );
  mesh.name = 'falling-leaves';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(mesh);
  const leaf = new THREE.Object3D();
  const palette = garden
    ? [0xc64817, 0xcd6b1a, 0xe29d3c, 0x92301e]
    : [0xad8a37, 0x9dab48, 0xb3612b, 0xd5a657, 0x729e43];
  const seeds = Array.from({ length: mesh.count }, (_, i) => {
    const a = random() * Math.PI * 2,
      r = 4 + random() * 9;
    mesh.setColorAt(i, new THREE.Color(palette[i % palette.length]));
    return {
      x: garden ? -7.7 + random() * 4 : r * Math.cos(a),
      z: garden ? -10 - r * 0.65 : r * Math.sin(a),
      height: (garden ? 3.5 : 5.6) + random() * 1.8,
      speed: 0.052 + random() * 0.094,
      phase: random(),
      spin: random() * 6,
      size: 0.076 + random() * 0.091,
    };
  });
  return (time) => {
    seeds.forEach(({ x, z, height, speed, phase, spin, size }, i) => {
      const t = (phase + time * speed) % 1;
      const swing = t * 28 + spin;
      const fall = height * (1 - t);
      const wind = 0.47 * Math.sin(swing * 0.47) + 0.25 * Math.sin(swing);
      leaf.position.set(
        x + wind + t - 0.5,
        0.04 + fall + 0.11 * Math.sin(swing) * Math.min(1, fall),
        z + 0.53 * Math.cos(swing * 0.7),
      );
      leaf.rotation.set(0.6 + 1.25 * Math.sin(swing), spin + 9 * t, 0.94 * Math.cos(swing * 0.89));
      leaf.scale.setScalar(size * Math.min(1, 16 * t, 24 * (1 - t)));
      leaf.updateMatrix();
      mesh.setMatrixAt(i, leaf.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
}

function motes(THREE, group, kind, random) {
  const fire = kind === 'vulcao',
    forest = kind === 'natureza';
  const count = fire ? 430 : forest ? 375 : 210;
  const seeds = [],
    origins = [];
  for (let i = 0; i < count; i++) {
    const a = random() * 6.283,
      r = fire ? Math.sqrt(random()) * 3.86 : 3.3 + random() * 8;
    if (fire) origins.push(-2.8 + r * Math.cos(a), 0.12, -7.2 + r * Math.sin(a));
    else if (forest) origins.push(r * Math.cos(a), random() * 4.6 + 0.24, r * Math.sin(a));
    else if (kind === 'dojo') {
      const depth = random() * 7;
      origins.push(-5.7 + 0.53 * depth + random() * 3.8 - 1.9, 0.35 + random() * 2.9, -8.7 + depth);
    } else
      origins.push(
        0.4 + random() * 5,
        random() * 3.4 + 0.31,
        (i % 8) * 2.85 - 11.6 + random() * 1.35,
      );
    seeds.push(random(), random(), random());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(origins, 3));
  geometry.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 3));
  const material = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    defines: fire ? { EMBERS: 1 } : {},
    depthWrite: false,
    transparent: true,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 seed;
      uniform float time;
      varying float glow;
      varying vec3 tint;
      void main(){
        vec3 p=position;
        float phase=seed.x*6.28318;
        #ifdef EMBERS
          float t=fract(seed.y+time*(.17+.28*seed.x));
          p.y+=t*(1.15+seed.z*3.75);
          p.x+=t*t*(1.3+seed.z)+.24*sin(9.*t+phase);
          p.z+=.51*sin(6.*t+phase);
          glow=smoothstep(.0,.08,t)*(1.-smoothstep(.19,1.,t))*(.8+.2*sin(time*12.+phase));
          tint=mix(vec3(1.,.66,.15),vec3(.86,.12,.02),t);
          float size=26.+52.*seed.z;
        #else
          p.x+=.34*sin(time*.27+phase);
          p.y+=.21*cos(.47*time+phase)+.1*sin(time*.81+seed.z*12.);
          p.z+=.23*cos(.32*time+phase);
          glow=(.06+.33*seed.y)*pow(.5+.5*sin(time*.63+phase),2.);
          tint=vec3(1.,.91,.66);
          float size=13.+18.*seed.z;
        #endif
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        float depth=max(.1,-mv.z);
        glow*=smoothstep(1.,3.,depth)*(1.-smoothstep(16.,28.,depth));
        gl_PointSize=clamp(size/depth,1.,12.);
      }`,
    fragmentShader: `
      varying float glow;
      varying vec3 tint;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float r=dot(p,p);
        gl_FragColor=vec4(tint,glow*(.86*exp(-r*49.)+.18*exp(-r*14.)));
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.name = fire ? 'rising-embers' : 'sunlit-dust';
  points.frustumCulled = false;
  group.add(points);
  return (time) => {
    material.uniforms.time.value = time;
  };
}
