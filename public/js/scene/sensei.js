import { prepareTrousers } from './sensei-trousers.js';
import { finishCotton } from './sensei-cotton.js';
import { prepareSleeves } from './sensei-sleeves.js';
import { complexion } from './sensei-skin.js';
import { prepareBelt } from './sensei-belt.js';

// The dojo renderer outputs linear RGB. Match its unconverted palette for
// the photographic maps without changing lights or the other characters.
export function prepareSensei(THREE, root, rest) {
  let drape, seat, sleeves;
  let portrait;
  root.traverse((mesh) => {
    if (mesh.userData.groom) portrait = mesh.material.map;
  });
  const belt = prepareBelt(THREE, root);
  const folds = [];
  root.traverse((mesh) => {
    if (!mesh.isSkinnedMesh) return;
    const material = mesh.material;
    if (material.map) {
      material.map.encoding = THREE.LinearEncoding;
      if (mesh.name === 'MPFB_Human') {
        material.color.setRGB(0.86, 0.87, 0.91);
        material.roughness = 0.58;
        if (portrait) complexion(material, portrait, false);
      } else if (mesh.name === 'MPFB_Hair') {
        if (portrait) complexion(material, portrait, true);
        material.roughness = 0.53;
        material.alphaTest = 0.25;
      } else if (mesh.name === 'MPFB_Eyebrows') {
        mesh.visible = !portrait;
      } else if (mesh.name === 'MPFB_Eyelashes') {
        material.opacity = 0.44;
      } else if (mesh.name === 'MPFB_Teeth') {
        material.color.setRGB(0.16, 0.06, 0.045);
      } else if (mesh.name === 'MPFB_Eyes') {
        material.roughness = 0.29;
        // A soft key reflected by the cornea follows the viewing angle.
        material.onBeforeCompile = (shader) => {
          shader.vertexShader =
            'varying vec3 eyePoint;\n' +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              '#include <begin_vertex>\n eyePoint=position;',
            );
          shader.fragmentShader =
            'varying vec3 eyePoint;\n' +
            shader.fragmentShader
              .replace(
                '#include <map_fragment>',
                `
          #include <map_fragment>
          diffuseColor.r = mix(diffuseColor.r, diffuseColor.g, .55);
          diffuseColor.rgb *= vec3(1.,.92,.88);
          `,
              )
              .replace(
                '#include <tonemapping_fragment>',
                `
          vec2 lid = vec2(abs(eyePoint.x)-.0338,eyePoint.y-1.6764)/vec2(.0145,.0051);
          float occlusion = smoothstep(.57,1.08,length(lid));
          gl_FragColor.rgb *= vec3(1.,.98,.95) - vec3(.32,.43,.45)*occlusion;
          gl_FragColor.rgb *= 1.17-.26*smoothstep(-.35,.8,lid.y);
          vec3 shine = normalize(normal + vec3(.14,-.095,.0));
          gl_FragColor.rgb += vec3(.47,.5,.56)*smoothstep(.994,1.,shine.z);
          #include <tonemapping_fragment>
          `,
              );
        };
      }
    }
    if (mesh.morphTargetDictionary?.hip_l !== undefined) {
      finishCotton(THREE, mesh);
      seat = prepareTrousers(THREE, mesh, settle);
    }
    if (mesh.userData.hemAnchor) {
      finishCotton(THREE, mesh);
      drape = prepareHem(THREE, mesh);
      sleeves = prepareSleeves(THREE, mesh, settle);
    }
    for (const [name, index] of Object.entries(mesh.morphTargetDictionary || {})) {
      const [joint, side] = name.split('_');
      folds.push({ mesh, index, joint, key: side.toUpperCase(), spring: { value: 0, speed: 0 } });
    }
  });
  const direction = new THREE.Vector3();
  const jointPosition = new THREE.Vector3();
  const proximal = new THREE.Vector3();
  const distal = new THREE.Vector3();
  const inverse = new THREE.Quaternion();
  const legs = { L: new THREE.Vector3(), R: new THREE.Vector3() };
  const knees = { L: new THREE.Vector3(), R: new THREE.Vector3() };
  const ankles = { L: new THREE.Vector3(), R: new THREE.Vector3() };
  const origin = new THREE.Vector3();
  const { smoothstep } = THREE.MathUtils;
  function contact(x, y, z) {
    drape.contact(x, y, z);
    belt.contact(x, y, z);
  }
  return (pose, pelvis, dt) => {
    // Undo both the rotation in the solved pose and the rig's pelvic bind tilt.
    pelvis.getWorldQuaternion(inverse).invert().premultiply(rest.get('pelvis').worldQuaternion);
    pelvis.getWorldPosition(origin);
    for (const key of ['L', 'R']) {
      knees[key]
        .fromArray(pose['knee' + key])
        .sub(origin)
        .applyQuaternion(inverse)
        .add(rest.get('pelvis').position);
      ankles[key]
        .fromArray(pose['foot' + key].p)
        .sub(origin)
        .applyQuaternion(inverse)
        .add(rest.get('pelvis').position);
      legs[key]
        .fromArray(pose['knee' + key])
        .sub(jointPosition.fromArray(pose['hip' + key]))
        .applyQuaternion(inverse)
        .normalize();
    }

    for (const { mesh, index, joint, key, spring } of folds) {
      let amount;
      if (joint === 'hip') {
        amount = smoothstep(legs[key].y, -0.86, 0.2);
      } else if (joint === 'shoulder') {
        // Counterbalance puts the opposite side of the jacket under tension.
        const reach = direction
          .fromArray(pose['el' + key])
          .sub(jointPosition.fromArray(pose['sh' + key]))
          .normalize();
        const opposite = legs[key === 'L' ? 'R' : 'L'];
        amount = 0.55 * smoothstep(reach.y, -0.92, 0.1) + 0.45 * smoothstep(opposite.y, -0.7, 0.22);
      } else {
        const elbow = joint === 'elbow';
        const center = jointPosition.fromArray(pose[(elbow ? 'el' : 'knee') + key]);
        proximal
          .fromArray(pose[(elbow ? 'sh' : 'hip') + key])
          .sub(center)
          .normalize();
        distal
          .fromArray(elbow ? pose['h' + key].w : pose['foot' + key].p)
          .sub(center)
          .normalize();
        amount = smoothstep(proximal.dot(distal), -0.96, 0.54);
      }
      mesh.morphTargetInfluences[index] = 0.64 * amount + 0.36 * settle(spring, amount, dt);
    }
    const highLeg = Math.max(knees.L.y, knees.R.y, ankles.L.y, ankles.R.y) > 0.86;
    seat(contact, highLeg, dt);
    drape.draw(dt);
    sleeves(highLeg, dt, pose);
    belt.draw(legs, inverse, dt);
  };
}

