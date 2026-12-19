import { detailGeometry } from './detail-geometry.js';

const tau = Math.PI * 2;
const axisZ = 4;
const ink = 0x0b0e1b,
  gunmetal = 0x20243a,
  lip = 0x3e4560;

// The shaft is open above and below. Work in cylindrical coordinates for
// the outer galleries, then in deck coordinates for the suspended crossings.
export function reactorShaft(THREE, group, steel, lamps, random) {
  const shell = detailGeometry(THREE);
  const lights = [];
  const point = (angle, r) => [Math.sin(angle) * r, axisZ + Math.cos(angle) * r];
  function radial(color, angle, r, y, width, height, depth) {
    const [x, z] = point(angle, r);
    shell.add(new THREE.BoxGeometry(width, height, depth).rotateY(angle), color, x, y, z);
  }
  function windowLight(angle, r, y, width, height, color) {
    const [x, z] = point(angle, r);
    lights.push([x, y, z, angle, width, height, color]);
  }
  // Caps and fascia span exactly the same arc, including on the underside.
  function gallery(inner, outer, y, height, start, span, color) {
    const n = Math.ceil(span * 16);
    const side = (r) => new THREE.CylinderGeometry(r, r, height, n, 1, true, start, span);
    const face = new THREE.RingGeometry(inner, outer, n, 1, start - Math.PI / 2, span).rotateX(
      -Math.PI / 2,
    );
    shell.add(side(inner), color, 0, y - height / 2, axisZ);
    shell.add(side(outer), ink, 0, y - height / 2, axisZ);
    shell.add(face, lip, 0, y, axisZ);
    shell.add(face, ink, 0, y - height, axisZ);
  }
  // Deep, unlit gaps are visible between groups of structural ribs.
  shell.add(new THREE.CylinderGeometry(65, 65, 194, 128, 1, true), ink, 0, 0, axisZ);
  for (let i = 0; i < 48; i++) {
    const a = (tau * i) / 48;
    const r = i % 4 === 0 ? 51 : i % 2 ? 60 : 56;
    radial(gunmetal, a, r + 2, 0, 4.7, 172, 4);
    for (const s of [-1, 1]) {
      radial(lip, a + s * 0.036, r, 0, 0.24, 170, 0.55);
      radial(ink, a + s * 0.021, r, 0, 0.54, 170, 0.4);
    }
    for (let j = -5; j <= 5; j++) {
      const y = j * 13 + 2;
      radial(ink, a, r - 0.24, y, 3.8, 2.1, 0.52);
      const warm = random() > 0.36;
      for (let row = 0; row < 3; row++) {
        for (let l = -2; l <= 2; l++) {
          if (random() < 0.26) continue;
          windowLight(
            a + l * 0.012,
            r - 0.56,
            y + row * 0.295 - 0.32,
            0.46,
            0.115,
            warm ? 0xffbe88 : 0x9caedd,
          );
        }
      }
      windowLight(a + 0.03, r - 0.06, y + 4.8, 0.14, 0.12, 0xff796d);
    }
  }
  // Broken rings step in and out from the back wall. Each terrace is
  // supported by a cluster of ribs, leaving long sightlines past its ends.
  for (let level = -5; level <= 5; level++) {
    const y = level * 13 + 3.3;
    gallery(55, 65, y, 0.42, 0, tau, gunmetal);
    for (let bay = 0; bay < 6; bay++) {
      const a = (bay * tau) / 6 + ((level % 2) * tau) / 12;
      const r = 47.5 + random() * 4,
        span = 0.53 + random() * 0.42;
      const top = y - 1.6 - random() * 3.4;
      gallery(r, 56, top, 1.58, a - span / 2, span, ink);
      gallery(r - 0.42, r + 0.2, top + 0.08, 0.28, a - span / 2, span, lip);
      gallery(r - 0.22, r + 0.2, top - 1.46, 0.21, a - span / 2, span, gunmetal);
      for (let j = -10; j <= 10; j++) {
        const angle = a + (span * j) / 22;
        if (j % 5 === 0) radial(gunmetal, angle, r - 0.26, top - 0.69, 0.44, 2.12, 0.67);
        else if (random() > 0.14)
          windowLight(angle, r - 0.1, top - 0.67, span * 1.52, 0.17, j % 3 ? 0xb7c9f4 : 0xf9d1ac);
      }
    }
  }
  // Concentric service levels frame the drop below the training deck.
  for (const [y, r] of [
    [-55, 9],
    [-39, 11],
    [-25, 42],
    [-14, 44],
    [16, 44],
    [29, 42],
    [48, 11],
    [65, 9],
  ]) {
    gallery(r, r + 2.7, y, 0.61, 0, tau, gunmetal);
    for (let i = 0; i < 96; i++) {
      const a = (tau * i) / 96;
      windowLight(a, r - 0.06, y - 0.29, 0.38, 0.085, i % 8 ? 0x9cadcf : 0xffb584);
      if (i % 12 === 0) radial(gunmetal, a + 0.22, (r + 55) / 2, y - 0.43, 1.56, 0.84, 55 - r);
    }
  }
  // Fade the upper and lower decks toward the shaft haze. Grouping the
  // distant surfaces in a single unlit mesh keeps their cost low in the mirror.
  const geometry = shell.finish();
  const { color: tint, position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    const shade = (0.89 + 0.11 * Math.cos(y * 0.52)) * (1 - 0.74 * Math.min(1, Math.abs(y) / 68));
    tint.setXYZ(i, tint.getX(i) * shade, tint.getY(i) * shade, tint.getZ(i) * shade);
  }
  const drum = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
    }),
  );
  drum.name = 'reactor-shaft';
  group.add(drum);
  const windows = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
    lights.length,
  );
  windows.name = 'shaft-windows';
  const panel = new THREE.Object3D(),
    color = new THREE.Color();
  lights.forEach(([x, y, z, a, w, h, c], i) => {
    panel.position.set(x, y, z);
    panel.rotation.y = a;
    panel.scale.set(w, h, 1);
    panel.updateMatrix();
    windows.setMatrixAt(i, panel.matrix);
    windows.setColorAt(i, color.set(c));
  });
  group.add(windows);
  // A pair of service towers at the ends of each through crossing conceals
  // the patrol wrap and ties the gantry into the outer galleries.
  for (const z of [-18.95, 19, 25]) {
    for (const s of [-1, 1]) {
      const x = s * 44;
      steel.box(gunmetal, 4, 126, 4.6, x, 0, z);
      steel.box(ink, 1.1, 125, 2.7, x - s * 1.6, 0, z);
      for (const side of [-1, 1]) {
        steel.box(lip, 0.72, 124, 0.38, x - s * 2, 0, z + side * 1.62);
        for (let j = -4; j <= 4; j++)
          lamps.box(0x9eb3de, 0.05, 0.72, 0.16, x - s * 2.39, j * 11 + 0.58, z + side * 1.62);
      }
    }
  }
}

