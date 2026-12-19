import { surfacingWhale } from './beach-whale.js';
import { snowHare } from './snow-hare.js';
import { VOLCANIC_CRATER } from './volcanic-details.js';
import { softShadows } from './training-light.js';

const events = {
  praia: surfacingWhale,
  neve: snowHare,
  natureza: butterflies,
  vulcao: lavaFountain,
  dojo: paperCrane,
  ferroviarios: basketball,
};

// Count time in the active scene. The group is invisible between visits.
export function sceneSurprise(THREE, envGroup, kind, random) {
  const group = new THREE.Group();
  group.name = 'scene-surprise';
  group.visible = false;
  envGroup.add(group);
  const animate = events[kind]({
    THREE,
    group,
    random,
    sea: envGroup.getObjectByName('beach-sea'),
    ash: envGroup.getObjectByName('volcanic-smoke')?.material.map,
  });
  let age = -55;
  return (dt) => {
    age += dt;
    if (age < 0) return;
    if (age >= 8) {
      animate(8);
      group.visible = false;
      do age -= 54 + 12 * random();
      while (age >= 8);
      if (age < 0) return;
    }
    group.visible = true;
    animate(age);
  };
}

// A single folded sheet with a long neck, tucked beak and hinged wings.
function paperCrane({ THREE, group }) {
  const crane = new THREE.Group();
  crane.name = 'origami-crane';
  group.add(crane);
  function fold(points, color) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
    const part = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
    );
    crane.add(part);
    return part;
  }
  const tail = [-0.51, 0.29, 0],
    chest = [0.13, 0.01, 0],
    head = [0.32, 0.37, 0],
    foot = [-0.04, -0.09, 0];
  const wings = [];
  for (const sign of [-1, 1]) {
    const hip = [-0.15, 0.04, 0.055 * sign],
      neck = [0.26, 0.27, 0.024 * sign];
    fold([tail, hip, foot, hip, foot, chest], 0xcc281c);
    fold([hip, chest, [0, 0.15, 0]], 0xffb345);
    fold([chest, foot, neck, chest, neck, head], 0xf34123);
    fold([head, neck, [0.45, 0.23, 0]], 0x9b2218);
    const tip = [-0.24, 0.03, 0.54 * sign],
      ridge = [-0.035, 0.095, 0.15 * sign];
    wings.push([sign, fold([hip, tip, ridge], 0xffead1), fold([chest, ridge, tip], 0xf74b23)]);
  }
  return (t) => {
    const a = 2.1 * t;
    crane.position.set(
      -11 + 1.22 * t,
      1.39 + 0.22 * Math.sin(a) + 0.11 * Math.sin(t * 5),
      -10.9 + 0.66 * Math.cos(t),
    );
    crane.rotation.set(0.19 * Math.sin(a), 0.34 * Math.sin(t), 0.13 * Math.cos(a));
    for (const [sign, left, right] of wings)
      left.rotation.x = right.rotation.x = -sign * (0.43 + 0.64 * Math.sin(5.2 * t));
  };
}

// A loose ball crosses the far end of the hall. Each rebound loses energy,
// then the ball rolls the rest of the way along the mat.
function basketball({ THREE, group }) {
  const radius = 0.124;
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 32, 20),
    new THREE.MeshStandardMaterial({ color: 0xe75a15, roughness: 0.72 }),
  );
  ball.name = 'stray-basketball';
  group.add(ball);
  const seam = new THREE.MeshBasicMaterial({ color: 0x241815, transparent: true });
  ball.material.transparent = true;
  for (const angle of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.003, 5, 44), seam);
    stripe.rotation.set(angle === Math.PI / 2 ? angle : 0, angle, 0);
    ball.add(stripe);
  }
  const shadow = softShadows(THREE, 1);
  shadow.setMatrixAt(0, new THREE.Matrix4());
  group.add(shadow);
  return (t) => {
    const s = Math.max(0, t - 0.65);
    const distance = 2.73 * s - 0.14 * s * s;
    let flight = 1.14,
      age = s;
    while (age > flight && flight > 0.1) {
      age -= flight;
      flight *= 0.69;
    }
    const h = flight > 0.1 ? 4.905 * age * (flight - age) : 0;
    ball.position.set(-5.41 + distance, radius + h, -9.6 + 0.11 * distance);
    ball.rotation.z = -distance / radius;
    ball.rotation.y = 0.4;
    const fade =
      THREE.MathUtils.smoothstep(t, 0.65, 0.82) *
      (1 - THREE.MathUtils.smoothstep(distance, 10.6, 11.38));
    ball.material.opacity = seam.opacity = fade;
    ball.visible = shadow.visible = fade > 0;
    shadow.position.set(ball.position.x, 0.008, ball.position.z);
    shadow.scale.setScalar(fade * (0.54 + 0.24 * h));
  };
}

