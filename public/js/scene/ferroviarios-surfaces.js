// Deterministic, metre-scaled surface wear; generated once when this hall is built.
export function createFerroviariosSurfaces({ THREE, std, ctex }) {
  function random(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  function grain(ctx, w, h, rng, strength) {
    const pixels = ctx.getImageData(0, 0, w, h);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const shift = (rng() - 0.5) * strength;
      for (let channel = 0; channel < 3; channel++) pixels.data[i + channel] += shift;
    }
    ctx.putImageData(pixels, 0, 0);
  }
  function mottling(ctx, w, h, rng, count, opacity) {
    for (let i = 0; i < count; i++) {
      const x = rng() * w,
        y = rng() * h,
        radius = 20 + rng() * 110;
      const alpha = opacity * rng();
      for (const dx of [-w, 0, w])
        for (const dy of [-h, 0, h]) {
          const px = x + dx,
            py = y + dy;
          if (px + radius < 0 || px - radius > w || py + radius < 0 || py - radius > h) continue;
          const patch = ctx.createRadialGradient(px, py, 0, px, py, radius);
          patch.addColorStop(0, `rgba(71,61,40,${alpha})`);
          patch.addColorStop(1, 'rgba(71,61,40,0)');
          ctx.fillStyle = patch;
          ctx.fillRect(px - radius, py - radius, radius * 2, radius * 2);
        }
    }
  }
  const micro = ctex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#e0e0e0';
      ctx.fillRect(0, 0, w, h);
      grain(ctx, w, h, random(731), 34);
    },
    [0.5, 0.5],
  );
  const worldMaterials = new Set();
  function paint(base, seed) {
    const map = ctex(
      512,
      512,
      (ctx, w, h) => {
        const rng = random(seed);
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, w, h);
        // Keep only small pores in the repeating map; broad wear is world-space below.
        grain(ctx, w, h, rng, 12);
        // Fine plaster pores and small old paint marks, without a repeated crack pattern.
        for (let i = 0; i < 1400; i++) {
          ctx.fillStyle = i % 3 ? 'rgba(79,70,46,.08)' : 'rgba(255,255,255,.16)';
          ctx.fillRect(rng() * w, rng() * h, 0.5 + rng(), 0.5 + rng() * 1.8);
        }
      },
      [0.5, 0.5],
    );
    const material = std({
      map,
      bumpMap: micro,
      bumpScale: 0.008,
      roughnessMap: micro,
      roughness: 1,
      side: THREE.DoubleSide,
    });
    // Broad paint variation uses world coordinates rather than a repeating stain tile.
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPlasterPosition;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vec4 plasterPosition = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            plasterPosition = instanceMatrix * plasterPosition;
          #endif
          vPlasterPosition = (modelMatrix * plasterPosition).xyz;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vPlasterPosition;
          float plasterHash(vec3 p) {
            p = fract(p * 0.1031);
            p += dot(p, p.yzx + 33.33);
            return fract((p.x + p.y) * p.z);
          }
          float plasterNoise(vec3 p) {
            vec3 cell = floor(p);
            vec3 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(mix(plasterHash(cell), plasterHash(cell + vec3(1,0,0)), f.x),
                  mix(plasterHash(cell + vec3(0,1,0)), plasterHash(cell + vec3(1,1,0)), f.x), f.y),
              mix(mix(plasterHash(cell + vec3(0,0,1)), plasterHash(cell + vec3(1,0,1)), f.x),
                  mix(plasterHash(cell + vec3(0,1,1)), plasterHash(cell + vec3(1,1,1)), f.x), f.y), f.z);
          }`,
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          float paintWear = 0.65 * plasterNoise(vPlasterPosition * 0.73 + vec3(17, 3, 41))
                          + 0.35 * plasterNoise(vPlasterPosition * 2.31 + vec3(5, 29, 11));
          diffuseColor.rgb *= 0.98 + 0.04 * paintWear;`,
        );
    };
    worldMaterials.add(material);
    return material;
  }
  function flooring(base, seed, seam) {
    const map = ctex(
      1024,
      1024,
      (ctx, w, h) => {
        const rng = random(seed);
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, w, h);
        const tile = w / 4;
        for (let row = 0; row < 4; row++)
          for (let col = 0; col < 4; col++) {
            ctx.fillStyle = `rgba(${rng() > 0.5 ? '255,255,255' : '67,56,35'},.006)`;
            for (const dx of [0, -w])
              for (const dy of [0, -h])
                ctx.fillRect((col + 0.5) * tile + dx, (row + 0.5) * tile + dy, tile, tile);
          }
        mottling(ctx, w, h, rng, 90, 0.035);
        grain(ctx, w, h, rng, 5);
        // Short rubbed marks and faint curved sole scuffs are spread across a 4 m atlas.
        for (let i = 0; i < 170; i++) {
          const x = rng() * w,
            y = rng() * h,
            length = 8 + rng() * 72;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(rng() * Math.PI * 2);
          ctx.strokeStyle = `rgba(63,56,41,${0.025 + rng() * 0.065})`;
          ctx.lineWidth = 0.5 + rng() * 1.4;
          ctx.beginPath();
          ctx.moveTo(-length / 2, 0);
          ctx.quadraticCurveTo(0, 1 + rng() * 5, length / 2, 0);
          ctx.stroke();
          ctx.restore();
        }
        ctx.strokeStyle = seam;
        ctx.lineWidth = 1.15;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        // One-metre interlocking joints; the blue and yellow fields share their origin.
        for (const vertical of [false, true])
          for (let line = 0; line < 4; line++) {
            const centre = line * tile + tile / 2;
            const point = (along, across) => (vertical ? [across, along] : [along, across]);
            ctx.moveTo(...point(0, centre));
            for (let tooth = 0; tooth < 64; tooth++) {
              const start = (tooth * w) / 64,
                pitch = w / 64;
              const offset = (tooth % 2 ? -1 : 1) * 3;
              ctx.lineTo(...point(start + pitch * 0.2, centre));
              ctx.lineTo(...point(start + pitch * 0.35, centre + offset));
              ctx.lineTo(...point(start + pitch * 0.65, centre + offset));
              ctx.lineTo(...point(start + pitch * 0.8, centre));
              ctx.lineTo(...point(start + pitch, centre));
            }
          }
        ctx.stroke();
      },
      [0.25, 0.25],
    );
    const material = std({
      map,
      bumpMap: micro,
      bumpScale: 0.0006,
      roughnessMap: micro,
      roughness: 0.98,
    });
    worldMaterials.add(material);
    return material;
  }
  const ceilingMap = ctex(
    512,
    512,
    (ctx, w, h) => {
      const rng = random(991);
      ctx.fillStyle = '#d6d5ca';
      ctx.fillRect(0, 0, w, h);
      mottling(ctx, w, h, rng, 32, 0.025);
      grain(ctx, w, h, rng, 7);
      // Panel joints collect a little dust; the pale roof stays recognisable.
      for (const x of [0, w / 2]) {
        const dirt = ctx.createLinearGradient(x, 0, x + 12, 0);
        dirt.addColorStop(0, 'rgba(81,75,57,.15)');
        dirt.addColorStop(1, 'rgba(81,75,57,0)');
        ctx.fillStyle = dirt;
        ctx.fillRect(x, 0, 12, h);
      }
      ctx.strokeStyle = 'rgba(80,76,62,.2)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(0, 0, w, h);
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.stroke();
    },
    [0.5, 0.5],
  );
  const roofing = std({
    map: ceilingMap,
    bumpMap: micro,
    bumpScale: 0.003,
    roughness: 0.95,
    side: THREE.DoubleSide,
  });
  worldMaterials.add(roofing);
  const weave = ctex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#eeeeea';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(60,57,48,.09)';
      for (let i = 0; i < w; i += 3) {
        ctx.fillRect(i, 0, 1, h);
        ctx.fillRect(0, i, w, 1);
      }
      grain(ctx, w, h, random(187), 5);
    },
    [8, 4],
  );
  function cloth(color) {
    return std({
      color,
      map: weave,
      bumpMap: weave,
      bumpScale: 0.004,
      roughness: 1,
      side: THREE.DoubleSide,
    });
  }
  const panelling = std({
    map: ctex(
      512,
      512,
      (c, w, h) => {
        c.fillStyle = '#ddded6';
        c.fillRect(0, 0, w, h);
        for (let x = 0; x < w; x += 32) {
          c.fillStyle = 'rgba(64,68,61,.19)';
          c.fillRect(x, 0, 1.3, h);
          c.fillStyle = 'rgba(255,255,255,.3)';
          c.fillRect(x + 2, 0, 1, h);
        }
        grain(c, w, h, random(217), 4);
      },
      [0.5, 0.5],
    ),
    roughness: 0.85,
    bumpMap: micro,
    bumpScale: 0.001,
  });
  worldMaterials.add(panelling);
  return {
    plaster: paint('#dedbd0', 37),
    lowerWall: paint('#bead89', 51),
    floor: flooring('#b5a080', 72, 'rgba(102,91,64,.35)'),
    blueFloor: flooring('#2b62a3', 83, 'rgba(22,51,83,.22)'),
    roofing,
    panelling,
    cloth,
    applyScale(group) {
      group.updateMatrixWorld(true);
      const position = new THREE.Vector3(),
        normal = new THREE.Vector3();
      group.traverse((object) => {
        if (!object.isMesh || object.isInstancedMesh || !worldMaterials.has(object.material))
          return;
        // BoxGeometry is shared with props; clone before changing its UVs.
        object.geometry = object.geometry.clone();
        const geometry = object.geometry,
          positions = geometry.attributes.position;
        const uv = new THREE.Float32BufferAttribute(new Float32Array(positions.count * 2), 2);
        const normals = new THREE.Matrix3().getNormalMatrix(object.matrixWorld);
        for (let i = 0; i < positions.count; i++) {
          position.fromBufferAttribute(positions, i).applyMatrix4(object.matrixWorld);
          normal
            .fromBufferAttribute(geometry.attributes.normal, i)
            .applyMatrix3(normals)
            .normalize();
          const ax = Math.abs(normal.x),
            ay = Math.abs(normal.y),
            az = Math.abs(normal.z);
          if (ay >= ax && ay >= az) uv.setXY(i, position.x, position.z);
          else if (ax >= az) uv.setXY(i, position.z, position.y);
          else uv.setXY(i, position.x, position.y);
        }
        geometry.setAttribute('uv', uv);
      });
    },
  };
}
