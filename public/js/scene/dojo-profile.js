// Right-facing profile sheet. Pixel anchors in the full 1254 px atlas:
// ear centre X, eye Y, chin Y, nasal root X, tip X/Y, upper lip X,
// chin X. The front photo supplies the vertical scale for each head.
export const profiles = {
  'oi-front': [170, 166, 346, 355, 393, 217, 375, 369],
  'oi-rear': [610, 167, 342, 782, 818, 217, 810, 793],
  'age-front': [1027, 176, 340, 1195, 1231, 230, 1211, 1196],
  'age-rear': [182, 578, 759, 352, 387, 641, 375, 367],
  'high-attacker': [594, 578, 758, 768, 800, 638, 789, 774],
  'high-defender': [999, 574, 768, 1191, 1226, 620, 1223, 1218],
  'middle-attacker': [188, 1006, 1184, 367, 410, 1060, 394, 382],
  'middle-defender': [575, 996, 1194, 779, 817, 1054, 805, 800],
  mat: [1027, 1009, 1183, 1197, 1231, 1064, 1221, 1207],
};

// Work relative to the lip plane, so the crop and head size in each cell
// don't become differences in nose length. The rigs have different neutral
// chin and bridge depths. Keep some of the native shape around the eyes.
export function profileFit(id, rig, height) {
  const [, eye, bottom, root, tip, tipY, lip, chin] = profiles[id];
  const mm = height / (bottom - eye);
  const k = rig === 'kento',
    figure = rig === 'legacy';
  const mouth = (13 - (tip - lip) * mm) * 0.55 + 1.6;
  return {
    root: 0.55 * (mouth + (root - lip) * mm + (k ? 7 : 8)),
    tip: mouth + (tip - lip) * mm - 13,
    pitch: (tipY - eye) * mm,
    mouth,
    chin: mouth + (chin - lip) * mm + (k ? 3 : figure ? 8 : 6),
  };
}

let atlas;
export const profileReady = { value: 0 };
export function profileTexture(THREE) {
  if (!atlas && typeof globalThis.document?.createElementNS === 'function') {
    atlas = new THREE.TextureLoader().load('./images/materials/dojo-profiles.jpg', () => {
      profileReady.value = 1;
    });
    atlas.anisotropy = 4;
  }
  return atlas;
}

// Blend mirrored side views on the temples and lateral jaw. Stop short
// of the ears, eyelids and mouth so those features only appear once.
export function fitSide(THREE, geometry, id, metrics, rig) {
  const { smoothstep, clamp } = THREE.MathUtils;
  const [ear, eye, bottom, root, , , lip] = profiles[id];
  const { eyeY, originZ } = metrics;
  const k = rig === 'kento';
  const p = geometry.attributes.position;
  const uv = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(p.getX(i)) * 1000;
    const d = eyeY - p.getY(i) * 1000;
    const z = p.getZ(i) * 1000 - originZ;
    uv.setXYZ(i, ear / 1254, 1 - eye / 1254, 0);
    if (x < 26 || z < 5 || d < -70 || d > 126) continue;
    const lower = smoothstep(d, 14, 54);
    const depth = z / (k ? 106 : rig === 'legacy' ? 107 : 120);
    const px = ear + depth * (lip - ear);
    const py = eye + (d * (bottom - eye)) / 125;
    const width = smoothstep(x, 55 - 28 * lower, 73 - 23 * lower);
    const mask =
      width *
      smoothstep(px - ear, 24, 64) *
      (1 - smoothstep(px, root - 96 + lower * 52, root - 65 + lower * 54)) *
      smoothstep(d, -65, -29) *
      (1 - smoothstep(d, 89, 116));
    uv.setXYZ(i, clamp(px, ear, lip) / 1254, 1 - py / 1254, mask);
  }
  geometry.setAttribute('profileUV', uv);
}
