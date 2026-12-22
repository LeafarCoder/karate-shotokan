import { fitSide, profileReady, profileTexture } from './dojo-profile.js';

// Measurements in the 1254x1254 portrait sheet, ordered like the contact
// sheet. Coordinates are pixels from top left. Each feature is its centre
// and half-width. The outline measures usable skin at the brow, eye, nose,
// mouth and jaw, excluding ears, background and hair.
// Lids give the half-span, height above/below the pupil and outer corner
// rise. Mandible widths are measured 45 and 16 pixels above the chin.
export const portraits = {
  'oi-front': {
    lids: [28, 9, 10, -2],
    mandible: [98, 60],
    cheek: 0,
    hairline: 49,
    eyes: [214, 169, 54],
    brow: 145,
    nose: [216, 242, 30],
    mouth: [216, 289, 47],
    chin: 373,
    outline: [108, 111, 113, 109, 91],
  },
  'oi-rear': {
    lids: [30, 10, 11, 2],
    mandible: [90, 53],
    cheek: 4,
    hairline: 36,
    eyes: [630, 175, 59],
    brow: 135,
    nose: [632, 248, 35],
    mouth: [632, 298, 48],
    chin: 372,
    outline: [113, 118, 116, 109, 89],
  },
  'age-front': {
    lids: [27, 9, 10, 2],
    mandible: [82, 45],
    cheek: 1,
    hairline: 55,
    eyes: [1049, 184, 54],
    brow: 151,
    nose: [1049, 260, 25],
    mouth: [1049, 303, 42],
    chin: 370,
    outline: [107, 110, 107, 99, 77],
  },
  'age-rear': {
    lids: [26, 6, 8, -3],
    mandible: [88, 50],
    cheek: -2,
    hairline: 455,
    eyes: [218, 579, 52],
    brow: 546,
    nose: [221, 660, 30],
    mouth: [221, 705, 45],
    chin: 780,
    outline: [106, 111, 113, 106, 82],
  },
  'high-attacker': {
    lids: [25, 7, 8, 2],
    mandible: [83, 44],
    cheek: 2,
    hairline: 459,
    eyes: [630, 578, 51],
    brow: 546,
    nose: [632, 658, 30],
    mouth: [631, 703, 39],
    chin: 778,
    outline: [106, 111, 111, 103, 78],
  },
  'high-defender': {
    lids: [29, 7, 9, 1],
    mandible: [106, 68],
    cheek: 2,
    hairline: 453,
    eyes: [1050, 569, 57],
    brow: 544,
    nose: [1051, 628, 37],
    mouth: [1053, 680, 51],
    chin: 782,
    outline: [112, 117, 122, 118, 102],
  },
  'middle-attacker': {
    lids: [29, 10, 11, -1],
    mandible: [94, 56],
    cheek: 3,
    hairline: 880,
    eyes: [216, 1009, 56],
    brow: 981,
    nose: [218, 1087, 28],
    mouth: [219, 1133, 47],
    chin: 1206,
    outline: [111, 116, 113, 105, 82],
  },
  'middle-defender': {
    lids: [29, 8, 9, -2],
    mandible: [101, 64],
    cheek: -1,
    hairline: 881,
    eyes: [631, 999, 57],
    brow: 977,
    nose: [632, 1077, 32],
    mouth: [632, 1126, 49],
    chin: 1212,
    outline: [116, 119, 120, 112, 92],
  },
  mat: {
    lids: [27, 8, 9, 4],
    mandible: [84, 47],
    cheek: 3,
    hairline: 886,
    eyes: [1055, 1013, 51],
    brow: 981,
    nose: [1056, 1091, 30],
    mouth: [1057, 1136, 41],
    chin: 1206,
    outline: [109, 115, 113, 103, 77],
  },
};

