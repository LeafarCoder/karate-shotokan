import { profileFit, profiles } from './dojo-profile.js';
import { faceMetrics, fitPortrait, portraits, studentSkin } from './dojo-portrait.js';

// Keep the reference proportions fixed between lessons. Only the blink
// timing and a submillimetre cheek asymmetry vary between sessions.
const faces = new Map();
export function dojoFace(id, female = false) {
  if (!faces.has(id)) {
    const { eyes, chin, outline } = portraits[id];
    faces.set(id, {
      id,
      female,
      blinkPeriod: 3.2 + Math.random() * 2.9,
      blinkOffset: 0.3 + Math.random() * 2.8,
      width: 1 + (outline[1] - 114) * 0.003,
      chin: (200 - (chin - eyes[1])) * 0.00025,
      asymmetry: id === 'mat' ? 0 : (Math.random() - 0.5) * 1.3,
    });
  }
  return faces.get(id);
}

const bell = (x) => Math.exp(-x * x);

// Fit features in millimetres in the unposed head. All layers, including
// lashes, corneas and teeth, must pass through the same map before skinning.
function reshape(THREE, geo, face, rig, lid) {
  const { smoothstep, lerp } = THREE.MathUtils;
  const { eyes, brow, nose, mouth, chin, outline, lids, mandible, cheek } = portraits[face.id];
  const k = rig === 'kento',
    figure = rig === 'legacy';
  const { eyeY, originZ, pupil, nostril, lip, scale } = faceMetrics[rig];
  const eyeGap = eyes[2] * scale;
  const p = geo.attributes.position;
  const lidWidth = k ? 11.2 : 13.9;
  const aperture = k ? 6.6 : 9.4;
  const length = chin - eyes[1];
  const profile = profileFit(face.id, rig, length * scale);
  const pitch = THREE.MathUtils.clamp(
    profile.pitch - (nose[1] - eyes[1]) * scale * (1 - 10 / nostril),
    -4,
    4,
  );
  const angle = mandible[0] * scale - (k ? 59 : figure ? 54 : 57);
  const taper = mandible[1] * scale - (k ? 39 : figure ? 34 : 36);
  const size = figure ? 1 : (lids[0] * scale) / (k ? 12.4 : 15);
  const slope = figure ? 0 : -(lids[3] * 0.5 + (k ? -0.25 : 0.28)) / lidWidth;
  // Track the brow, base of the nose, lip seam and bottom of the chin.
  // Fade below the mandible to leave the neck and collar untouched.
  const rows = [
    [-65, 0],
    [-19, 19 - (eyes[1] - brow) * scale],
    [0, 0],
    [nostril, (nose[1] - eyes[1]) * scale - nostril],
    [lip, (mouth[1] - eyes[1]) * scale - lip],
    [124, length * scale - 124],
    [160, 0],
  ];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 1000,
      d = eyeY - p.getY(i) * 1000,
      z = p.getZ(i) * 1000 - originZ;
    const sign = Math.sign(x),
      side = Math.abs(x);
    if (d <= -65 || d >= 160 || side > 105 || z < 0) continue;
    const front = smoothstep(z, 10, k ? 66 : 76);
    const outer = smoothstep(z, 0, figure ? 22 : 38);
    if (!outer) continue;
    let j = 1;
    while (d > rows[j][0]) j++;
    const [a, u] = rows[j - 1],
      [b, v] = rows[j];
    const height = lerp(u, v, (d - a) / (b - a)) * (d < 0 ? 0.7 : 0.9);
    const orbit = side - pupil;
    const socket = bell(orbit / 20) * bell(d / 14);
    const socketWidth = bell(orbit / 17) * bell(d / 12);
    const ridge = bell((d + 18) / 11) * bell(orbit / 28);
    const cheekbone = bell((d - 30) / 29) * bell((side - 47) / 25);
    const bridgeMask = bell(x / 11) * bell((d - 4) / 20);
    const tipMask = bell(x / (nose[2] * 0.49)) * bell((d - nostril + 10) / 15);
    const wing = bell((d - nostril + 4) / 14) * (1 - smoothstep(side, 17, 37));
    const lips = bell((d - lip) / 15) * (1 - smoothstep(side, 26, 47));
    const lower = smoothstep(d, lip + 4, 107);
    const muzzle = smoothstep(d, nostril - 6, lip - 5) * bell(x / 33);
    const edge = smoothstep(side, 14, 54);
    const width = lerp(
      outline[1] * scale - (k ? 73 : figure ? 82 : 77),
      outline[3] * scale - (k ? 70 : 68),
      smoothstep(d, 15, lip),
    );
    const jaw = lerp(width, angle, smoothstep(d, lip - 6, 101));
    const contour = lerp(jaw * edge, taper * smoothstep(side, 5, 35), smoothstep(d, 90, 120));
    const jawMask =
      smoothstep(d, -40, 0) *
      (1 - smoothstep(d, 116, 132)) *
      (1 - smoothstep(d - z * 0.48, 84, 112));
    const dx =
      outer * contour * 0.92 * jawMask * (1 - socket) +
      front *
        (socket * (eyeGap - pupil) * 0.94 +
          socketWidth * orbit * (size - 1) +
          wing * 0.9 * side * ((nose[2] * scale) / (k ? 18 : 17) - 1) +
          lips * side * ((mouth[2] * scale) / (k ? 26 : 27) - 1));
    // Scale each half of the aperture separately, keeping both corners
    // and the line where the lids meet on a common slant.
    const open = figure ? 1 : (2 * (d < 0 ? lids[1] + 0.6 : lids[2] - 0.6) * scale) / aperture;
    // Compensate for vertical stretching of the brow and nose at
    // the opening. The displacement decays smoothly into the socket.
    const eyelid =
      socket *
      (d * bell(d / 10) * (open - 1) * (k ? 0.77 : 0.9) +
        slope * orbit -
        (figure ? 0 : height * 0.8));
    const depth =
      profile.root * bridgeMask +
      profile.tip * tipMask +
      (cheek + sign * face.asymmetry) * cheekbone +
      ridge * (face.female ? -2 : 1.6) +
      muzzle * lerp(profile.mouth, profile.chin, lower) +
      (face.id === 'high-defender' ? 3 : 1) * bell((d - 108) / 15) * bell(x / 32);
    const shift = height + eyelid + tipMask * pitch * 0.74;
    p.setXYZ(
      i,
      (x + sign * dx) * 0.001,
      (eyeY - d - front * shift) * 0.001,
      (originZ + z + front * depth) * 0.001,
    );
    if (lid && Math.abs(d) < 20) {
      // The seam follows the eye corners. Fall off above and below the
      // rim so a blink doesn't pull the brow or cheek into the crease.
      const radius = Math.abs(orbit) / lidWidth;
      const rim = Math.sqrt(Math.max(0, 1 - radius * radius)) * (aperture / 2);
      const weight =
        (1 - smoothstep(radius, 0.82, 1.08)) *
        (1 - smoothstep(Math.abs(d), rim + 0.7, rim + 10)) *
        smoothstep(z, k ? 69 : 75, k ? 82 : 94);
      const closed = 1.4 * (1 - radius * radius) + slope * orbit;
      const travel = THREE.MathUtils.clamp(d + front * shift - closed, -rim * 1.7 - 2, rim * 1.65);
      lid.setXYZ(i, 0, travel * weight * 0.001, 0.0018 * weight);
    }
  }
}