// Analytic critically damped spring. Snap on initial draw, jumps and long
// frames so stale motion never drags the garment across a new technique.
function settle(spring, target, dt) {
  if (!spring.ready || dt <= 0 || dt >= 0.09 || Math.abs(target - spring.target) > 0.75) {
    spring.value = target;
    spring.speed = 0;
    spring.ready = true;
  } else {
    const k = 26,
      decay = Math.exp(-k * dt);
    const delta = spring.value - target;
    const step = (spring.speed + k * delta) * dt;
    spring.value = target + (delta + step) * decay;
    spring.speed = (spring.speed - k * step) * decay;
  }
  spring.target = target;
  return spring.value;
}

// Each radial strip hangs from the obi. Sample the posed trousers in
// pelvis space to find how far that strip can descend before contact.
// Keeping strip order fixed prevents the front panels folding through
// one another when the leg changes direction.
function prepareHem(THREE, mesh) {
  const { geometry } = mesh;
  const { position, normal, _cut: cut } = geometry.attributes;
  const anchor = mesh.userData.hemAnchor;
  const bins = 96,
    toBin = bins / (2 * Math.PI);
  const height = new Float32Array(bins);
  const support = new Float32Array(bins);
  const reach = new Float32Array(bins);
  const width = new Float32Array(bins);
  const lateral = Array.from({ length: bins }, () => ({}));
  const springs = Array.from({ length: bins }, () => ({}));
  const waist = 0.173,
    depth = 0.126,
    center = 0.008,
    flare = 0.42;
  const points = [];
  for (let i = 0; i < position.count; i++) {
    if (cut.getX(i) !== 0 || cut.getZ(i) <= 0) continue;
    const a = cut.getY(i),
      t = cut.getZ(i);
    const idx = (a * toBin + bins) % bins,
      k = Math.floor(idx);
    const flute =
      0.003 * Math.sin(13 * a - 1.6 * t + 0.6 * Math.sin(6 * a + 2 * t)) +
      0.0014 * Math.cos(21 * a + 1.6 * t) +
      0.0036 * Math.sin(7 * a + 0.7 * t);
    const edge =
      0.004 * Math.sin(4 * a) + 0.0035 * Math.cos(7 * a) + 0.002 * Math.cos(15 * a - 0.7);
    const bias = t - 0.29 * Math.sin(3 * a + 0.7);
    const pleat =
      0.007 * Math.exp(-((bias - 0.49) ** 2) / 0.01) -
      0.004 * Math.exp(-((bias - 0.6) ** 2) / 0.006);
    points.push({ i, t, k, w: idx - k, edge, flute, pleat, x: Math.sin(a), z: Math.cos(a) });
  }
  position.setUsage(THREE.DynamicDrawUsage);
  normal.setUsage(THREE.DynamicDrawUsage);
  const patch = new THREE.BufferGeometry(),
    indices = [];
  const triangles = geometry.index.array;
  for (let i = 0; i < triangles.length; i += 3) {
    const a = triangles[i],
      b = triangles[i + 1],
      c = triangles[i + 2];
    if (Math.min(position.getY(a), position.getY(b), position.getY(c)) < anchor)
      indices.push(a, b, c);
  }
  patch.setIndex(indices);
  patch.setAttribute('position', position);
  function contact(x, y, z) {
    if (y < 0.75) return;
    const u = x / waist,
      v = (z - center) / depth;
    const r = Math.sqrt(u * u + v * v);
    if (r <= 0.93 || r > 1.55) return;
    const t = Math.min(1, (r - 0.93) / flare);
    const k = (Math.round(Math.atan2(u, v) * toBin) + bins) % bins;
    const drop = Math.max(0.017, (anchor - y - 0.014) / t);
    height[k] = Math.max(height[k], 0.226 - drop);
    reach[k] = Math.max(reach[k], Math.min(flare, r - 0.93));
  }
  function draw(dt) {
    support.fill(0);
    width.fill(0.16);
    // Spread pressure along the grain. Lift immediately, then let the
    // released cloth settle without dropping through the moving leg.
    for (let i = 0; i < bins; i++) {
      if (!reach[i]) continue;
      for (let j = -15; j <= 15; j++) {
        const k = (i + j + bins) % bins;
        // A relaxed panel turns down after it has cleared the widest
        // part of the hip. Spread a leg contact into the adjacent strips.
        width[k] = Math.max(
          width[k],
          reach[i] * (1 - THREE.MathUtils.smoothstep(Math.abs(j), 2, 11)),
        );
        support[k] = Math.max(
          support[k],
          height[i] * (1 - THREE.MathUtils.smoothstep(Math.abs(j), 3, 15)),
        );
      }
    }
    for (let i = 0; i < bins; i++) {
      let sum = 0;
      reach[i] = Math.max(width[i], settle(lateral[i], width[i], dt));
      for (let j = -2; j <= 2; j++) sum += support[(i + j + bins) % bins] * (3 - Math.abs(j));
      const target = sum / 9;
      height[i] = Math.max(target, settle(springs[i], target, dt));
    }
    for (const { i, t, k, w, edge, flute, pleat, x, z } of points) {
      const lift = height[k] * (1 - w) + height[(k + 1) % bins] * w;
      const spread = reach[k] * (1 - w) + reach[(k + 1) % bins] * w;
      const pressure = THREE.MathUtils.smoothstep(lift, 0, 0.135);
      const bend = 1 + flare * t - (flare - spread) * t * t * (1 - pressure);
      const ripple = (flute * (1 - 0.45 * pressure) + 0.65 * pleat * pressure) * t;
      const drop = (0.226 - lift + edge) * t;
      position.setXYZ(
        i,
        x * (waist * bend + ripple),
        anchor - drop,
        z * (depth * bend + ripple) + center,
      );
    }
    patch.computeVertexNormals();
    for (const p of points) normal.copyAt(p.i, patch.attributes.normal, p.i);
    normal.needsUpdate = position.needsUpdate = true;
    height.fill(0);
    reach.fill(0);
  }
  return { contact, draw };
}
