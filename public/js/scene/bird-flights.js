import { detailGeometry } from './detail-geometry.js';
import { natureStreamCenter } from './outdoor-water.js';

// Local +Z points towards the bill. The inner wing and swept primaries
// share a wrist so the tip can trail the shoulder during each stroke.
function silhouette(THREE, coast) {
  const parts = detailGeometry(THREE),
    feather = coast ? 0xd4cabe : 0x494945;
  parts.add(new THREE.SphereGeometry(1, 8, 5).scale(0.052, 0.052, 0.171), feather);
  parts.add(new THREE.SphereGeometry(0.044, 7, 4), feather, 0, 0.026, 0.148);
  parts.add(
    new THREE.ConeGeometry(0.016, 0.078, 5).rotateX(Math.PI / 2),
    coast ? 0xcc8933 : 0x292426,
    0,
    0.022,
    0.216,
  );
  const wing = [],
    tint = [],
    spans = [];
  function triangle(a, b, c, color, flex = true) {
    wing.push(...a, ...b, ...c);
    tint.push(color, color, color);
    for (const p of [a, b, c]) spans.push(flex ? Math.abs(p[0]) - 0.029 : 0);
  }
  for (const side of [-1, 1]) {
    triangle([0, 0, -0.076], [side * 0.068, 0.025, -0.235], [0, 0.02, -0.209], feather, false);
    // Shoulder, elbow, wrist, outer primaries and the narrow swept-back tip.
    const sections = [
      [0.029, 0.018, 0.089, -0.087],
      [0.165, 0.028, 0.052, -0.119],
      [0.323, 0.049, 0.112, -0.055],
      [0.457, 0.025, 0.059, -0.069],
      [0.559, 0.003, -0.024, -0.104],
      [0.647, -0.013, -0.118, -0.132],
    ];
    let last;
    for (const [x, y, lead, trail] of sections) {
      const edge = [
        [side * x, y, lead],
        [side * x, y - 0.018, trail],
      ];
      if (last) {
        const color = coast ? (x > 0.55 ? 0x343038 : x > 0.38 ? 0x88868a : 0xb1aba8) : 0x403f41;
        triangle(last[0], last[1], edge[0], color);
        triangle(last[1], edge[1], edge[0], color);
      }
      last = edge;
    }
  }
  const geo = parts.finish(),
    n = geo.attributes.position.count;
  const pos = [...geo.attributes.position.array, ...wing],
    colors = [...geo.attributes.color.array];
  const indices = [...geo.index.array],
    joint = new Float32Array(pos.length / 3);
  const color = new THREE.Color();
  for (let i = 0; i < tint.length; i++) {
    indices.push(n + i);
    color.set(tint[i]);
    colors.push(color.r, color.g, color.b);
    joint[n + i] = spans[i];
  }
  const bird = new THREE.BufferGeometry();
  bird.setIndex(indices);
  bird.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  bird.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  bird.setAttribute('span', new THREE.BufferAttribute(joint, 1));
  return bird;
}