// Neutral mesh landmarks in millimetres. Use the same positions for
// the sculpt, skin UVs and corneas so the textures move with the face.
export const faceMetrics = {
  kento: { eyeY: 1685, originZ: -84, pupil: 32, nostril: 44, lip: 67, scale: 0.632 },
  mpfb: { eyeY: 1676.4, originZ: 55, pupil: 33.8, nostril: 51, lip: 77, scale: 0.656 },
  legacy: { eyeY: 0, originZ: 0, pupil: 33.8, nostril: 51, lip: 77, scale: 0.66 },
};

let atlas;
const ready = { value: 0 };
export function portraitTexture(THREE) {
  if (!atlas && typeof globalThis.document?.createElementNS === 'function') {
    atlas = new THREE.TextureLoader().load('./images/materials/dojo-faces.jpg', () => {
      ready.value = 1;
    });
    atlas.anisotropy = 4;
  }
  return atlas;
}

// Allocate a second UV set in the original bind pose. Each horizontal
// section has an interior anchor (e.g. mouth corner) and a silhouette
// anchor so that wider features don't stretch the whole side of the head.
// Z feathers the UVs into the native skin map and W shades small recesses.
export function fitPortrait(THREE, geometry, face, rig) {
  const { eyes, brow, nose, mouth, chin, outline, hairline } = portraits[face.id];
  const { smoothstep, clamp, lerp } = THREE.MathUtils;
  const kento = rig === 'kento';
  const figure = rig === 'legacy';
  const [cx, cy, spacing] = eyes;
  const { eyeY, originZ, pupil, nostril, lip } = faceMetrics[rig];
  // Depth below eye, horizontal model anchors (mm), photo anchors (px).
  const rows = [
    [-104, pupil, 60, cx, hairline - 30, pupil * 1.48, 92],
    [-76, pupil, 73, cx, hairline, pupil * 1.56, 117],
    [-51, pupil, 76, cx, lerp(hairline, brow, 0.44), pupil * 1.59, 120],
    [-19, pupil, 78, cx, brow, spacing, outline[0]],
    [0, pupil, 79, ...eyes, outline[1]],
    [nostril, kento ? 18 : 17, 76, ...nose, outline[2]],
    [lip, kento ? 26 : 27, 69, ...mouth, outline[3]],
    [103, 23, 56, mouth[0], lerp(mouth[1], chin, 0.53), mouth[2] * 0.86, outline[4]],
    [126, 14, 40, mouth[0], chin - 9, 24, 44],
  ];
  const p = geometry.attributes.position;
  const uv = new THREE.BufferAttribute(new Float32Array(p.count * 4), 4);
  const midX = cx / 1254,
    midY = 1 - cy / 1254;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 1000;
    const d = eyeY - p.getY(i) * 1000;
    const z = p.getZ(i) * 1000 - originZ;
    const side = Math.abs(x);
    uv.setXYZW(i, midX, midY, 0, 1);
    if (d < -110 || d > 155 || side > 105 || z < -20) continue;
    let j = 1;
    while (j < rows.length - 1 && d > rows[j][0]) j++;
    const a = rows[j - 1],
      b = rows[j];
    const t = clamp((d - a[0]) / (b[0] - a[0]), 0, 1);
    const at = (k) => lerp(a[k], b[k], t);
    const inner = at(1),
      edge = at(2);
    const offset =
      side < inner
        ? (side / inner) * at(5)
        : lerp(at(5), at(6) * 0.96, clamp((side - inner) / (edge - inner), 0, 1));
    // The nostril cavities sit above the central septum. Pull the
    // shadow onto the recess, leaving the tip and lip anchors fixed.
    const ala = figure ? 0 : smoothstep(side, 0, 7) * (1 - smoothstep(side, 12, 20));
    const hollow = Math.exp(-(((d - nostril + 4) / 9) ** 2)) * ala;
    const px = at(3) + Math.sign(x) * offset;
    const py = at(4) + (kento ? 5.4 : 1.2) * hollow;
    // Only the detailed meshes need openings for separate eyes.
    const orbit = Math.hypot((side - pupil) / (kento ? 13 : 15), d / (kento ? 4.7 : 5.7));
    let coverage =
      smoothstep(z, kento ? 14 : 22, kento ? 50 : 60) *
      (1 - smoothstep(side, edge * 0.76, edge)) *
      smoothstep(d, -104, -87) *
      (1 - smoothstep(d, 111, 127));
    if (face.female) {
      // The jaw curves in ahead of the neck in the portraits. Avoid
      // projecting the background and the shadow under the chin.
      coverage *= 1 - smoothstep(d + side * 0.49, 96, 124);
    }
    if (!figure) coverage *= smoothstep(orbit, 0.95, 1.54);
    // Preserve soft occlusion on the waterline and inside Kento's
    // nostril cavities, which otherwise pick up lit cheek colours.
    const inset = kento ? hollow * (1 - smoothstep(z, 104, 111)) * (1 - smoothstep(d, 38, 42)) : 0;
    const rim = figure ? 0 : 1 - smoothstep(orbit, 0.8, 1.35);
    const shade = 1 - (0.42 * inset + 0.28 * rim) * smoothstep(z, 48, 72);
    uv.setXYZW(i, px / 1254, 1 - py / 1254, coverage, shade);
  }
  geometry.setAttribute('portraitUV', uv);
  fitSide(THREE, geometry, face.id, faceMetrics[rig], rig);
}

