import { detailGeometry } from './detail-geometry.js';
import { softShadows } from './training-light.js';

// One coloured mesh for the shell, eye stalks, pincers and eight walking legs.
// The tips of alternating legs lift and swing while the hips stay attached.
function crabGeometry(THREE) {
  const parts = detailGeometry(THREE),
    gait = [];
  function oval(color, x, y, z, w, h, d) {
    parts.add(new THREE.SphereGeometry(1, 10, 6).scale(w, h, d), color, x, y, z);
  }
  function segment(color, from, to, base, tip) {
    const a = new THREE.Vector3(...from),
      b = new THREE.Vector3(...to);
    const mid = a.clone().lerp(b, 0.5);
    const tube = new THREE.CylinderGeometry(tip, base, a.distanceTo(b), 6);
    const turn = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      b.sub(a).normalize(),
    );
    tube.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(turn));
    parts.add(tube, color, mid.x, mid.y, mid.z);
  }
  oval(0xb44121, 0, 0.066, 0, 0.102, 0.049, 0.075);
  oval(0xd25f2f, 0, 0.087, -0.005, 0.091, 0.032, 0.066);
  for (const s of [-1, 1]) {
    segment(0x963c1b, [s * 0.04, 0.082, 0.043], [s * 0.049, 0.125, 0.061], 0.012, 0.008);
    oval(0x271815, s * 0.049, 0.124, 0.061, 0.012, 0.014, 0.012);
    segment(0xa6361a, [s * 0.065, 0.054, 0.037], [s * 0.132, 0.076, 0.094], 0.013, 0.018);
    oval(0xdc5122, s * 0.128, 0.083, 0.101, 0.034, 0.027, 0.028);
    for (const dy of [-1, 1]) {
      segment(
        0xed803e,
        [s * 0.12, 0.083 + dy * 0.01, 0.109],
        [s * 0.078, 0.095 + dy * 0.016, 0.141],
        0.014,
        0.002,
      );
    }
    for (let i = 0; i < 4; i++) {
      const start = parts.vertexCount;
      const z = 0.031 - i * 0.024;
      const knee = [s * (0.147 - 0.006 * i), 0.08, z * 1.83];
      segment(0xa43819, [s * 0.067, 0.056, z], knee, 0.012, 0.009);
      segment(0x792715, knee, [s * (0.19 - 0.007 * i), -0.002, z * 2.83], 0.009, 0.003);
      for (let j = start; j < parts.vertexCount; j++) gait[j] = s * (i % 2 ? 1 : -1);
    }
  }
  const geo = parts.finish();
  const phase = new Float32Array(parts.vertexCount);
  for (let i = 0; i < phase.length; i++) phase[i] = gait[i] || 0;
  geo.setAttribute('phase', new THREE.BufferAttribute(phase, 1));
  return geo;
}

export function beachCrabs(THREE, group, random) {
  // Three separate stretches of dry sand on each side, well beyond the driftwood.
  const paths = [
    [-31.6, -27.9],
    [-26.9, -22.2],
    [-20.1, -16.25],
    [16.6, 20.7],
    [22.4, 25.1],
    [27.6, 31.3],
  ];
  const geo = crabGeometry(THREE);
  const steps = new THREE.InstancedBufferAttribute(new Float32Array(paths.length * 2), 2);
  geo.setAttribute('stride', steps.setUsage(THREE.DynamicDrawUsage));
  const shell = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.43 });
  shell.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float phase; attribute vec2 stride;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
       float foot=1.-smoothstep(.0,.084,position.y);
       transformed.x+=phase*stride.x*foot;
       transformed.y+=max(0.,phase*stride.y)*foot;`,
      );
  };
  const crabs = new THREE.InstancedMesh(geo, shell, paths.length);
  crabs.name = 'shore-crabs';
  const shadows = softShadows(THREE, paths.length);
  shadows.name = 'crab-shadows';
  for (const mesh of [crabs, shadows]) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  const animals = paths.map(([lo, hi], i) => {
    crabs.setColorAt(i, new THREE.Color([0xffdbbb, 0xdfa984, 0xffeee0][i % 3]));
    const x = lo + (hi - lo) * random();
    const z = -5.35 + random() * 3.8;
    return {
      lo,
      hi,
      z,
      x,
      from: x,
      to: x,
      scale: 0.82 + 0.34 * random(),
      offset: random() * 6,
      bend: 0.16 + random() * 0.21,
      frequency: 0.8 + random() * 0.9,
      elapsed: 0,
      duration: 0,
      rest: i % 2 ? 0.44 + random() * 2 : 0,
    };
  });
  const pose = new THREE.Object3D();
  function update(dt) {
    for (let i = 0; i < animals.length; i++) {
      const c = animals[i];
      c.elapsed += dt;
      while (c.elapsed >= c.duration + c.rest) {
        c.elapsed -= c.duration + c.rest;
        c.from = c.to;
        const direction =
          c.from < c.lo + 0.6 ? 1 : c.from > c.hi - 0.6 ? -1 : random() < 0.5 ? 1 : -1;
        c.to = THREE.MathUtils.clamp(c.from + direction * (0.48 + random() * 1.14), c.lo, c.hi);
        c.duration = Math.abs(c.to - c.from) / (0.37 + 0.31 * random());
        c.rest = 0.6 + random() * 3.2;
      }
      const t = c.duration ? Math.min(1, c.elapsed / c.duration) : 1;
      c.x = c.from + (c.to - c.from) * t * t * (3 - 2 * t);
      const bend = c.offset + c.x * c.frequency;
      const z = c.z + c.bend * Math.sin(bend);
      const speed = Math.min(1, 9 * t * (1 - t));
      const phase = (c.x * 2 * Math.PI) / (0.153 * c.scale);
      steps.setXY(i, -0.032 * speed * Math.cos(phase), 0.026 * speed * Math.sin(phase));
      pose.position.set(c.x, 0, z);
      pose.rotation.y = -Math.atan(c.bend * c.frequency * Math.cos(bend));
      pose.scale.setScalar(c.scale);
      pose.updateMatrix();
      crabs.setMatrixAt(i, pose.matrix);
      pose.position.set(c.x + 0.014, 0.004, z + 0.046);
      pose.scale.set(0.67 * c.scale, 1, 0.59 * c.scale);
      pose.updateMatrix();
      shadows.setMatrixAt(i, pose.matrix);
    }
    steps.needsUpdate =
      crabs.instanceMatrix.needsUpdate =
      shadows.instanceMatrix.needsUpdate =
        true;
  }
  update(0);
  return update;
}
