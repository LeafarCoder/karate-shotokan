import { createOutdoorDetails } from './outdoor-details.js';
import { createBeachLandscape } from './beach-landscape.js';
import { createDojoGarden } from './dojo-garden.js';
import { createVolcanicSummit } from './volcanic-summit.js';
import { createWinterSanctuary } from './winter-sanctuary.js';
import {
  createNatureStream,
  createCoastalPines,
  waterRibbon,
  waterTexture,
} from './outdoor-water.js';

export function createEnvironments({ THREE, scene, renderer, hemi, sun, rim, floor, state }) {
  /* ================= environments ================= */
  const envGroup = new THREE.Group();
  scene.add(envGroup);
  const envLight = { sx: 2.2, sy: 5.2, sz: 3.2 };
  function rng(seed) {
    return () => {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function ctex(w, h, draw, rep) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    if (rep) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rep[0], rep[1]);
    }
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  function gradTex(stops) {
    return ctex(4, 256, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h);
      stops.forEach(([p, c]) => g.addColorStop(p, c));
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
    });
  }
  function noiseTex(base, cols, n, size, rep, seed) {
    const r = rng(seed);
    return ctex(
      256,
      256,
      (x, w, h) => {
        x.fillStyle = base;
        x.fillRect(0, 0, w, h);
        for (let i = 0; i < n; i++) {
          x.fillStyle = cols[Math.floor(r() * cols.length)];
          const a = r() * w,
            b = r() * h,
            s = size * (0.4 + r());
          x.fillRect(a, b, s, s * (0.6 + r() * 1.6));
        }
      },
      rep,
    );
  }
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
  function addM(geo, mat, x, y, z, o = {}) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (o.ry) m.rotation.y = o.ry;
    if (o.rx) m.rotation.x = o.rx;
    if (o.rz) m.rotation.z = o.rz;
    if (o.s) m.scale.set(...o.s);
    m.castShadow = o.cast !== false;
    m.receiveShadow = !!o.recv;
    envGroup.add(m);
    return m;
  }
  let animateEnvironment = () => {};
  let dojoCeiling = null;
  let beachSun = null;
  const sunDirection = new THREE.Vector3(-30, 2.4, -125);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function clearEnv() {
    animateEnvironment = () => {};
    dojoCeiling = null;
    beachSun = null;
    sun.castShadow = true;
    sun.shadow.radius = 1;
    rim.intensity = 0.28;
    rim.color.set(0xffffff);
    envGroup.children.slice().forEach((o) => {
      envGroup.remove(o);
      o.traverse((n) => {
        if (n.geometry) n.geometry.dispose();
        if (n.material)
          [].concat(n.material).forEach((m) => {
            ['map', 'alphaMap'].forEach((k) => m[k] && m[k].dispose());
            m.dispose();
          });
      });
    });
    if (scene.background && scene.background.dispose) scene.background.dispose();
    scene.background = null;
    scene.fog = null;
  }
  function ground(r, mat, y = 0) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 96), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    m.receiveShadow = true;
    envGroup.add(m);
    return m;
  }
  function scrollTex(text, red) {
    return ctex(256, 512, (x, w, h) => {
      x.fillStyle = '#efe4c8';
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#7a5a3a';
      x.fillRect(0, 0, w, 18);
      x.fillRect(0, h - 18, w, 18);
      x.fillStyle = '#1b1712';
      x.font = '800 92px "Shippori Mincho B1","Yu Mincho","Hiragino Mincho ProN",serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      [...text].forEach((ch, i) => x.fillText(ch, w / 2, 90 + i * 112));
      if (red) {
        x.fillStyle = '#b8253f';
        x.fillRect(w / 2 + 46, h - 110, 34, 34);
      }
    });
  }

  const ENVS = {
    vazio() {
      hemi.color.set(0xffffff);
      hemi.groundColor.set(0x8a90a2);
      hemi.intensity = 0.75;
      sun.color.set(0xffffff);
      sun.intensity = 0.5;
      Object.assign(envLight, { sx: 2.2, sy: 5.2, sz: 3.2 });
    },
    dojo() {
      // Diffuse ceiling bounce and a restrained overhead key, rather than outdoor sun.
      hemi.color.set(0xfff5e8);
      hemi.groundColor.set(0xa39482);
      hemi.intensity = 0.78;
      sun.color.set(0xfff1de);
      sun.intensity = 0.32;
      sun.shadow.radius = 4;
      rim.intensity = 0.08;
      Object.assign(envLight, { sx: 0, sy: 4.1, sz: 0.8 });
      scene.background = new THREE.Color(0x2a1e15);
      const planks = ctex(
        512,
        512,
        (x, w, h) => {
          const r = rng(7);
          const rows = 8,
            rh = h / rows;
          for (let i = 0; i < rows; i++) {
            let px = -r() * 200;
            while (px < w) {
              const L = 160 + r() * 220,
                c = 128 + r() * 30;
              x.fillStyle = `rgb(${c | 0},${(c * 0.8) | 0},${(c * 0.6) | 0})`;
              x.fillRect(px, i * rh, L, rh);
              x.strokeStyle = 'rgba(60,35,15,.35)';
              x.lineWidth = 1;
              for (let g = 0; g < 5; g++) {
                x.beginPath();
                const yy = i * rh + 4 + r() * (rh - 8);
                x.moveTo(px, yy);
                x.bezierCurveTo(
                  px + L * 0.3,
                  yy + r() * 6 - 3,
                  px + L * 0.6,
                  yy + r() * 6 - 3,
                  px + L,
                  yy,
                );
                x.stroke();
              }
              x.fillStyle = 'rgba(40,22,10,.55)';
              x.fillRect(px, i * rh, 2, rh);
              px += L;
            }
            x.fillStyle = 'rgba(40,22,10,.5)';
            x.fillRect(0, i * rh, w, 2);
          }
        },
        [9, 9],
      );
      const fl = new THREE.Mesh(
        new THREE.PlaneGeometry(18, 18),
        std({ map: planks, roughness: 0.96, metalness: 0 }),
      );
      fl.rotation.x = -Math.PI / 2;
      fl.receiveShadow = true;
      envGroup.add(fl);
      const shoji = ctex(
        512,
        512,
        (x, w, h) => {
          x.fillStyle = '#efe6d2';
          x.fillRect(0, 0, w, h);
          x.fillStyle = '#4a3020';
          const wh = h * 0.72;
          x.fillRect(0, wh, w, h - wh);
          x.fillStyle = '#3a2416';
          x.fillRect(0, wh, w, 8);
          for (let i = 0; i <= 4; i++) x.fillRect((i * w) / 4 - 3, 0, 6, wh);
          for (let j = 0; j <= 6; j++) x.fillRect(0, (j * wh) / 6 - 2, w, 4);
          x.fillRect(0, 0, w, 10);
        },
        [6, 1],
      );
      const wallMat = std({ map: shoji, roughness: 0.9 });
      [
        [0, 9, Math.PI],
        [-9, 0, Math.PI / 2],
        [9, 0, -Math.PI / 2],
      ].forEach(([x, z, ry]) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(18, 4.4), wallMat);
        m.position.set(x, 2.2, z);
        m.rotation.y = ry;
        m.receiveShadow = true;
        envGroup.add(m);
      });
      // A real opening in the rear wall, with a continuous lintel above it.
      const rearWall = (width, height, x, y) => {
        const material = wallMat.clone();
        material.map = shoji.clone();
        material.map.repeat.set(width / 3, height / 4.4);
        material.map.needsUpdate = true;
        addM(new THREE.PlaneGeometry(width, height), material, x, y, -9, {
          cast: false,
          recv: true,
        });
      };
      rearWall(0.9, 4.4, -8.55, 2.2);
      rearWall(12.3, 4.4, 2.85, 2.2);
      rearWall(4.8, 1.1, -5.7, 3.85);
      const beam = std({ color: 0x3a2416, roughness: 0.7 });
      for (let i = -3; i <= 3; i++) {
        // Leave the doorway and the kamiza clear of structural posts.
        (i === -2 || i === 0 ? [8.9] : [-8.9, 8.9]).forEach((z) =>
          addM(new THREE.BoxGeometry(0.22, 4.4, 0.22), beam, i * 3, 2.2, z, { cast: false }),
        );
        [-8.9, 8.9].forEach((x) =>
          addM(new THREE.BoxGeometry(0.22, 4.4, 0.22), beam, x, 2.2, i * 3, { cast: false }),
        );
      }
      [-8.1, -3.3].forEach((x) =>
        addM(new THREE.BoxGeometry(0.18, 3.3, 0.24), beam, x, 1.65, -8.86),
      );
      addM(new THREE.BoxGeometry(4.98, 0.18, 0.28), beam, -5.7, 3.3, -8.86);
      addM(new THREE.BoxGeometry(4.8, 0.08, 0.5), beam, -5.7, 0.04, -8.94);
      dojoCeiling = new THREE.Group();
      envGroup.add(dojoCeiling);
      dojoCeiling.add(
        addM(new THREE.PlaneGeometry(18, 18), std({ color: 0x71614f }), 0, 4.4, 0, {
          rx: Math.PI / 2,
          cast: false,
          recv: true,
        }),
      );
      [-6, 0, 6].forEach((x) =>
        dojoCeiling.add(
          addM(new THREE.BoxGeometry(0.18, 0.22, 18), beam, x, 4.28, 0, { cast: false }),
        ),
      );
      createDojoGarden({ THREE, envGroup, std, addM, ctex, ceilingGroup: dojoCeiling });
      // kamiza: shelf, scroll and a small rack
      addM(new THREE.BoxGeometry(3.2, 0.12, 0.5), beam, 0, 1.0, -8.72, { cast: false });
      addM(new THREE.BoxGeometry(3.2, 0.9, 0.06), std({ color: 0x5a3a24 }), 0, 0.55, -8.92, {
        cast: false,
      });
      addM(
        new THREE.PlaneGeometry(0.95, 1.9),
        std({ map: scrollTex('空手道', 1), roughness: 0.95 }),
        1.15,
        2.1,
        -8.68,
        { cast: false },
      );
      addM(
        new THREE.PlaneGeometry(0.6, 1.2),
        std({ map: scrollTex('忍', 0), roughness: 0.95 }),
        -2.35,
        2.15,
        -8.68,
        { cast: false },
      );
      addM(
        new THREE.PlaneGeometry(0.6, 1.2),
        std({ map: scrollTex('礼', 0), roughness: 0.95 }),
        2.35,
        2.15,
        -8.68,
        { cast: false },
      );
      // The supplied photograph keeps its original aspect ratio inside a wooden frame.
      const portrait = new THREE.TextureLoader().load(
        new URL('../../images/dojo/founder.png', import.meta.url).href,
      );
      portrait.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      addM(new THREE.BoxGeometry(1.12, 1.64, 0.1), beam, -0.5, 1.9, -8.7, { cast: false });
      addM(new THREE.PlaneGeometry(1.02, 1.54), std({ color: 0xe9dfcc }), -0.5, 1.9, -8.64, {
        cast: false,
      });
      addM(
        new THREE.PlaneGeometry(0.9, (0.9 * 356) / 247),
        std({ map: portrait, roughness: 1 }),
        -0.5,
        1.93,
        -8.62,
        { cast: false },
      );
      // Caption sits in the lower mount, beneath the unaltered photograph.
      const founderName = ctex(1024, 128, (context, width, height) => {
        context.fillStyle = '#e9dfcc';
        context.fillRect(0, 0, width, height);
        context.fillStyle = '#241c17';
        context.font = '600 88px Georgia, serif';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText('Gichin Funakoshi', width / 2, height / 2, width - 64);
      });
      const caption = addM(
        new THREE.PlaneGeometry(0.94, 0.1175),
        std({ map: founderName, roughness: 1 }),
        -0.5,
        1.2,
        -8.615,
        { cast: false },
      );
      caption.name = 'dojo-founder-name';
      caption.userData.label = 'Gichin Funakoshi';
      const pot = std({ color: 0x2d4a3a, roughness: 0.6 });
      addM(new THREE.CylinderGeometry(0.12, 0.1, 0.22, 16), pot, -1.1, 1.17, -8.7, { cast: false });
      addM(new THREE.SphereGeometry(0.18, 10, 8), std({ color: 0x5f7d3a }), -1.1, 1.38, -8.7, {
        cast: false,
        s: [1, 0.8, 1],
      });
      const mk = std({ color: 0x8a6236, roughness: 0.6 });
      [6.5, 7.2].forEach((x) => {
        addM(new THREE.BoxGeometry(0.12, 1.6, 0.12), mk, x, 0.8, -8.7);
      });
      addM(new THREE.BoxGeometry(0.25, 0.25, 0.25), std({ color: 0x3c2a1c }), 6.85, 1.45, -8.7);
      // makiwara
      addM(new THREE.BoxGeometry(0.12, 1.35, 0.08), mk, 7.6, 0.68, -5, {});
      addM(new THREE.BoxGeometry(0.16, 0.3, 0.12), std({ color: 0xc9b48a }), 7.6, 1.15, -4.95);
    },
    natureza() {
      hemi.color.set(0xd8ecff);
      hemi.groundColor.set(0x6b7853);
      hemi.intensity = 0.72;
      sun.color.set(0xfff6e2);
      sun.intensity = 0.65;
      Object.assign(envLight, { sx: 3, sy: 7, sz: 2 });
      scene.background = gradTex([
        [0, '#6fa9de'],
        [0.55, '#bcdcef'],
        [1, '#e9f2ee'],
      ]);
      scene.fog = new THREE.Fog(0xdbe9ea, 16, 70);
      ground(
        80,
        std({
          map: noiseTex(
            '#5e724b',
            ['#5c7048', '#62764e', '#687b53', '#596d45', '#657950'],
            2600,
            3,
            [28, 28],
            3,
          ),
          roughness: 1,
        }),
      );
      ground(
        4.6,
        std({
          map: noiseTex(
            '#a6987c',
            ['#a29378', '#ab9d81', '#a09277', '#b0a286'],
            1600,
            3,
            [3, 3],
            5,
          ),
          roughness: 1,
          transparent: false,
        }),
        0.003,
      ).position.z = 1.6;
      animateEnvironment = createNatureStream({ THREE, envGroup, std, addM, ctex, rng });
      const r = rng(11),
        trunk = std({ color: 0x5b3f2a }),
        pine = [std({ color: 0x2f5a34 }), std({ color: 0x3a6b3c }), std({ color: 0x274d2e })],
        leaf = [std({ color: 0x4f8a3f }), std({ color: 0x5d9644 }), std({ color: 0x3f7a3a })],
        sak = std({ color: 0xf1b6c8, roughness: 0.8 });
      for (let i = 0; i < 60; i++) {
        const a = r() * Math.PI * 2,
          d = 9 + r() * 30,
          x = Math.cos(a) * d,
          z = Math.sin(a) * d + 1.6,
          s = 0.8 + r() * 0.9;
        if (r() < 0.55) {
          addM(new THREE.CylinderGeometry(0.08 * s, 0.12 * s, 1 * s, 8), trunk, x, 0.5 * s, z);
          for (let k = 0; k < 3; k++)
            addM(
              new THREE.ConeGeometry((1.1 - k * 0.28) * s, 1.3 * s, 9),
              pine[(i + k) % 3],
              x,
              (1.2 + k * 0.7) * s,
              z,
            );
        } else {
          addM(new THREE.CylinderGeometry(0.1 * s, 0.15 * s, 1.6 * s, 8), trunk, x, 0.8 * s, z);
          addM(new THREE.IcosahedronGeometry(1.0 * s, 1), leaf[i % 3], x, 2.1 * s, z);
          addM(
            new THREE.IcosahedronGeometry(0.7 * s, 1),
            leaf[(i + 1) % 3],
            x + 0.5 * s,
            1.8 * s,
            z + 0.2 * s,
          );
        }
      }
      [
        [-9, -6],
        [10, -8],
        [-10, 7],
        [9.5, 9],
      ].forEach(([x, z], i) => {
        addM(new THREE.CylinderGeometry(0.11, 0.16, 1.8, 8), trunk, x, 0.9, z, { rz: 0.08 });
        [
          [0, 2.3, 0, 1],
          [0.6, 2.0, 0.3, 0.75],
          [-0.5, 2.1, -0.2, 0.8],
          [0.1, 2.7, 0.4, 0.6],
        ].forEach(([dx, y, dz, s]) =>
          addM(new THREE.IcosahedronGeometry(s, 1), sak, x + dx, y, z + dz),
        );
        for (let p = 0; p < 14; p++) {
          const pa = r() * 6.28,
            pd = r() * 1.6;
          addM(
            new THREE.CircleGeometry(0.05, 5),
            std({ color: 0xf4c3d1 }),
            x + Math.cos(pa) * pd,
            0.01,
            z + Math.sin(pa) * pd,
            { rx: -Math.PI / 2, cast: false, recv: true },
          );
        }
      });
      const rock = std({ color: 0x8d8f8a, roughness: 0.95, flatShading: true });
      for (let i = 0; i < 14; i++) {
        const a = r() * 6.28,
          d = 5.5 + r() * 6;
        addM(
          new THREE.DodecahedronGeometry(0.2 + r() * 0.45, 0),
          rock,
          Math.cos(a) * d,
          0.1,
          Math.sin(a) * d + 1.6,
          { s: [1, 0.6, 1], ry: r() * 3 },
        );
      }
      const hill = std({ color: 0x7f9e86, roughness: 1 });
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * 6.28 + r() * 0.3,
          d = 55 + r() * 8;
        addM(
          new THREE.SphereGeometry(14 + r() * 10, 20, 12),
          hill,
          Math.cos(a) * d,
          -4,
          Math.sin(a) * d,
          { s: [1.4, 0.45, 1], cast: false },
        );
      }
    },
    vulcao() {
      hemi.color.set(0xa6afd5);
      hemi.groundColor.set(0x45323b);
      hemi.intensity = 0.7;
      sun.color.set(0xc0c9ed);
      sun.intensity = 0.65;
      rim.color.set(0xff7844);
      rim.intensity = 0.45;
      Object.assign(envLight, { sx: -6, sy: 9, sz: 5 });
      scene.background = gradTex([
        [0, '#080d20'],
        [0.55, '#25263b'],
        [1, '#79505a'],
      ]);
      scene.fog = new THREE.FogExp2(0x36303f, 0.012);
      animateEnvironment = createVolcanicSummit({ THREE, envGroup, std, addM, rng, noiseTex });
    },
    neve() {
      hemi.color.set(0xdceafb);
      hemi.groundColor.set(0x97adbc);
      hemi.intensity = 0.65;
      sun.color.set(0xffe6c6);
      sun.intensity = 0.38;
      rim.color.set(0xc1dbff);
      rim.intensity = 0.35;
      Object.assign(envLight, { sx: -8, sy: 12, sz: 5 });
      scene.background = gradTex([
        [0, '#6d8da9'],
        [0.6, '#bacbd9'],
        [1, '#f2d5c5'],
      ]);
      scene.fog = new THREE.FogExp2(0xb9c9d5, 0.01);
      animateEnvironment = createWinterSanctuary({ THREE, envGroup, std, addM, rng, noiseTex });
      addM(
        new THREE.SphereGeometry(2.4, 24, 16),
        new THREE.MeshBasicMaterial({ color: 0xffe3ba }),
        -45,
        17,
        -90,
        { cast: false },
      );
    },
    praia() {
      hemi.color.set(0xffe2c6);
      hemi.groundColor.set(0x8a6a50);
      hemi.intensity = 0.62;
      sun.color.set(0xffc996);
      sun.intensity = 0.62;
      Object.assign(envLight, { sx: -5, sy: 4, sz: -6 });
      scene.background = gradTex([
        [0, '#34477a'],
        [0.45, '#c98ea0'],
        [0.72, '#f5b07a'],
        [1, '#ffe0a8'],
      ]);
      scene.fog = new THREE.Fog(0xf2c49b, 25, 110);
      const seaTexture = waterTexture(ctex, true);
      const sea = new THREE.Mesh(
        new THREE.PlaneGeometry(400, 200),
        std({ map: seaTexture, color: 0x97b1b8, roughness: 0.68, metalness: 0 }),
      );
      sea.rotation.x = -Math.PI / 2;
      sea.position.set(0, -0.04, -109);
      sea.name = 'beach-sea';
      envGroup.add(sea);
      const heightAt = createBeachLandscape({
        THREE,
        envGroup,
        std,
        addM,
        rng,
        sandMaterial: std({
          map: noiseTex(
            '#d8c098',
            ['#ccb287', '#e0cba5', '#c6aa7e', '#e6d4b2'],
            2400,
            2,
            [35, 25],
            9,
          ),
          roughness: 1,
        }),
      });
      const wet = new THREE.Mesh(
        new THREE.PlaneGeometry(400, 2.2),
        std({ color: 0xb8a079, roughness: 0.35 }),
      );
      wet.rotation.x = -Math.PI / 2;
      wet.position.set(0, 0.002, -8.4);
      wet.receiveShadow = true;
      envGroup.add(wet);
      const shore = (x) => -9.05 + Math.sin(x * 0.22) * 0.14;
      const foam = waterRibbon(
        THREE,
        shore,
        0.1,
        0.009,
        new THREE.MeshBasicMaterial({ color: 0xf1eee2, transparent: true, opacity: 0.48 }),
        100,
      );
      envGroup.add(foam);
      const breakers = Array.from({ length: 3 }, (_, i) => {
        const wave = waterRibbon(
          THREE,
          (x) => shore(x) - 1.5 - i * 1.7 + Math.sin(x * 0.12 + i) * 0.17,
          0.04 + i * 0.025,
          -0.023,
          new THREE.MeshBasicMaterial({ color: 0xeee7d7, transparent: true, opacity: 0.18 }),
          120,
        );
        envGroup.add(wave);
        return wave;
      });
      // Place the whole solar disc above the horizon, at sky distance rather than in the bay.
      const sunD = new THREE.Mesh(
        new THREE.CircleGeometry(1.6, 64),
        new THREE.MeshBasicMaterial({ color: 0xffe6b0, fog: false, depthWrite: false }),
      );
      sunD.name = 'beach-sun';
      sunD.position.copy(sunDirection);
      beachSun = sunD;
      envGroup.add(sunD);
      let tide = 0;
      animateEnvironment = (dt) => {
        tide += dt;
        seaTexture.offset.x = (seaTexture.offset.x + dt * 0.008) % 1;
        seaTexture.offset.y = (seaTexture.offset.y + dt * 0.012) % 1;
        foam.position.z = Math.sin(tide * 0.55) * 0.16;
        foam.material.opacity = 0.35 + Math.sin(tide * 0.55) * 0.12;
        breakers.forEach((wave, i) => {
          const phase = tide * 0.45 - i * 1.2;
          wave.position.z = Math.sin(phase) * 0.4;
          wave.material.opacity = 0.12 + (Math.sin(phase) + 1) * 0.07;
        });
      };
      // torii in the water
      const red = std({ color: 0xc8322b, roughness: 0.6 }),
        blk = std({ color: 0x1c1a18 });
      const tx = -5,
        tz = -17.5;
      [-0.85, 0.85].forEach((dx) =>
        addM(new THREE.CylinderGeometry(0.11, 0.13, 3, 14), red, tx + dx, 1.5, tz, { cast: false }),
      );
      addM(new THREE.BoxGeometry(2.7, 0.175, 0.25), blk, tx, 3.075, tz, { cast: false });
      addM(new THREE.BoxGeometry(2.4, 0.175, 0.225), red, tx, 2.9, tz, { cast: false });
      addM(new THREE.BoxGeometry(2.1, 0.125, 0.15), red, tx, 2.3, tz, { cast: false });
      // Wind-pruned pines connect the beach to the Japanese coastal setting.
      createCoastalPines({ THREE, std, addM, heightAt });
      const rock = std({ color: 0x7c746b, roughness: 0.9, flatShading: true });
      const r = rng(21);
      for (let i = 0; i < 8; i++)
        addM(
          new THREE.DodecahedronGeometry(0.25 + r() * 0.5, 0),
          rock,
          (r() - 0.5) * 24,
          0.1,
          -7.5 - r() * 2,
          { s: [1.2, 0.6, 1], ry: r() * 3 },
        );
    },
  };
  function setEnv(name) {
    if (!Object.hasOwn(ENVS, name)) name = 'dojo';
    state.env = name;
    document.body.dataset.env = name;
    clearEnv();
    ENVS[name]();
    if (name === 'praia' || name === 'natureza') {
      const animateDetails = createOutdoorDetails({ THREE, envGroup, std, addM, rng, kind: name });
      const animateScene = animateEnvironment;
      animateEnvironment = (dt) => {
        animateScene(dt);
        animateDetails(dt);
      };
    }
    floor.visible = name === 'vazio';
    document
      .querySelectorAll('#envSeg button')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.env === name)));
    try {
      localStorage.setItem('kihon3d.env', name);
    } catch (e) {}
  }

  function updateEnvironment(dt) {
    if (!reducedMotion.matches) animateEnvironment(dt);
  }
  function prepareEnvironment(camera) {
    // A sky body has a fixed direction, without shoreline parallax when panning.
    if (beachSun) {
      beachSun.position.copy(camera.position).add(sunDirection);
      beachSun.quaternion.copy(camera.quaternion);
    }
    // Cut away overhead architecture before the orbit camera reaches it.
    // Keep the indoor lights active even when their fixture meshes are hidden.
    if (dojoCeiling) dojoCeiling.visible = camera.position.y < 4;
  }

  return { setEnv, envLight, updateEnvironment, prepareEnvironment };
}
