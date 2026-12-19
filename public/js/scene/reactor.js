import { detailGeometry } from './detail-geometry.js';
import { reactorDeck } from './reactor-deck.js';
import { gateCharge, gateCount, gateCurtain, gateZ, plasmaColumn } from './reactor-fields.js';
import { gatehouse, reactorShaft, serviceBridges } from './reactor-shaft.js';
import { reactorPatrol } from './reactor-patrol.js';

export function createReactor({ THREE, envGroup, scene, renderer, random, rim, signal }) {
  const group = new THREE.Group();
  group.rotation.y = (15 * Math.PI) / 180;
  group.name = 'reactor-hall';
  envGroup.add(group);
  const clock = { value: 0 };
  const steel = detailGeometry(THREE),
    lamps = detailGeometry(THREE);
  const dark = 0x171929,
    trim = 0x41445d;
  // Leave the entire swept kata footprint level and free of raised joints.
  const prepare = reactorDeck(THREE, group, scene, renderer, 7.6, 40);
  steel.box(dark, 7.6, 0.39, 40, 0, -0.205, 0);
  for (const s of [-1, 1]) {
    steel.box(trim, 0.18, 0.28, 40, s * 3.79, -0.127, 0);
    steel.box(0x0d0e18, 0.27, 0.03, 40, s * 3.56, 0, 0);
    for (let i = 0; i < 42; i++) {
      const z = (i - 20.5) * 0.95;
      lamps.box(0xffefd8, 0.145, 0.023, 0.55, s * 3.56, 0.017, z);
      steel.box(trim, 0.133, 0.28, 0.075, s * 3.82, -0.26, z);
    }
  }
  // Keep the entry fixed at the bridge edge as the corridor grows.
  const endZ = gateZ(gateCount - 1) - 2.45;
  const length = -20 - endZ;
  const midZ = -20 - length / 2;
  gatehouse(THREE, steel, lamps, endZ);
  for (const s of [-1, 1]) {
    steel.box(dark, 0.65, 1.15, 0.85, s * 0.995, 4.195, -20.41);
    steel.box(0x313347, 0.4, 3.62, 0.27, s * 1.52, 1.81, -19.94);
    lamps.box(0xff7966, 0.033, 3.6, 0.038, s * 1.34, 1.8, -19.786);
    steel.box(0x323143, 0.24, 5.4, length, s * 1.45, 2.7, midZ);
    for (let i = 0; i < gateCount; i++) {
      const z = gateZ(i);
      if (i > 0) {
        const between = (z + gateZ(i - 1)) / 2;
        for (const h of [0.19, 0.31, 0.43, 1.64, 1.94]) {
          lamps.box(0xffdfc1, 0.036, 0.064, 1.75, s * 1.32, h, between);
        }
      }
      steel.box(0x535369, 0.28, 5.25, 0.29, s * 1.33, 2.625, z);
      lamps.box(0xff856f, 0.038, 5.28, 0.042, s * 1.178, 2.64, z);
      for (const h of [1.32, 1.72, 3.06, 3.46]) {
        steel.box(0x121224, 0.24, 0.31, 0.41, s * 1.205, h, z);
        const emitter = new THREE.CylinderGeometry(0.102, 0.102, 0.18, 12).rotateX(Math.PI / 2);
        lamps.add(emitter, 0xffdfbc, s * 1.235, h, z + 0.19);
      }
    }
  }
  steel.box(0x393341, 2.65, 0.13, length, 0, -0.065, midZ);
  steel.box(0x121329, 2.65, 0.14, length, 0, 5.33, midZ);
  steel.box(0x20243c, 2.8, 5.5, 0.1, 0, 2.68, endZ);
  for (const side of [-1, 1]) {
    lamps.box(0xafd6ff, 0.095, 5.25, 0.04, side * 0.85, 2.65, endZ + 0.1);
    for (let i = 0; i < 6; i++)
      lamps.box(0xabc4ee, 0.54, 0.055, 0.05, side * 0.31, 0.78 + 0.17 * i, endZ + 0.1);
  }
  lamps.box(0x7d89a6, 1.56, 0.06, length, 0, 5.21, midZ);
  const curtains = Array.from({ length: gateCount }, (_, i) => gateCurtain(THREE, clock, i));
  group.add(...curtains);
  reactorShaft(THREE, group, steel, lamps, random);
  // Crossings sit in front of the light shafts, with a clear path for patrols.
  for (const [y, z] of [
    [5.15, -18.95],
    [2.1, 19],
    [-3.3, 25],
  ]) {
    steel.box(0x292c41, 88, 0.23, 1.42, 0, y - 0.115, z);
    steel.box(0x0b1021, 88, 0.123, 1.04, 0, y - 0.29, z);
    for (let x = -43; x <= 43; x++) {
      steel.box(trim, 0.06, 0.22, 1.5, x, y - 0.16, z);
      for (const s of [-1, 1]) lamps.box(0xb7bed4, 0.57, 0.018, 0.062, x, y, z + 0.626 * s);
    }
  }
  const columns = [[0, 30, 4.35, true]];
  for (const s of [-1, 1]) {
    const left = s < 0;
    const bank = {
      front: left ? [-9, -16.3, 1.96] : [7, -16.3, 1.94],
      mid: left ? [-16, -3, 2.3] : [15, 1, 2.25],
      rear: [13 * s, left ? 14 : 13, 2],
      tail: [10 * s, 35, 2.3],
      outer: left ? [-25, 32, 3] : [24, 33, 3],
      deep: left ? [-10.65, -33, 1.65] : [6.9, -35, 1.72],
      side: [27 * s, left ? -8 : -7, 3.1],
      back: [32 * s, left ? 13 : 14, 2.75],
    };
    serviceBridges(THREE, steel, lamps, bank);
    columns.push(...Object.values(bank));
  }
  for (const [x, z, r, gold = false] of columns) {
    const beam = plasmaColumn(THREE, clock, gold);
    beam.name = gold ? 'golden-reactor' : 'plasma-column';
    beam.position.set(x, 0, z);
    beam.scale.x = r;
    beam.frustumCulled = false;
    group.add(beam);
    for (let i = -3; i <= 3; i++) {
      const y = gold ? i * 11 : i * 10 - 1.6;
      const segments = gold ? 64 : Math.abs(i) > 1 ? 24 : 40;
      const ring = new THREE.RingGeometry(r, r + 1.24, segments).rotateX(-Math.PI / 2);
      steel.add(ring, 0x33344a, x, y, z);
      steel.add(
        new THREE.CylinderGeometry(r + 1.24, r + 1.16, 0.26, segments, 1, true),
        0x222538,
        x,
        y - 0.13,
        z,
      );
      steel.add(
        new THREE.CylinderGeometry(r + 0.96, r + 0.8, 0.18, segments, 1, true),
        0x111324,
        x,
        y - 0.34,
        z,
      );
      if (gold) {
        // Feed the central ring from the far galleries opposite the deck.
        steel.box(0x2d3043, 2.24, 0.39, 25, 0, y - 0.205, 47.76);
        for (let j = 0; j < 20; j++)
          for (const s of [-1, 1]) {
            lamps.box(0xffd39b, 0.11, 0.022, 0.5, s * 0.96, y, 35.86 + j * 1.25);
          }
      }
      const n = Math.round((r + 0.6) * 12);
      for (let j = 0; j < n; j++) {
        const a = (j * 2 * Math.PI) / n;
        lamps.add(
          new THREE.PlaneGeometry(0.17, 0.79).rotateX(-Math.PI / 2).rotateY(a),
          gold ? 0xffdda3 : 0xd9d8fa,
          x + Math.sin(a) * (r + 0.63),
          y + 0.008,
          z + Math.cos(a) * (r + 0.63),
        );
      }
    }
  }
  steel.box(dark, 7.6, 0.38, 4.47, 0, -0.2, 22.23);
  const hull = new THREE.Mesh(
    steel.finish(),
    new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.66 }),
  );
  const lights = new THREE.Mesh(
    lamps.finish(),
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  );
  group.add(hull, lights);
  const patrol = reactorPatrol(THREE, group);
  // Scattered light outside the doorway fades with the fields themselves.
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(7.5, 9),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { power: { value: 1 } },
      vertexShader: `varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v;uniform float power;
      void main(){
        vec2 d=max(abs(v)-vec2(.145,.195),vec2(0.));
        float haze=exp(-dot(d,d)*65.);
        float edge=exp(-60.*abs(abs(v.x)-.163))*(1.-smoothstep(.15,.23,abs(v.y)));
        gl_FragColor=vec4(1.,.32,.19,power*(haze*.27+edge*.68));
      }`,
    }),
  );
  halo.position.set(0, 1.83, -19.55);
  halo.renderOrder = 22;
  group.add(halo);
  const gateGlow = new THREE.PointLight(0xff4b37, 1, 9, 2);
  gateGlow.position.set(0, 1.55, -18.95);
  group.add(gateGlow);
  function update(dt) {
    clock.value += dt;
    patrol(clock.value);
    let sum = 0;
    curtains.forEach((mesh, i) => {
      const charge = gateCharge(clock.value, i);
      mesh.material.uniforms.charge.value = charge;
      mesh.visible = charge > 0;
      sum += charge;
    });
    signal.time = clock.value;
    signal.power = sum / gateCount;
    halo.material.uniforms.power.value = signal.power;
    gateGlow.intensity = 1.25 * signal.power;
    rim.color.setRGB(
      0.58 + 0.42 * signal.power,
      0.63 - 0.18 * signal.power,
      1 - 0.28 * signal.power,
    );
  }
  update(0);
  const portal = new THREE.Vector3(),
    right = new THREE.Vector3();
  return {
    update,
    prepare(camera) {
      camera.updateMatrixWorld();
      portal
        .set(0, 1.7, -20)
        .applyAxisAngle(group.up, group.rotation.y)
        .sub(camera.position)
        .normalize();
      signal.bearing = 0.65 * portal.dot(right.setFromMatrixColumn(camera.matrixWorld, 0));
      prepare(camera);
    },
  };
}