export function sculptFace(THREE, mesh, face, kento) {
  const geo = mesh.geometry.clone();
  const rig = kento ? 'kento' : 'mpfb';
  if (mesh.name === 'MPFB_Human' || mesh.name === 'Object_233') {
    fitPortrait(THREE, geo, face, rig);
  }
  const lid =
    geo.attributes.portraitUV || mesh.name === 'MPFB_Eyelashes'
      ? new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3)
      : null;
  reshape(THREE, geo, face, rig, lid);
  if (!kento) geo.computeVertexNormals();
  mesh.geometry = geo;
  if (lid) {
    lid.name = 'blink';
    geo.morphTargetsRelative = true;
    geo.morphAttributes.position = [lid];
    mesh.updateMorphTargets();
  }
}

// Figura has no imported head. Form a continuous low-detail surface with
// a brow, cheekbones, nose and chin so the same grid wraps around it.
export function figureHead(THREE, face, M) {
  const head = new THREE.Group();
  const geometry = new THREE.SphereGeometry(1, 32, 36);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    // Concentrate the available rings around the nose and lips.
    const a = Math.atan2(p.getX(i), p.getZ(i));
    const az = a - 0.56 * Math.sin(a);
    const v = Math.asin(p.getY(i));
    const latitude = v - 0.31 * Math.cos(v);
    const x = Math.cos(latitude) * Math.sin(az),
      y = Math.sin(latitude),
      z = Math.cos(latitude) * Math.cos(az);
    const jaw = Math.max(0, -y);
    const side = Math.abs(x);
    const nose =
      bell(x / 0.18) * (0.018 * bell((y + 0.32) / 0.115) + 0.008 * bell((y + 0.18) / 0.25)) +
      0.005 * bell((side - 0.15) / 0.084) * bell((y + 0.38) / 0.09);
    const mouth =
      bell(x / 0.37) *
      (0.017 * bell((jaw - 0.59) / 0.15) +
        0.005 * bell((jaw - 0.58) / 0.048) +
        0.006 * bell((jaw - 0.68) / 0.055));
    const chin = 0.009 * bell(x / 0.43) * bell((jaw - 0.876) / 0.107);
    const orbit = bell((side - 0.4) / 0.19) * bell(y / 0.105);
    const profile = 0.012 * jaw + 0.064 * jaw ** 4;
    // Tuck the back of the low-detail skull under the nape.
    const nape =
      THREE.MathUtils.smoothstep(-z, 0.05, 0.6) * THREE.MathUtils.smoothstep(jaw, 0.09, 0.63);
    const cheek = 0.008 * bell((side - 0.46) / 0.28) * bell((y + 0.27) / 0.24);
    const front = Math.max(0, z);
    const forehead = 0.009 * THREE.MathUtils.smoothstep(y, 0.1, 0.56);
    p.setXYZ(
      i,
      x * 0.081 * (1 + 0.08 * jaw - 0.16 * nape),
      y * 0.127,
      z * (0.108 - 0.033 * nape) +
        profile +
        front * (nose + cheek + mouth + chin + forehead - 0.006 * orbit + 0.012 * jaw),
    );
  }
  fitPortrait(THREE, geometry, face, 'legacy');
  reshape(THREE, geometry, face, 'legacy');
  geometry.scale(1.025 * face.width, 1, face.id === 'mat' ? 0.83 : 0.92);
  geometry.computeVertexNormals();
  const skin = M.skin.clone();
  studentSkin(THREE, skin, face, 'legacy');
  const skull = new THREE.Mesh(geometry, skin);
  skull.name = 'dojo-figure-face';
  head.add(skull);
  const [earX, eyeLine] = profiles[face.id];
  for (const sign of [-1, 1]) {
    const ear = new THREE.SphereGeometry(1, 10, 8);
    const position = ear.attributes.position;
    const front = new THREE.BufferAttribute(new Float32Array(position.count * 4), 4);
    const side = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
    for (let i = 0; i < position.count; i++) {
      const u = (earX + position.getZ(i) * 26 - position.getY(i) * 6) / 1254;
      const v = 1 - (eyeLine + 31 - position.getY(i) * 41) / 1254;
      front.setXYZW(i, u, v, 0, 1);
      side.setXYZ(i, u, v, Math.max(0, sign * position.getX(i)) ** 0.35);
    }
    ear.setAttribute('portraitUV', front);
    ear.setAttribute('profileUV', side);
    const mesh = new THREE.Mesh(ear, skin);
    mesh.position.set(sign * 0.086 * face.width, -0.018, 0.003);
    mesh.scale.set(0.01, 0.028, 0.017);
    head.add(mesh);
  }
  return head;
}