// Median RGB of clear cheek and forehead patches in each front and side
// portrait. Divide out the studio skin colour so the model supplies the tone.
const referenceSkin = {
  'oi-front': [
    [182, 131, 113],
    [176, 126, 104],
  ],
  'oi-rear': [
    [149, 100, 81],
    [148, 100, 76],
  ],
  'age-front': [
    [186, 137, 125],
    [185, 140, 121],
  ],
  'age-rear': [
    [176, 127, 107],
    [170, 124, 102],
  ],
  'high-attacker': [
    [186, 140, 122],
    [192, 148, 128],
  ],
  'high-defender': [
    [148, 101, 85],
    [144, 99, 79],
  ],
  'middle-attacker': [
    [188, 134, 119],
    [186, 137, 116],
  ],
  'middle-defender': [
    [172, 120, 105],
    [170, 119, 99],
  ],
  mat: [
    [188, 144, 126],
    [192, 148, 127],
  ],
};

// The shader samples UVs attached to the vertices before morphs or skinning.
// Only the face gets the second colour layer. Keep native normal, roughness
// and shadow response, including the eyelids during a blink.
export function studentSkin(THREE, material, face, rig, torso = false) {
  const texture = portraitTexture(THREE);
  const shirt = face.female && (rig === 'mpfb' || torso);
  material.customProgramCacheKey = () => 'dojo-uv-' + [torso, shirt].join('-');
  material.onBeforeCompile = (shader) => {
    shader.uniforms.studentPortrait = { value: texture };
    if (!torso) {
      shader.uniforms.profileAtlas = { value: profileTexture(THREE) };
      shader.uniforms.profileReady = profileReady;
      const [front, side] = referenceSkin[face.id];
      // Use the neck tint from this rig's native texture, decoded just as
      // the body is. Sampling the original face here would double its lips,
      // nose and eye shadows under the new portrait. Figura is untextured.
      const base = new THREE.Color();
      if (material.map) {
        base.setHex(rig === 'kento' ? 0xd2a29e : 0xe0a785);
        if (material.map.encoding === THREE.sRGBEncoding) base.convertSRGBToLinear();
      }
      const gain = ([r, g, b]) =>
        new THREE.Vector3((255 * base.r) / r, (255 * base.g) / g, (255 * base.b) / b);
      shader.uniforms.frontGain = { value: gain(front) };
      shader.uniforms.sideGain = { value: gain(side) };
    }
    shader.uniforms.portraitReady = ready;
    shader.vertexShader =
      (torso
        ? ''
        : 'attribute vec4 portraitUV; varying vec4 vPortrait; attribute vec3 profileUV; varying vec3 vProfile;\n') +
      'varying float vNeckline;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        ${torso ? '' : 'vPortrait=portraitUV; vProfile=profileUV;'}
        vNeckline = position.y + 3.9*position.x*position.x;
        if(position.y < 1.19 || abs(position.x)>.16) vNeckline=2.;
      `,
      );
    shader.fragmentShader =
      `
      varying float vNeckline;
      varying vec4 vPortrait;
      varying vec3 vProfile;
      uniform sampler2D profileAtlas;
      uniform float profileReady;
      uniform sampler2D studentPortrait;
      uniform float portraitReady;
      uniform vec3 frontGain, sideGain;
    ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      ${
        torso
          ? ''
          : `
        vec3 pigment = texture2D(studentPortrait,vPortrait.xy,-.42).rgb * frontGain;
        vec3 temple = texture2D(profileAtlas,vProfile.xy,-.3).rgb * sideGain;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuse*pigment, portraitReady*vPortrait.z);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuse*temple, .87*vProfile.z*profileReady);
        diffuseColor.rgb *= vPortrait.w;
      `
      }
      ${
        shirt
          ? `
        if(vNeckline < 1.462)
          diffuseColor.rgb = vec3(.79,.76,.72) * (vNeckline > 1.456 ? .82 : 1.);
      `
          : ''
      }
    `,
      );
  };
}

// The detailed rigs have separate eyeballs. Fit each iris to its own
// cornea, preserving a moving reflection and the model's real eyelids.
export function portraitEyes(THREE, mesh, face, kento, bindPosition) {
  const materials = mesh.material;
  const eye = (Array.isArray(materials) ? materials[0] : materials).clone();
  if (Array.isArray(materials)) mesh.material = [eye, ...materials.slice(1)];
  else mesh.material = eye;
  const {
    eyes: [x, y, half],
    lids,
  } = portraits[face.id];
  const { pupil, eyeY } = kento ? faceMetrics.kento : faceMetrics.mpfb;
  const radius = kento ? 12.4 : 15.4;
  const p = bindPosition;
  const coord = new THREE.BufferAttribute(new Float32Array(p.count * 2), 2);
  for (let i = 0; i < p.count; i++) {
    const side = Math.sign(p.getX(i));
    const dx = p.getX(i) * 1000 - side * pupil;
    const dy = p.getY(i) * 1000 - eyeY;
    const px = x + side * half + (dx * lids[0]) / radius;
    const py =
      y -
      ((dy + 0.13) * (dy > 0 ? lids[1] : lids[2])) / (kento ? 3.7 : 4.85) -
      (side * dx * lids[3]) / radius;
    coord.setXY(i, px / 1254, 1 - py / 1254);
  }
  mesh.geometry.setAttribute('irisUV', coord);
  eye.roughness = 0.42;
  eye.customProgramCacheKey = () => 'dojo-iris';
  eye.onBeforeCompile = (shader) => {
    shader.uniforms.studentPortrait = { value: portraitTexture(THREE) };
    shader.uniforms.portraitReady = ready;
    shader.vertexShader =
      'attribute vec2 irisUV; varying vec2 vIris;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vIris=irisUV;',
      );
    shader.fragmentShader =
      'varying vec2 vIris; uniform sampler2D studentPortrait; uniform float portraitReady;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        #include <map_fragment>
        vec3 iris = texture2D(studentPortrait,vIris,-.65).rgb;
        diffuseColor.rgb = mix(diffuseColor.rgb,iris*vec3(1.42,1.46,1.51),portraitReady);
      `,
        )
        .replace(
          '#include <tonemapping_fragment>',
          `
        gl_FragColor.rgb += vec3(.16,.18,.20)*smoothstep(.995,1.,normalize(normal+vec3(.17,-.135,0.)).z);
        #include <tonemapping_fragment>
      `,
        );
  };
  return eye;
}