// A short projecting gatehouse replaces the wall across the end of the deck.
// Its outer ribs straddle the opening, with the six fields inside the spine.
export function gatehouse(THREE, steel, lamps, endZ) {
  const mid = (-20 + endZ) / 2,
    depth = -20 - endZ;
  steel.box(ink, 3.8, 0.85, depth, 0, 5.75, mid);
  steel.box(gunmetal, 4.1, 0.86, depth, 0, -0.52, mid);
  steel.box(ink, 5.3, 112, 4, 0, 0, endZ - 2.1);
  for (const s of [-1, 1]) {
    steel.box(ink, 3.8, 51, 3.4, 0, 2.6 + s * 29, -29);
    for (let i = 0; i < 5; i++) {
      const y = 2.6 + s * (9 + i * 10);
      steel.box(gunmetal, 6.6, 1.52, 5.6, 0, y, -27.5);
      steel.box(ink, 5.15, 0.84, 0.16, 0, y, -24.68);
      for (let j = -4; j <= 4; j++) lamps.box(0x989eb8, 0.31, 0.082, 0.05, j * 0.53, y, -24.57);
    }
  }
  steel.box(gunmetal, 3.4, 1.6, 0.65, 0, 5.55, -20.4);
  steel.box(ink, 5.76, 1.19, 0.84, 0, -0.605, -20.43);
  for (const s of [-1, 1]) {
    steel.box(ink, 1.59, 6.42, depth, 2.115 * s, 2.66, mid);
    steel.box(gunmetal, 0.88, 8.4, 5.1, 3.26 * s, 2.68, -22.58);
    steel.box(lip, 0.17, 7.94, 0.35, 2.53 * s, 2.38, -20.05);
    for (let j = 0; j < 3; j++) {
      const x = s * (2.04 + j * 0.32);
      steel.box(0x292d42, 0.23, 5.2, 0.26, x, 2.58, -19.99);
      lamps.box(0x8e9dc3, 0.07, 0.07, 0.045, x, 3.27 - j * 0.17, -19.837);
    }
    steel.box(ink, 1.56, 117, 6.9, s * 2.57, 0, -28.3);
    steel.box(gunmetal, 0.57, 116, 7.7, s * 3.15, 0, -28.4);

    steel.box(lip, 0.1, 116, 0.4, s * 3.21, 0, -24.43);
    for (const dir of [-1, 1]) {
      const y = dir === 1 ? 9.24 : -4.13;
      steel.add(
        new THREE.BoxGeometry(0.8, 7.04, 1.18).rotateX(dir * -0.63),
        gunmetal,
        3.16 * s,
        y,
        -22.93,
      );
      for (let i = 0; i < 3; i++) {
        lamps.box(0xffc28f, 0.47, 0.088, 0.05, s * 3.24, 2.63 + dir * (3.28 + 0.18 * i), -19.997);
      }
    }
  }
}

