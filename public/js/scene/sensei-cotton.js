// One seamless tile shared by the jacket and trousers. RGB holds tangent
// normals, alpha carries small changes in yarn reflectance. Building the
// yarns together keeps the highlights and thread crossings registered.
// The exported UVs repeat 23 times per metre. Each new tile covers 128 mm.
const uvRepeats = 23;
const tileMillimetres = 128;
let twill;
function cottonTile(THREE) {
  const size = 512;
  const data = new Uint8Array(4 * size * size);
  let seed = 163;
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296 - 0.5;
  };
  // Periodic value noise. Long thin variations are thicker and thinner
  // sections of spun cotton, superimposed on a two-over-two twill.
  function variation(w, h) {
    const grid = Float32Array.from({ length: w * h }, noise);
    return (u, v) => {
      const x = u * w,
        y = v * h,
        i = Math.floor(x),
        j = Math.floor(y);
      const a = i % w,
        b = (i + 1) % w,
        c = (j % h) * w,
        d = ((j + 1) % h) * w;
      const tx = x - i,
        ty = y - j;
      return (
        (grid[c + a] * (1 - tx) + grid[c + b] * tx) * (1 - ty) +
        (grid[d + a] * (1 - tx) + grid[d + b] * tx) * ty
      );
    };
  }
  const warp = variation(128, 27),
    weft = variation(25, 128),
    ripple = variation(34, 22),
    lint = variation(144, 144),
    broad = variation(9, 8);
  const height = new Float32Array(size * size);
  const tau = Math.PI * 2;
  for (let i = 0; i < height.length; i++) {
    const u = (i % size) / size,
      v = Math.floor(i / size) / size;
    const a = warp(u, v),
      b = weft(u, v),
      c = ripple(u, v),
      d = lint(u, v),
      e = broad(u, v);
    const x = tau * (128 * u + 0.24 * b + 0.36 * e),
      y = tau * (128 * v + 0.27 * a + 0.32 * c);
    const over = 0.5 + 0.5 * Math.sin((x + y) * 0.25);
    const yarn = over * Math.cos(x) + (1 - over) * Math.cos(y);
    const fluff = noise();
    const grain = (a + b) * 0.049 + c * 0.012 + d * 0.12 + e * 0.009 + fluff * 0.18 + 0.09 * yarn;
    height[i] = 0.17 * yarn + 0.1 * (a + b) + 0.14 * d + 0.175 * c + 0.1 * fluff;
    data[4 * i + 3] = Math.round(128 + 235 * grain);
  }
  for (let i = 0; i < height.length; i++) {
    const dx =
      height[i % size ? i - 1 : i + size - 1] - height[(i + 1) % size ? i + 1 : i - size + 1];
    const dy =
      height[(i + height.length - size) % height.length] - height[(i + size) % height.length];
    const s = 127 / Math.sqrt(1 + dx * dx + dy * dy);
    data[4 * i] = Math.round(128 + s * dx);
    data[4 * i + 1] = Math.round(128 + s * dy);
    data[4 * i + 2] = Math.round(128 + s);
  }
  const tile = new THREE.DataTexture(data, size, size);
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  tile.generateMipmaps = true;
  tile.minFilter = THREE.LinearMipmapLinearFilter;
  tile.magFilter = THREE.LinearFilter;
  tile.repeat.setScalar(1000 / (tileMillimetres * uvRepeats));
  tile.anisotropy = 4;
  tile.needsUpdate = true;
  return tile;
}

// In the bind pose, both the baked occlusion and underarm tint darken
// the same fold. Restore some white there before the sleeves cache their
// colours, leaving room for the shadow to move with the arm.
function easeUnderarms(THREE, mesh) {
  const { color, position, _cut: cut } = mesh.geometry.attributes;
  const { smoothstep } = THREE.MathUtils;
  const scale = color.normalized ? 2 ** (8 * color.array.BYTES_PER_ELEMENT) - 1 : 1;
  for (let i = 0; i < position.count; i++) {
    const row = Math.abs(cut.getX(i));
    const side = smoothstep(Math.abs(position.getX(i)), 0.138, 0.19);
    const y = position.getY(i);
    const area = row
      ? 1 - smoothstep(row, 4, 14)
      : side *
        smoothstep(y, 1.15, 1.265) *
        (1 - smoothstep(y, 1.315, 1.428)) *
        (1 - smoothstep(Math.abs(position.getZ(i)), 0.055, 0.128));
    if (!area) continue;
    const r = color.getX(i);
    if (!r) continue;
    const gain = 1 + 0.49 * area * Math.max(0, (0.84 * scale) / r - 1);
    color.setXYZ(i, r * gain, color.getY(i) * gain, color.getZ(i) * gain);
  }
  color.needsUpdate = true;
}

