import { add } from '../core/math.js';

export function createEnvironments({
  THREE,
  scene,
  renderer,
  hemi,
  sun,
  floor,
  state,
  getGrid,
  $,
}) {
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
  function clearEnv() {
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
      hemi.intensity = 0.6;
      sun.color.set(0xffffff);
      sun.intensity = 0.72;
      Object.assign(envLight, { sx: 2.2, sy: 5.2, sz: 3.2 });
    },
    dojo() {
      hemi.color.set(0xfff4e6);
      hemi.groundColor.set(0x6b4a30);
      hemi.intensity = 0.5;
      sun.color.set(0xffefd8);
      sun.intensity = 0.55;
      Object.assign(envLight, { sx: 1.5, sy: 6, sz: 2.5 });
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
        std({ map: planks, roughness: 0.55 }),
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
        [0, -9, 0],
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
      const beam = std({ color: 0x3a2416, roughness: 0.7 });
      for (let i = -3; i <= 3; i++) {
        [-8.9, 8.9].forEach((z) =>
          addM(new THREE.BoxGeometry(0.22, 4.4, 0.22), beam, i * 3, 2.2, z, { cast: false }),
        );
        [-8.9, 8.9].forEach((x) =>
          addM(new THREE.BoxGeometry(0.22, 4.4, 0.22), beam, x, 2.2, i * 3, { cast: false }),
        );
      }
      // kamiza: shelf, scroll and a small rack
      addM(new THREE.BoxGeometry(3.2, 0.12, 0.5), beam, 0, 1.0, -8.72, { cast: false });
      addM(new THREE.BoxGeometry(3.2, 0.9, 0.06), std({ color: 0x5a3a24 }), 0, 0.55, -8.92, {
        cast: false,
      });
      addM(
        new THREE.PlaneGeometry(0.95, 1.9),
        std({ map: scrollTex('空手道', 1), roughness: 0.95 }),
        0,
        2.45,
        -8.86,
        { cast: false },
      );
      addM(
        new THREE.PlaneGeometry(0.6, 1.2),
        std({ map: scrollTex('忍', 0), roughness: 0.95 }),
        -2.4,
        2.4,
        -8.86,
        { cast: false },
      );
      addM(
        new THREE.PlaneGeometry(0.6, 1.2),
        std({ map: scrollTex('礼', 0), roughness: 0.95 }),
        2.4,
        2.4,
        -8.86,
        { cast: false },
      );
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
      hemi.groundColor.set(0x4d6b33);
      hemi.intensity = 0.72;
      sun.color.set(0xfff6e2);
      sun.intensity = 0.85;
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
            '#6c9548',
            ['#5d8a3c', '#7aa553', '#86ad5e', '#557f37', '#93b56a'],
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
            '#b9a57d',
            ['#a8946b', '#c7b48c', '#9c8862', '#d2c19b'],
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
    praia() {
      hemi.color.set(0xffe2c6);
      hemi.groundColor.set(0x8a6a50);
      hemi.intensity = 0.62;
      sun.color.set(0xffc996);
      sun.intensity = 0.8;
      Object.assign(envLight, { sx: -3, sy: 4, sz: 2.5 });
      scene.background = gradTex([
        [0, '#34477a'],
        [0.45, '#c98ea0'],
        [0.72, '#f5b07a'],
        [1, '#ffe0a8'],
      ]);
      scene.fog = new THREE.Fog(0xf2c49b, 25, 110);
      const sea = new THREE.Mesh(
        new THREE.PlaneGeometry(400, 400),
        std({ color: 0x2c6a87, roughness: 0.25, metalness: 0.15 }),
      );
      sea.rotation.x = -Math.PI / 2;
      sea.position.y = -0.04;
      envGroup.add(sea);
      const sand = new THREE.Mesh(
        new THREE.PlaneGeometry(400, 34),
        std({
          map: noiseTex(
            '#d8c098',
            ['#ccb287', '#e0cba5', '#c6aa7e', '#e6d4b2'],
            2400,
            2,
            [60, 6],
            9,
          ),
          roughness: 1,
        }),
      );
      sand.rotation.x = -Math.PI / 2;
      sand.position.z = 8;
      sand.receiveShadow = true;
      envGroup.add(sand);
      const wet = new THREE.Mesh(
        new THREE.PlaneGeometry(400, 2.2),
        std({ color: 0xb8a079, roughness: 0.35 }),
      );
      wet.rotation.x = -Math.PI / 2;
      wet.position.set(0, 0.002, -8.4);
      wet.receiveShadow = true;
      envGroup.add(wet);
      const foam = new THREE.Mesh(
        new THREE.PlaneGeometry(400, 0.25),
        new THREE.MeshBasicMaterial({ color: 0xfff6e8, transparent: true, opacity: 0.8 }),
      );
      foam.rotation.x = -Math.PI / 2;
      foam.position.set(0, 0.004, -9.5);
      envGroup.add(foam);
      const sunD = new THREE.Mesh(
        new THREE.CircleGeometry(9, 48),
        new THREE.MeshBasicMaterial({ color: 0xffe6b0, fog: false }),
      );
      sunD.position.set(-12, 7, -160);
      envGroup.add(sunD);
      const glint = new THREE.Mesh(
        new THREE.PlaneGeometry(5, 150),
        new THREE.MeshBasicMaterial({ color: 0xffd59a, transparent: true, opacity: 0.35 }),
      );
      glint.rotation.x = -Math.PI / 2;
      glint.position.set(-8, -0.03, -85);
      envGroup.add(glint);
      // torii in the water
      const red = std({ color: 0xc8322b, roughness: 0.6 }),
        blk = std({ color: 0x1c1a18 });
      const tx = 7,
        tz = -26;
      [-1.7, 1.7].forEach((dx) =>
        addM(new THREE.CylinderGeometry(0.22, 0.26, 6, 14), red, tx + dx, 3, tz, { cast: false }),
      );
      addM(new THREE.BoxGeometry(5.4, 0.35, 0.5), blk, tx, 6.15, tz, { cast: false });
      addM(new THREE.BoxGeometry(4.8, 0.35, 0.45), red, tx, 5.8, tz, { cast: false });
      addM(new THREE.BoxGeometry(4.2, 0.25, 0.3), red, tx, 4.6, tz, { cast: false });
      // palms
      const tr = std({ color: 0x8a6a48 }),
        fr = std({ color: 0x3f7a3a, side: THREE.DoubleSide });
      [
        [-6.5, 3, 0.2],
        [8, 7, -0.25],
        [-9, 11, 0.15],
      ].forEach(([x, z, lean]) => {
        let px = x,
          py = 0;
        for (let k = 0; k < 7; k++) {
          const ny = py + 0.62,
            nx = px + lean * 0.55 * (k / 6);
          addM(
            new THREE.CylinderGeometry(0.13 - k * 0.008, 0.16 - k * 0.008, 0.66, 8),
            tr,
            (px + nx) / 2,
            (py + ny) / 2,
            z,
            { rz: -lean * 0.6 },
          );
          px = nx;
          py = ny;
        }
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * 6.28,
            m = addM(
              new THREE.PlaneGeometry(0.35, 2.1),
              fr,
              px + Math.cos(a) * 0.8,
              py - 0.15,
              z + Math.sin(a) * 0.8,
              {},
            );
          m.rotation.set(-Math.PI / 2 + 0.5, 0, 0);
          m.rotation.order = 'YXZ';
          m.rotation.y = -a + Math.PI / 2;
        }
      });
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
    if (!ENVS[name]) name = 'vazio';
    state.env = name;
    document.body.dataset.env = name;
    clearEnv();
    ENVS[name]();
    floor.visible = name === 'vazio';
    state.grid = name === 'vazio' ? state.gridVazio : state.gridOther;
    const grid = getGrid();
    if (grid) {
      grid.visible = state.grid;
      grid.material.opacity = name === 'vazio' ? 0.7 : 0.35;
    }
    document
      .querySelectorAll('#envSeg button')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.env === name)));
    $('gridBtn').setAttribute('aria-pressed', String(state.grid));
    try {
      localStorage.setItem('kihon3d.env', name);
    } catch (e) {}
  }

  return { setEnv, envLight };
}
