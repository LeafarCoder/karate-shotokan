import { createVolcanicDetails, riverBankHeight } from './volcanic-details.js';

export const VOLCANIC_CRATER = { x: -2.8, z: -7.2, radius: 4.1, level: 0.05 };
const CRATER = VOLCANIC_CRATER;
const OUTLETS = [
  [2.8, 39, 0.22],
  [1.85, 42, 0.24],
  [0.5, 46, 0.19],
  [-1.6, 40, 0.28],
];
const smooth = (value) => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
};

export function summitHeight(x, z) {
  const dx = x - CRATER.x,
    dz = z - CRATER.z;
  const radius = Math.hypot(dx, dz),
    angle = Math.atan2(dz, dx);
  if (radius < CRATER.radius) return CRATER.level - 0.15;
  const slope = radius - 4.9;
  const ridge = 0.1 + 0.25 * (1 - Math.sin(angle));
  let height = ridge - slope * 0.9 - Math.max(0, slope) ** 2 * 0.012;
  height +=
    Math.min(1, Math.max(0, slope) / 3) *
    (0.32 * Math.sin(angle * 9 + radius * 0.4) + 0.18 * Math.cos(angle * 17));
  // Breaches in the rim let the pool drain down real, steep mountainsides.
  for (const [outlet] of OUTLETS) {
    const difference = Math.atan2(Math.sin(angle - outlet), Math.cos(angle - outlet));
    const channel = Math.exp(-((difference / 0.08) ** 2));
    const bed = CRATER.level - (radius - CRATER.radius) * 0.36;
    height += (Math.min(height, bed) - height) * channel;
  }
  // Just enough level rock for the five kata, blending immediately into the slope.
  const shoulder = smooth(Math.max(Math.abs(x + 0.15) - 2.45, Math.abs(z - 0.6) - 3.7) / 1.5);
  return riverBankHeight(x, z, -0.025 + shoulder * (height + 0.025));
}

function lavaMaterial(THREE, stretch = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, stretch: { value: stretch } },
    vertexShader: `varying vec2 vUv;
      void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 vUv; uniform float time; uniform float stretch;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
      void main(){vec2 p=vUv*vec2(10.*stretch,10.);p.y-=time*.22;
        float n=noise(p+noise(p*.7+time*.07)*2.)*.65+noise(p*2.7-time*.09)*.35;
        float crack=1.-smoothstep(.035,.12,abs(n-.48));
        vec3 base=mix(vec3(.12,.018,.012),vec3(.75,.085,.008),smoothstep(.24,.62,n));
        vec3 hot=mix(vec3(1.,.28,.018),vec3(1.,.77,.19),noise(p*.6+time*.1));
        gl_FragColor=vec4(mix(base,hot,crack*.96),1.);}`,
  });
}