// A small flight of butterflies lifts from the stream bank. Both wings of
// each butterfly share its path, but open and fold about opposite hinges.
function butterflies({ THREE, group, random }) {
  const outline = new THREE.Shape();
  outline.moveTo(0, 0);
  outline.bezierCurveTo(0.04, 0.087, 0.15, 0.13, 0.116, 0.025);
  outline.quadraticCurveTo(0.106, -0.009, 0.061, -0.008);
  outline.bezierCurveTo(0.105, -0.061, 0.026, -0.099, 0, 0);
  const geo = new THREE.ShapeGeometry(outline, 6).rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    const light = p.getX(i) > 0.105 ? 0.19 : 1;
    colors.push(light, light, light);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const seeds = Array.from({ length: 13 }, () => random() * 6.28);
  const wings = new THREE.InstancedMesh(
    geo,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    seeds.length * 2,
  );
  wings.name = 'stream-butterflies';
  wings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  wings.frustumCulled = false;
  group.add(wings);
  const transform = new THREE.Object3D();
  for (let i = 0; i < wings.count; i++)
    wings.setColorAt(i, new THREE.Color(Math.floor(i / 2) % 4 ? 0x32bcff : 0xffae29));
  return (t) => {
    seeds.forEach((phase, i) => {
      const u = Math.max(0, t - 0.12 * i);
      const envelope =
        THREE.MathUtils.smoothstep(u, 0, 0.8) * (1 - THREE.MathUtils.smoothstep(u, 5.3, 6.45));
      const a = 2.4 * u + phase;
      transform.position.set(
        -7.3 + 1.14 * u + 0.65 * Math.sin(a),
        0.15 + envelope * (1.29 + 0.47 * Math.sin(0.63 * a) + 0.17 * Math.sin(a * 2.15)),
        -6.4 + 0.82 * Math.cos(a) + 0.4 * Math.sin(phase),
      );
      transform.scale.setScalar(envelope * (0.67 + 0.19 * Math.sin(phase)));
      for (const side of [0, 1]) {
        const flap = 0.71 + 0.72 * Math.sin((32 + i * 0.77) * u + phase);
        transform.rotation.set(
          0.3 * Math.cos(a),
          -1.25 + 0.81 * Math.sin(a),
          side ? Math.PI - flap : flap,
          'YXZ',
        );
        transform.updateMatrix();
        wings.setMatrixAt(2 * i + side, transform.matrix);
      }
    });
    wings.instanceMatrix.needsUpdate = true;
  };
}

function lavaFountain({ THREE, group, random, ash }) {
  const drops = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshBasicMaterial(),
    290,
  );
  drops.name = 'lava-fountain';
  drops.setColorAt(0, new THREE.Color());
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  drops.frustumCulled = false;
  group.add(drops);
  const jets = Array.from({ length: drops.count }, (_, i) => {
    const pulse = i % 3,
      angle = random() * 2 * Math.PI;
    const spread = 0.15 + random() * 0.97;
    return {
      start: 0.45 + pulse * 1.78 + random() * 0.96,
      vx: Math.cos(angle) * spread,
      vz: Math.sin(angle) * spread,
      speed: (pulse === 1 ? 6.65 : 5.35) * (0.44 + 0.56 * random()),
      size: 0.012 + 0.053 * random() ** 3,
    };
  });
  const point = new THREE.Object3D(),
    color = new THREE.Color();
  const { x, z, level } = VOLCANIC_CRATER;
  // The strongest burst sheds a tilted smoke ring. Keep its billows in
  // one draw and reuse the summit's ash texture as the ring disperses.
  const ring = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      map: ash || null,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    84,
  );
  ring.name = 'smoke-ring';
  ring.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  ring.frustumCulled = false;
  group.add(ring);
  const cinders = new THREE.Color(0xff9a52),
    smoke = new THREE.Color(0x9c9293);
  return (t) => {
    let count = 0;
    for (const jet of jets) {
      const age = t - jet.start,
        height = age * (jet.speed - 4.905 * age);
      if (age <= 0 || height < 0) continue;
      point.position.set(
        x - 1.36 + jet.vx * (age + 0.15),
        level + height,
        z + 0.3 + jet.vz * (age + 0.15),
      );
      point.scale.set(jet.size, jet.size * (1 + 0.35 * Math.abs(jet.speed - 9.81 * age)), jet.size);
      point.rotation.z = -Math.atan2(jet.vx, jet.speed - 9.81 * age);
      point.updateMatrix();
      drops.setMatrixAt(count, point.matrix);
      drops.setColorAt(count++, color.setRGB(1.7, 0.1 + 0.84 * Math.exp(-2.2 * age), 0.026));
    }
    drops.count = count;
    drops.instanceMatrix.needsUpdate = true;
    drops.instanceColor.needsUpdate = true;
    const age = t - 2.68;
    ring.visible = age > 0 && age < 4.6;
    if (!ring.visible) return;
    const r = 0.39 + 0.46 * age;
    ring.material.opacity =
      0.58 *
      THREE.MathUtils.smoothstep(age, 0, 0.38) *
      (1 - THREE.MathUtils.smoothstep(age, 2.1, 4.6));
    ring.material.color.copy(cinders).lerp(smoke, THREE.MathUtils.smoothstep(age, 0, 1.8));
    for (let i = 0; i < ring.count; i++) {
      const angle = (2 * Math.PI * i) / ring.count;
      const twist = angle * 5 + age * 1.7;
      const reach = r + 0.08 * age * Math.sin(twist) + 0.046 * Math.cos(i * 13.4);
      point.position.set(
        x - 1.36 - 0.4 * age + reach * Math.cos(angle),
        level + 0.13 + 0.93 * age + 0.28 * r * Math.sin(angle) + 0.035 * age * Math.sin(twist * 2),
        z + 0.3 - 0.15 * age + reach * Math.sin(angle),
      );
      point.scale.setScalar(0.29 + 0.134 * age + 0.074 * Math.sin(5.2 * i + age));
      point.rotation.set(0.16 * Math.sin(angle), 0.47 + 0.4 * Math.sin(angle * 3), i + age);
      point.updateMatrix();
      ring.setMatrixAt(i, point.matrix);
    }
    ring.instanceMatrix.needsUpdate = true;
  };
}