function wings(shader) {
  shader.vertexShader =
    'attribute float span; attribute vec2 stroke;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
 #include <begin_vertex>
 if(span>0.){
   vec2 reach=vec2(min(.294,span),max(0.,span-.294));
   transformed.x=sign(position.x)*(.029+dot(reach,cos(stroke)));
   transformed.y+=dot(reach,sin(stroke));
   transformed.z-=reach.y*.38*max(0.,stroke.x-stroke.y);
 }`,
    );
}

// Each crossing has a new heading, group size, altitude and loose formation.
// Departures disappear in the distance before the next flight is scheduled.
export function birdFlights({ THREE, envGroup, kind, rng }) {
  const coast = kind === 'praia',
    random = rng(coast ? 517 : 293);
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = wings;
  const geometry = silhouette(THREE, coast);
  const dummy = new THREE.Object3D();
  const smooth = THREE.MathUtils.smoothstep;
  const capacity = 6;
  function flock(index) {
    const geo = geometry.clone();
    const stroke = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 2), 2);
    stroke.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('stroke', stroke);
    const mesh = new THREE.InstancedMesh(geo, material, capacity);
    mesh.name = coast ? 'gull-flock' : 'woodland-flock';
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    envGroup.add(mesh);
    const birds = Array.from({ length: capacity }, () => ({}));
    const stream = !coast && index === 0;
    let x, speed, direction, altitude, depth, bend, delay, time;
    function crossing(first) {
      direction = first && index === 0 ? 1 : random() < 0.5 ? -1 : 1;
      speed = (coast ? 6.6 : 5.7) + 2.25 * random();
      altitude = coast ? 2.45 + random() * 2.13 : stream ? 2.45 : 10.35 + random() * 2.76;
      depth = coast ? -27 - 10 * random() : -13 - 10 * random();
      bend = (random() - 0.5) * 7.4;
      mesh.count = first && index === 0 ? 5 : 2 + Math.floor(random() * (capacity - 1));
      x = first && index === 0 ? 6.5 : -direction * 76;
      delay = first ? (index === 0 ? 0 : random() * 3 + index * 2.7) : 1.6 + random() * 8.3;
      time = 0;
      let gap = 0;
      for (let i = 0; i < mesh.count; i++) {
        const bird = birds[i];
        bird.lag = gap;
        gap += 1.38 + random() * 1.14;
        bird.side = (random() - 0.5) * (stream ? 0.93 : 5.74);
        bird.rise = (random() - 0.5) * (stream ? 0.64 : 1.75);
        bird.scale = (coast ? 0.87 : 0.42) + random() * (coast ? 0.25 : 0.14);
        bird.phase = random() * Math.PI * 2;
        bird.hz = (coast ? 3.05 : 4.7) + random() * (coast ? 0.83 : 1.46);
        bird.flap = (coast ? 0.79 : 1.29) + random() * 0.99;
        bird.cycle = bird.flap + (coast ? 1.13 : 0.41) + random() * (coast ? 3.88 : 1.32);
        bird.offset = bird.cycle * random();
      }
    }
    crossing(true);
    function track(px) {
      if (stream) return natureStreamCenter(px);
      const away = Math.max(0, Math.abs(px) - 23);
      return depth + bend * Math.sin(px * 0.065 + index) - 0.021 * away * away;
    }
    return (dt) => {
      if (delay > 0) {
        delay -= dt;
        mesh.visible = false;
        if (delay > 0) return;
        dt = -delay;
      }
      mesh.visible = true;
      time += dt;
      x += direction * speed * dt;
      if (direction * x > 86) {
        crossing(false);
        mesh.visible = false;
        return;
      }
      for (let i = 0; i < mesh.count; i++) {
        const bird = birds[i],
          p = bird.phase;
        const px = x - direction * (bird.lag + 0.33 * Math.sin(time * 0.67 + p));
        const pz = track(px) + bird.side + (stream ? 0.18 : 0.85) * Math.sin(time * 0.84 + p);
        const slope = track(px + 0.5) - track(px - 0.5);
        const beat = (time + bird.offset) % bird.cycle;
        const envelope = smooth(beat, 0, 0.21) * (1 - smooth(beat, bird.flap - 0.24, bird.flap));
        const phase = 2 * Math.PI * time * bird.hz + p;
        const shoulder =
          0.074 + 0.056 * Math.sin(time * 1.58 + p) + 0.61 * envelope * Math.sin(phase);
        const tip = -0.097 + 0.041 * Math.cos(time + p) + 0.92 * envelope * Math.sin(phase - 0.69);
        stroke.setXY(i, shoulder, tip);
        const rise = 0.29 * Math.sin(time * 1.4 + p) + 0.47 * Math.sin(time * 0.61 + index);
        const lift = coast ? 3.1 * smooth(Math.abs(px), 22, 37) : 0;
        const y =
          altitude +
          lift +
          bird.rise +
          rise * (stream ? 0.44 : 1) -
          0.034 * envelope * Math.sin(phase);
        dummy.position.set(px, y, pz);
        const turn = track(px + 1) + track(px - 1) - 2 * track(px);
        dummy.rotation.set(
          -0.054 * Math.cos(time * 1.4 + p),
          Math.atan2(direction, direction * slope),
          direction * THREE.MathUtils.clamp(turn * 3, -0.37, 0.37) +
            0.067 * Math.sin(time * 1.08 + p),
          'YXZ',
        );
        const scale = bird.scale * (1 - smooth(Math.abs(px), 54, 74));
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      stroke.needsUpdate = true;
    };
  }
  const flights = Array.from({ length: coast ? 3 : 2 }, (_, i) => flock(i));
  const advance = (dt) => {
    for (const update of flights) update(dt);
  };
  advance(0);
  return advance;
}