export function createVolcanicSummit({ THREE, envGroup, std, addM, rng, noiseTex }) {
  const random = rng(731);
  const basalt = std({ color: 0x38333e, roughness: 1, flatShading: true });
  // One continuous mountain, with an actual open crater rather than a broad flat floor.
  const vertices = [],
    colors = [],
    uvs = [],
    indices = [],
    sectors = 160,
    rings = 108;
  for (let ring = 0; ring <= rings; ring++) {
    const radius =
      ring === 0 ? CRATER.radius : CRATER.radius + 0.5 + ((ring - 1) / (rings - 1)) ** 1.8 * 67;
    for (let i = 0; i <= sectors; i++) {
      const angle = (i / sectors) * Math.PI * 2;
      const x = CRATER.x + Math.cos(angle) * radius;
      const z = CRATER.z + Math.sin(angle) * radius;
      const y = ring === 0 ? CRATER.level - 0.1 : summitHeight(x, z);
      vertices.push(x, y, z);
      uvs.push(x / 120 + 0.5, z / 120 + 0.5);
      const color = new THREE.Color(ring < 2 ? 0x44333b : 0x514b5b);
      color.multiplyScalar(0.88 + 0.15 * Math.sin(angle * 13 + radius * 0.6));
      colors.push(color.r, color.g, color.b);
      if (ring < rings && i < sectors) {
        const a = ring * (sectors + 1) + i,
          b = a + sectors + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const ground = new THREE.BufferGeometry();
  ground.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  ground.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  ground.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  ground.setIndex(indices);
  ground.computeVertexNormals();
  addM(
    ground,
    std({
      vertexColors: true,
      roughness: 1,
      side: THREE.DoubleSide,
      map: noiseTex('#aaa5af', ['#b2adb7', '#9c98a4', '#a6a1ac'], 1600, 2, [16, 16], 44),
    }),
    0,
    0,
    0,
    { cast: false, recv: true },
  ).name = 'volcanic-mountain';

  const lava = lavaMaterial(THREE);
  addM(new THREE.CircleGeometry(CRATER.radius + 0.1, 80), lava, CRATER.x, CRATER.level, CRATER.z, {
    rx: -Math.PI / 2,
    cast: false,
  }).name = 'lava-pool';
  const light = new THREE.PointLight(0xff5b22, 1.6, 26, 1.4);
  light.position.set(CRATER.x, CRATER.level + 0.35, CRATER.z);
  envGroup.add(light);

  const streamMaterials = [];
  for (const [angle, length, width] of OUTLETS) {
    const points = [];
    for (let i = 0; i <= 20; i++) {
      const distance = CRATER.radius + (i / 20) * length;
      const bend = angle + Math.sin(i * 0.6) * 0.025;
      const x = CRATER.x + Math.cos(bend) * distance;
      const z = CRATER.z + Math.sin(bend) * distance;
      points.push(
        new THREE.Vector3(x, i === 0 ? CRATER.level + 0.03 : summitHeight(x, z) + 0.07, z),
      );
    }
    const curve = new THREE.CatmullRomCurve3(points);
    const material = lavaMaterial(THREE, 5);
    streamMaterials.push(material);
    addM(new THREE.TubeGeometry(curve, 90, width, 6, false), material, 0, 0, 0, {
      cast: false,
    }).name = 'lava-stream';
  }

  const hot = new THREE.MeshBasicMaterial({ color: 0xffaa32 });
  const bubbles = [];
  for (let i = 0; i < 12; i++) {
    const a = random() * Math.PI * 2,
      d = Math.sqrt(random()) * 3.1;
    const mesh = addM(
      new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      hot,
      CRATER.x + Math.cos(a) * d,
      CRATER.level - 0.02,
      CRATER.z + Math.sin(a) * d,
      { cast: false },
    );
    mesh.name = 'lava-bubble';
    bubbles.push({
      mesh,
      phase: random() * 5,
      period: 2.6 + random() * 3,
      radius: 0.13 + random() * 0.24,
    });
  }
  const splashes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 0), hot, 46);
  splashes.name = 'lava-splashes';
  splashes.frustumCulled = false;
  splashes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  envGroup.add(splashes);
  const flights = Array.from({ length: 46 }, () => ({
    angle: random() * Math.PI * 2,
    radius: random() * 3,
    phase: random() * 5,
    period: 2.3 + random() * 2.8,
    height: 0.65 + random() * 1.7,
    size: 0.4 + random(),
  }));
  const dummy = new THREE.Object3D();

  // Smoke uses a soft alpha texture; it stays behind the clear training area.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(32, 32, 2, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,0.5)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  const smokeTexture = new THREE.CanvasTexture(canvas);
  const smoke = [];
  for (let i = 0; i < 14; i++) {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: smokeTexture,
        color: 0x75616b,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      }),
    );
    sprite.name = 'volcanic-smoke';
    envGroup.add(sprite);
    smoke.push(sprite);
  }
  for (let i = 0; i < 42; i++) {
    const a = random() * Math.PI * 2,
      distance = 6.5 + random() * 28;
    const x = Math.cos(a) * distance,
      z = Math.sin(a) * distance;
    if (Math.hypot(x - CRATER.x, z - CRATER.z) < CRATER.radius + 0.8) continue;
    addM(
      new THREE.DodecahedronGeometry(0.35 + random() * 1.4, 0),
      basalt,
      x,
      summitHeight(x, z) + 0.15,
      z,
      { s: [1.4, 0.6 + random(), 1], ry: a, cast: false },
    );
  }
  const { riverMaterial } = createVolcanicDetails({
    THREE,
    envGroup,
    std,
    addM,
    random,
    heightAt: summitHeight,
    lavaMaterial,
  });
  streamMaterials.push(riverMaterial);
  // Distant peaks meet the lower landscape; their bases no longer float at eye level.
  for (let i = 0; i < 15; i++) {
    const angle = i * 2.4,
      distance = 80 + random() * 45;
    const height = 65 + random() * 40;
    const peak = addM(
      new THREE.ConeGeometry(18 + random() * 22, height, 9),
      std({ color: i % 2 ? 0x292735 : 0x383040, flatShading: true }),
      Math.cos(angle) * distance,
      -65 + height / 2,
      Math.sin(angle) * distance,
      { ry: angle, cast: false },
    );
    peak.name = 'volcanic-distant-peak';
  }
  let time = 0;
  const update = (dt) => {
    time += dt;
    lava.uniforms.time.value = time;
    streamMaterials.forEach((material) => {
      material.uniforms.time.value = time;
    });
    light.intensity = 1.6 + Math.sin(time * 1.4) * 0.12;
    bubbles.forEach(({ mesh, phase, period, radius }) => {
      const u = ((time + phase) % period) / period;
      const size = radius * Math.sin(Math.PI * u);
      mesh.scale.set(size, size * 0.65, size);
    });
    flights.forEach((flight, i) => {
      const u = ((time + flight.phase) % flight.period) / flight.period;
      const distance = flight.radius + u * 0.6;
      dummy.position.set(
        CRATER.x + Math.cos(flight.angle) * distance,
        CRATER.level + 4 * flight.height * u * (1 - u),
        CRATER.z + Math.sin(flight.angle) * distance,
      );
      dummy.scale.setScalar(flight.size * Math.min(1, (1 - u) * 8));
      dummy.updateMatrix();
      splashes.setMatrixAt(i, dummy.matrix);
    });
    splashes.instanceMatrix.needsUpdate = true;
    smoke.forEach((sprite, i) => {
      const u = (time * 0.035 + i / smoke.length) % 1;
      sprite.position.set(
        CRATER.x + u * 4 + Math.sin(u * 8) * 0.6,
        CRATER.level + 0.6 + u * 12,
        CRATER.z - u * 3,
      );
      sprite.scale.setScalar(1.7 + u * 7);
      sprite.material.opacity = Math.sin(Math.PI * u) * 0.34;
    });
  };
  update(0);
  return update;
}
