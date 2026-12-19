// Each cut has its own temple recession, part, crown height, side
// volume and direction of growth. Coordinates in millimetres, +Z forward.
const cuts = {
  part: { lift: 21, side: 8, split: -0.23, sweep: 0.36, bend: 0.16, seed: 61 },
  puff: { lift: 8, side: 3, split: 0, sweep: 0.06, bend: 0, seed: 22 },
  braid: { lift: 12, side: 5, split: 0.02, sweep: 0.58, bend: 0.02, seed: 31 },
  crew: { lift: 12, side: 7, split: 0.04, sweep: 0.42, bend: -0.13, seed: 97 },
  quiff: { lift: 22, side: 8, split: 0.11, sweep: 0.67, bend: 0.09, seed: 82 },
  fade: { lift: 14, side: 2, split: 0, sweep: 0, bend: 0, seed: 29 },
  chignon: { lift: 16, side: 9, split: -0.05, sweep: 0.53, bend: -0.07, seed: 12 },
  buzz: { lift: 2, side: 1, split: 0, sweep: 0, bend: 0, seed: 37 },
  ponytail: { lift: 13, side: 6, split: 0.04, sweep: 0.54, bend: 0.06, seed: 74 },
};

export function createGroom(THREE, cut) {
  const { lift, side, split, sweep, bend, seed } = cuts[cut];
  const { sin, cos, PI, abs, max, exp } = Math;
  const { smoothstep } = THREE.MathUtils;
  const buzz = cut === 'buzz',
    fade = cut === 'fade',
    curls = fade || cut === 'puff';
  const swept = ['part', 'crew', 'quiff'].includes(cut);
  const tied = ['puff', 'braid', 'chignon', 'ponytail'].includes(cut);
  let state = seed;
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const point = new THREE.Vector3();

  // Trace the forehead, temple, sideburn, ear and nape. Each meridian
  // sweeps towards a point behind the crown, away from the face.
  function sample(a, t, extra = 0) {
    a = Math.atan2(sin(a), cos(a));
    const front = max(0, cos(a));
    const temple = abs(sin(a));
    const ear = abs(abs(a) - 1.58);
    const sideburn = exp(-(((abs(a) - (tied ? 1.39 : swept ? 1.24 : 1.32)) / 0.1) ** 2));
    const part = sin(a - split);
    const recession = (buzz ? 7 : cut === 'crew' ? 11 : 4) * sin(a * 3.1) ** 2 * front;
    const irregular = 1.5 * sin(7 * a + seed) + 1.2 * sin(13 * a) + 0.8 * cos(21 * a + seed);
    let hairline = (buzz ? 69 : fade ? 64 : 70) + recession + irregular;
    hairline -= 70 * smoothstep(abs(a), 0.78, 1.35) + (tied ? 8 : swept ? 7 : 16) * sideburn;
    hairline += 8 * exp(-ear * ear * 60);
    hairline -= (buzz || fade ? 45 : tied ? 70 : 60) * smoothstep(abs(a), 1.73, 2.56);
    const h = (hairline - 4) / 119;
    const fan = (Math.tanh(part * 6) * sweep + bend) * front * front;
    const pull = tied ? 0.22 : swept ? -0.21 : 0.085;
    const az =
      a + sin(t * PI) * (fan + pull * sin(a)) + 0.017 * sin(11 * a + seed) * sin(2 * PI * t);
    // Grow nearly vertically at the sideburns before bending back.
    // Rotating the upper rings avoids a crease at the top of each ear.
    const polar = (1 - t) * Math.acos(h);
    const ring = sin(polar),
      tilt = (tied ? 0.96 : cut === 'part' ? 0.49 : 0.644) * t * t;
    const x = ring * sin(az),
      y = cos(polar) * cos(tilt) + ring * cos(az) * sin(tilt),
      z = ring * cos(az) * cos(tilt) - cos(polar) * sin(tilt);
    const crown = smoothstep(y, 0.18, 0.89);
    const full = smoothstep(t, 0, 0.24);
    const wave =
      sin(a * 19 + 3 * t) + 0.64 * cos(a * 31 - t * 6 + seed) + 0.28 * sin(a * 53 + t * 5);
    const clumps = (buzz ? 0.35 : curls ? 1.8 : cut === 'part' ? 3.7 : 2.1) * wave;
    const separation = sweep * front * exp(-((part / 0.085) ** 2)) * (1 - smoothstep(t, 0.2, 0.85));
    const tousle = cut === 'part' ? 4 * sin(8 * a + 7 * t) + 2 * cos(5 * a + 11 * t) : 0;
    // At the pole every meridian has to meet at exactly the same point.
    const distinct = 1 - smoothstep(t, 0.74, 1);
    const bulk =
      (side +
        (lift - side) * crown +
        (clumps - 10 * separation + tousle * crown * front) * distinct) *
      full;
    const offset = bulk + extra - 6 * exp(-t * 41);
    // Flatten the sides, taper at the neck and keep the roots close to
    // the skull. The front follows the shallower curve of the forehead.
    const nape = smoothstep(-y, 0, 0.65);
    const rear = smoothstep(-z, -0.24, 0.49);
    const rx = 87 + (9 + 5 * rear) * crown - 10 * nape + 3 * rear * (1 - crown);
    const rz = z > 0 ? 122 + 6 * temple : 116 + 13 * crown - 31 * nape;
    // Longer cuts wrap behind the ear and fall against the nape.
    const fall = smoothstep(abs(a), 1.64, 2.16) * (1 - smoothstep(t, 0, 0.47));
    const length =
      cut === 'crew'
        ? 51
        : cut === 'quiff'
          ? 46
          : cut === 'part'
            ? 38
            : cut === 'braid'
              ? 25
              : buzz || fade
                ? 26
                : 15;
    const waveBack = swept ? (sin(y * 14 + 3 * a) * 3 + sin(y * 21 + seed) * 2) * distinct : 0;
    const back =
      rear * (1 - crown) * ((swept ? 5 : 0) + waveBack) +
      fall * (6 * sin(a * 22 + seed) + 4 * cos(11 * a));
    point.set(
      (rx + offset) * x,
      4 +
        (120 + offset + rear * 5 * crown) * y -
        (length + 4 * cos(16 * a) + 3 * sin(13 * a)) * fall,
      (rz + offset) * z - back + fall * 10,
    );
    const silver = cut === 'crew' ? 0.84 + 0.52 * temple * temple : 1;
    return silver * (0.83 + 0.09 * wave + 0.15 * crown - 0.17 * separation);
  }

  // Fibre paths are sampled from the same surface as the roots. A single
  // indexed line batch adds flyaways and breaks up the outside silhouette.
  function addStrands(head, baseColor) {
    const vertices = [],
      colors = [],
      indices = [],
      alpha = [];
    const color = new THREE.Color();
    function strand(steps, brightness, opacity, path) {
      const first = alpha.length;
      color.copy(baseColor).multiplyScalar(brightness);
      for (let j = 0; j <= steps; j++) {
        const s = j / steps;
        path(s);
        vertices.push(point.x * 0.001, point.y * 0.001, point.z * 0.001);
        colors.push(color.r, color.g, color.b);
        alpha.push(opacity * (1 - s ** 3));
        if (j) indices.push(first + j - 1, first + j);
      }
    }
    const count = buzz ? 850 : fade ? 1100 : 680;
    for (let i = 0; i < count; i++) {
      const a = PI * (random() * 2 - 1);
      const short = buzz || fade;
      const start = i % 3 === 0 ? 0.055 + 0.07 * random() : 0.05 + (short ? 0.83 : 0.64) * random();
      const length = Math.min(
        1 - start,
        (short ? 0.025 : 0.19) + (short ? 0.047 : 0.39) * random(),
      );
      const stray = random() < (cut === 'part' || cut === 'chignon' ? 0.26 : 0.14);
      const release = (stray ? 12 : 3.2) * random() * (buzz ? 0.46 : 1);
      const drift = (random() - 0.5) * (stray ? 0.24 : 0.055);
      const shade = random() ** 3;
      const brightness = cut === 'crew' ? 0.14 + shade * 0.85 : 0.27 + shade * 1.6;
      strand(short ? 4 : 9, brightness, stray ? 0.32 : swept || tied ? 0.16 : 0.48, (s) => {
        const t = start + length * s;
        const arc = sin(s * PI);
        const kink = curls
          ? sin(15 * s + a * 13) * 0.018
          : (stray ? 0.048 : 0.007) * sin(s * 6 + a * 8);
        sample(
          a + drift * s + kink * arc,
          t,
          0.8 + release * (stray ? s : arc) + (short ? 1.8 * s : 0),
        );
      });
    }
    if (!buzz && !fade) {
      // A few uneven arcs lift away from the crown and curl back in.
      for (let i = 0; i < 140; i++) {
        const a = (random() - 0.5) * 3.9;
        const start = 0.06 + random() * 0.32;
        const length = 0.13 + random() * 0.31;
        const lift = (cut === 'part' || cut === 'chignon' ? 16 : 10) * random();
        const drift = (random() - 0.5) * 0.51;
        strand(12, 0.3 + random() * 0.95, 0.31, (s) => {
          sample(a + drift * s + 0.04 * sin(8 * s), start + length * s, lift * sin(s * PI) + 1);
        });
      }
      // Strays around the ear and soft baby hairs at the temple.
      for (const sign of [-1, 1])
        for (let i = 0; i < 15; i++) {
          const a = sign * (1.05 + random() * 0.68);
          sample(a, 0.085);
          const root = point.clone();
          const length = (tied ? 34 : 14) * (0.35 + random());
          const curl = 1 + random() * 5;
          const drift = (random() - 0.45) * 32;
          strand(9, 0.3 + random(), 0.25, (s) => {
            point.set(
              root.x + sign * (curl * sin(3 * s) + s),
              root.y - length * s,
              root.z + drift * s + 6 * sin(5 * s),
            );
          });
        }
    }
    // The coils move with the tied bundle. Keep them in the same draw
    // call as the rooted fibres but give just their vertices spring weights.
    const rooted = alpha.length;
    const puff = cut === 'puff',
      bun = cut === 'chignon';
    const motion = new THREE.Vector3();
    if (puff || bun) {
      for (let i = 0; i < (puff ? 680 : 250); i++) {
        const a = random() * PI * 2;
        const v = Math.asin(2 * random() - 1);
        const length = puff ? 0.32 : 0.65;
        const lift = random() * (puff ? 17 : 16);
        strand(10, 0.33 + random(), 0.45, (s) => {
          const theta = a + s * length + (puff ? 0.15 : 0.09) * sin((puff ? 13 : 7) * s);
          const angle = v + length * s;
          const fuzz = lift * sin(s * PI);
          const r = cos(angle) * ((puff ? 69 : 66) + fuzz);
          point.set(
            r * sin(theta),
            (puff ? 39 : -9) + ((puff ? 61 : 41) + fuzz) * sin(angle),
            (puff ? -133 : -139) + (puff ? 0.64 : 0.59) * r * cos(theta),
          );
        });
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute('taper', new THREE.Float32BufferAttribute(alpha, 1));
    geometry.setIndex(indices);
    const weights = new Float32Array(alpha.length);
    weights.fill(puff ? 0.048 : 0.046, rooted);
    geometry.setAttribute('flex', new THREE.BufferAttribute(weights, 1));
    const material = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.swing = { value: motion };
      shader.vertexShader =
        'uniform vec3 swing; attribute float flex, taper; varying float density;\n' +
        shader.vertexShader
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed+=flex*swing;')
          .replace(
            '#include <project_vertex>',
            `
        #include <project_vertex>
        density = taper * smoothstep(.34,2.65,projectionMatrix[1][1]/gl_Position.w);
      `,
          );
      shader.fragmentShader =
        'varying float density;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          '#include <color_fragment>\n diffuseColor.a*=density;',
        );
    };
    const hair = new THREE.LineSegments(geometry, material);
    hair.name = 'dojo-strands-' + cut;
    hair.renderOrder = 1;
    head.add(hair);
    return motion;
  }
  return { point, sample, addStrands };
}
