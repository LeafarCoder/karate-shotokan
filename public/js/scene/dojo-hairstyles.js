import { createGroom } from './dojo-groom.js';
import { createHairSpring, finishDojoHair } from './dojo-hair.js';

// One indexed mesh per haircut. Work in millimetres around the skull centre,
// with +Z toward the face, and fit the result to each head at model switch.
export function createStudentHair(THREE, parent, cut, material, id) {
  const vertices = [],
    colors = [],
    indices = [],
    grainUV = [],
    flex = [];
  const { sin, cos, PI } = Math;
  const { point, sample: scalp, addStrands } = createGroom(THREE, cut);
  function surface(columns, rows, sample, weight) {
    const start = vertices.length / 3;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i < columns; i++) {
        const angle = (2 * PI * i) / columns;
        const tone = sample(angle, j / rows);
        flex.push(weight ? weight(j / rows) : 0);
        grainUV.push(cos(angle), sin(angle), sample === scalp ? j / rows : -(j + 0.01) / rows);
        vertices.push(point.x / 1000, point.y / 1000, point.z / 1000);
        colors.push(tone, tone, tone);
        if (!j) continue;
        const k = start + j * columns + i,
          next = start + j * columns + ((i + 1) % columns);
        indices.push(k - columns, next - columns, k, k, next - columns, next);
      }
    }
  }

  const cropped = cut === 'buzz' || cut === 'crew';
  const puff = cut === 'puff',
    braid = cut === 'braid',
    bun = cut === 'chignon';
  const coils = cut === 'fade';
  surface(100, 20, scalp);
  if (puff || bun) {
    // The tied silhouettes sit behind the crown, clear of the temples.
    surface(
      50,
      20,
      (a, t) => {
        const v = PI * (t - 0.5);
        const ridge = 1 + 0.048 * sin(15 * a + v * 5) + 0.028 * cos(23 * a + 7 * v);
        const r = cos(v) * ridge;
        if (puff) point.set(66 * r * sin(a), 39 + 59 * sin(v) * ridge, -133 + 43 * r * cos(a));
        else point.set(66 * r * sin(a), -9 + 41 * sin(v), -139 + 39 * r * cos(a));
        return 0.8 + 0.17 * sin(a * 15 + v * 5);
      },
      (t) => 0.041 + 0.01 * sin(PI * t),
    );
  }
  if (puff || coils) {
    const count = puff ? 104 : 96;
    for (let i = 0; i < count; i++) {
      const a = i * 2.4 + (puff ? 0.14 : 0.05) * sin(i * 17),
        y = 1 - ((i + 0.5) / count) * (puff ? 1.95 : 0.36);
      const r = Math.sqrt(1 - y * y),
        size = (puff ? 7.8 : 6.5) + 2.7 * sin(7 * a);
      const center = puff
        ? new THREE.Vector3(65 * r * sin(a), 39 + 57 * y, -133 + 41 * r * cos(a))
        : new THREE.Vector3(100 * r * sin(a), 3 + 131 * y, 133 * r * cos(a));
      surface(
        7,
        4,
        (u, t) => {
          const v = PI * (t - 0.5);
          point
            .set(cos(v) * sin(u), sin(v), cos(v) * cos(u))
            .multiplyScalar(size * (1 + 0.12 * sin(3 * u + v)))
            .add(center);
          return 0.94 + 0.23 * sin(9 * a) + 0.24 * cos(3 * u + v);
        },
        () => (puff ? 0.048 + 0.008 * y : 0),
      );
    }
  }
  if (braid) {
    // A soft gathered base bridges the scalp to the first crossover.
    surface(
      24,
      12,
      (a, t) => {
        const r = 32 - 13 * t + 2 * sin(11 * a + 4 * t);
        const arc = (t * PI) / 2;
        point.set(
          r * sin(a),
          -79 + (37 + r * cos(a)) * cos(arc),
          -83 - (34 + r * cos(a)) * sin(arc),
        );
        return 0.96 + 0.16 * sin(a * 11);
      },
      (t) => 0.004 * t,
    );
    surface(
      24,
      4,
      (a, t) => {
        point.set((22 + sin(t * PI) * 2) * sin(a), -74 - 9 * t, -117 + 19 * cos(a));
        return 0.16;
      },
      () => 0.004,
    );
    // The three bundles weave over and under each other before the tie.
    for (let i = 0; i < 3; i++) {
      surface(
        9,
        53,
        (a, t) => {
          const phase = 2 * PI * (2.4 * t + i / 3);
          const radius = 1 - 0.5 * t;

          point.set(
            (18 * sin(phase) + 15 * sin(a)) * radius,
            -79 - 181 * t,
            -117 - 29 * t + radius * (9 * sin(2 * phase) + 15 * cos(a)),
          );
          return 0.9 + 0.23 * sin(3 * a + phase);
        },
        (t) => 0.004 + 0.17 * t ** 1.44,
      );
    }
    surface(
      16,
      3,
      (a, t) => {
        point.set(17 * sin(a), -257 - 14 * t, -146 + 14 * cos(a));
        return 0.14;
      },
      () => 0.174,
    );
    for (let i = -2; i <= 2; i++) {
      surface(
        6,
        7,
        (a, t) => {
          point.set(
            i * (4 + 4 * t) + 8 * (1 - t) * sin(a),
            -266 - (41 + 8 * cos(i * 4)) * t,
            -146 + 9 * (1 - t) * cos(a) + 7 * sin(t * 4 + i),
          );
          return 0.9 + 0.14 * i;
        },
        (t) => 0.174 + 0.054 * t,
      );
    }
  }
  if (bun || braid || puff) {
    // Only the loose ends around the ear respond to the spring.
    for (const sign of [-1, 1])
      for (let i = 0; i < 5; i++) {
        const len = (bun ? 94 : 51) + 17 * sin(i * 8 + sign);
        surface(
          5,
          10,
          (a, t) => {
            const radius = (0.56 - 0.07 * i) * (1 - t ** 2);
            point.set(
              sign * (77 + 12 * sin(2.8 * t) + 2 * cos(i)) + radius * sin(a),
              32 - len * t,
              35 - 7 * i + 7 * sin(t * 6 + i) + radius * cos(a),
            );
            return 0.9 + 0.18 * sin(5 * i);
          },
          (t) => (bun ? 0.06 : 0.025) * t * t,
        );
      }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('comb', new THREE.Float32BufferAttribute(grainUV, 3));
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const hair = material.clone();
  const mobile = braid || puff || bun;
  if (mobile) {
    // Relative morphs keep the hairline fixed. Each lock's tip trails
    // its roots; the third offset foreshortens the swinging lengths.
    const offsets = [[], [], []];
    for (const w of flex) {
      offsets[0].push(w, 0, 0);
      offsets[1].push(0, puff ? w * 0.55 : 0, -w);
      offsets[2].push(0, w, 0);
    }
    geometry.morphTargetsRelative = true;
    geometry.morphAttributes.position = offsets.map((a) => new THREE.Float32BufferAttribute(a, 3));
    hair.morphTargets = true;
  }
  hair.vertexColors = true;
  hair.roughness = cropped ? 0.92 : coils || puff ? 0.74 : 0.55;
  hair.side = THREE.DoubleSide;
  hair.transparent = true;
  finishDojoHair(THREE, hair, cut, id);
  const head = new THREE.Mesh(geometry, hair);
  head.name = 'dojo-hair-' + cut;
  parent.add(head);
  const strandMotion = addStrands(head, material.color);
  const spring =
    mobile &&
    createHairSpring(
      THREE,
      head,
      new THREE.Vector3(0, puff ? 0.108 : 0.062, bun ? -0.12 : -0.106),
      braid ? 0.48 : puff ? 1.52 : 1.13,
      braid ? 2.45 : 1,
    );
  return {
    head,
    update(dt) {
      if (!spring) return;
      const { pitch, sway } = spring(dt);
      const bend = head.morphTargetInfluences;
      bend[0] = sin(sway);
      bend[1] = sin(pitch);
      bend[2] = 1 - cos(sway) * cos(pitch);
      strandMotion.set(bend[0], bend[2] + (puff ? 0.55 * bend[1] : 0), -bend[1]);
    },
    fit(model, face) {
      if (model === 'legacy') head.scale.set(1.075 * face.width, 1 - face.chin * 3, 0.88);
      else head.scale.set(1 + (face.width - 1) * 0.15, 1, model === 'kento' ? 0.9 : 1);
    },
  };
}