// Read across each row of the folded facing in its original flat pattern.
// Its first eight columns span 40 mm from the edge. Stitches remain attached
// when the shoulder or chest turns and stretches the lapel.
function quiltLapel(THREE, mesh) {
  const { uv, _cut: cut } = mesh.geometry.attributes;
  const rows = new Map();
  for (let i = 0; i < uv.count; i++) {
    const v = uv.getY(i);
    if (cut.getX(i) || v > 1 - uvRepeats * 1.04) continue;
    if (!rows.has(v)) rows.set(v, new Set());
    rows.get(v).add(uv.getX(i));
  }
  for (const [v, columns] of rows) {
    if (columns.size < 12) {
      rows.delete(v);
      continue;
    }
    const u = [...columns].sort((a, b) => a - b);
    rows.set(v, { u: u[0], scale: 40 / (u[7] - u[0]) });
  }
  const lapel = new Float32Array(uv.count);
  for (let i = 0; i < uv.count; i++) {
    const row = rows.get(uv.getY(i));
    lapel[i] = row ? Math.min(68, (uv.getX(i) - row.u) * row.scale) : 68;
  }
  mesh.geometry.setAttribute('lapel', new THREE.BufferAttribute(lapel, 1));
}

export function finishCotton(THREE, mesh) {
  const jacket = !!mesh.userData.hemAnchor;
  if (jacket) {
    easeUnderarms(THREE, mesh);
    quiltLapel(THREE, mesh);
  }
  const cloth = (mesh.material = mesh.material.clone());
  cloth.roughness = 0.97;
  twill ??= cottonTile(THREE);
  cloth.normalMap = twill;
  cloth.normalScale.set(0.65, -0.65);
  cloth.customProgramCacheKey = () => (jacket ? 'sensei-cotton-top' : 'sensei-cotton-trousers');
  cloth.onBeforeCompile = (shader) => {
    shader.vertexShader =
      (jacket ? 'attribute vec3 _cut; attribute float lapel;' : '') +
      'varying vec4 panel;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec2 mm = vec2(uv.x,1.-uv.y) * ${1000 / uvRepeats};
        panel = vec4(${jacket ? 'abs(_cut.x),_cut.y,lapel' : '0.,0.,mm.x'},mm.y);`,
      );
    shader.fragmentShader =
      `
      varying vec4 panel;
      // Fade individual needle holes when they get smaller than a pixel.
      float stitch(float distanceFromLine, float along) {
        float pixel=max(.01,fwidth(distanceFromLine));
        float width=.38+pixel*.6;
        float coverage=(1.-smoothstep(.0,width,abs(distanceFromLine)))*.38/width;
        float tooth=cos(6.28318*along)*(1.-smoothstep(.25,.55,fwidth(along)));
        return coverage*(.25+.10*tooth);
      }
    ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      // The vertices of the armhole seam are shared with the torso.
      // Use the sleeve pattern inside that seam so the weave does not
      // interpolate between the two panels and smear across the cap.
      vec2 cottonUV=vUv;
      ${
        jacket
          ? `
      float row=panel.x;
      float lengthMM = min(row,41.)*10. + max(0.,row-41.)*2.6;
      if(row>1.) cottonUV = vec2(panel.y/16.,-lengthMM/${tileMillimetres}.);
      `
          : ''
      }
      float grain=texture2D(normalMap,cottonUV).a-.5;
      diffuseColor.rgb *= 1.+grain;
      ${
        jacket
          ? `
      float seam=stitch((row-2.)*5.,panel.y*3.);
      seam+=stitch((row-44.)*1.6,panel.y*2.);
      seam+=stitch((row-47.)*1.4,panel.y*2.);
      float level=panel.w;
      // Six rows quilt the facing. Each recess has a slightly raised rim.
      float quilt=(clamp(floor((panel.z-1.)/7.),0.,5.)*7.+5.);
      float stripe=stitch(panel.z-quilt,level*.31);
      float rim=stitch(panel.z-quilt-1.,level*.31);
      seam+=(stripe-.4*rim)*smoothstep(1055.,1095.,level)*(1.-smoothstep(1475.,1510.,level));
      seam+=(stitch(level-788.,vUv.x*51.)+stitch(level-796.,vUv.x*51.))*(1.-smoothstep(.0,1.,row));
      diffuseColor.rgb *= 1.-seam;
      float turn=smoothstep(48.,52.,row);
      diffuseColor.rgb *= 1.-.36*turn;
      `
          : `
      float seam=stitch(panel.z-2.,panel.w*.30)+stitch(panel.z+2.,panel.w*.30);
      seam+=stitch(panel.w-127.,panel.z*.30)+stitch(panel.w-144.,panel.z*.30);
      diffuseColor.rgb*=1.-seam;
      `
      }
      if(!gl_FrontFacing) diffuseColor.rgb *= .64;
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          THREE.ShaderChunk.normal_fragment_maps.replaceAll('vUv', 'cottonUV'),
        )
        .replace(
          '#include <aomap_fragment>',
          `
      #include <aomap_fragment>
      // Matte cotton fibres scatter light at oblique viewing angles.
      float edge = 1.-abs(dot(normal,normalize(vViewPosition)));
      reflectedLight.indirectDiffuse *= 1.028 + .10 * edge * edge;
      reflectedLight.directSpecular *= .34;
      reflectedLight.indirectSpecular *= .34;
    `,
        )
        .replace(
          '#include <tonemapping_fragment>',
          `
      // Roll off sunlit whites before clipping erases the weave.
      vec3 excess=max(vec3(0.),gl_FragColor.rgb-.83);
      gl_FragColor.rgb+=excess/(1.+excess/.17)-excess;
      #include <tonemapping_fragment>
    `,
        );
  };
}