// Connect the service collars at their outer lip, leaving the plasma clear.
// Alternating radial and circumferential spans keep the central airspace open.
export function serviceBridges(THREE, steel, lamps, bank) {
  function span(from, to, y) {
    const [x, z, r] = from,
      [x2, z2, r2] = to;
    const dx = x2 - x,
      dz = z2 - z,
      d = Math.hypot(dx, dz);
    const start = r + 0.95,
      end = d - r2 - 0.95;
    const angle = Math.atan2(dx, dz);
    const at = (u) => [x + (dx * u) / d, z + (dz * u) / d];
    const [cx, cz] = at((start + end) / 2);
    const beam = (color, w, h, drop) => {
      steel.add(new THREE.BoxGeometry(w, h, end - start).rotateY(angle), color, cx, y - drop, cz);
    };
    beam(0x303549, 1.51, 0.21, 0.122);
    beam(ink, 1.16, 0.19, 0.31);
    const n = Math.floor((end - start) / 1.23);
    const strip = new THREE.PlaneGeometry(0.105, 0.61).rotateX(-Math.PI / 2).rotateY(angle);
    for (let i = 0; i < n; i++) {
      const [px, pz] = at(start + ((i + 0.5) * (end - start)) / n);
      for (const side of [-0.61, 0.61]) {
        lamps.add(strip, 0xbcc9ef, px + (side * dz) / d, y + 0.002, pz - (side * dx) / d);
      }
    }
  }
  const { front, mid, rear, tail, outer, deep, side, back } = bank;
  for (let tier = -3; tier <= 3; tier++) {
    const y = tier * 10 - 1.6;
    if (tier % 2 === 0) {
      span(front, deep, y);
      span(mid, side, y);
      span(rear, back, y);
      span(tail, outer, y);
      span(outer, back, y);
    } else {
      span(front, mid, y);
      span(mid, rear, y);
      span(rear, tail, y);
      span(deep, side, y);
      span(side, back, y);
      span(back, outer, y);
    }
  }
}
