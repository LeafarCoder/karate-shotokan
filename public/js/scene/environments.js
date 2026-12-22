import { createReactor } from './reactor.js';
import { sceneSurprise } from './scene-surprises.js';
import { forestDeer } from './forest-deer.js';
import { onTrail } from './forest-layout.js';
import { sceneryVisibility } from './scenery-visibility.js';
import { addBonsai } from './dojo-garden-planting.js';
import { lightInterior } from './interior-light.js';
import { sceneParticles } from './scene-particles.js';
import { landscapeContacts, stoneGeometry, applyScans } from './scenic-materials.js';
import { trainingLight, softShadows } from './training-light.js';
import { cloudTexture, createSky, seaGeometry, seaCenterZ, sunsetSea } from './atmosphere.js';
import { addWoodland } from './woodland.js';
import { createSceneAccents } from './scene-accents.js';
import { createForestVegetation } from './forest-vegetation.js';
import { createOutdoorDetails } from './outdoor-details.js';
import { createBeachLandscape, beachHeight } from './beach-landscape.js';
import { createCoastalSpray } from './coastal-surf.js';
import { createFerroviariosHall } from './ferroviarios-hall.js';
import { createDojoGarden } from './dojo-garden.js';
import { createDojoSurfaces } from './dojo-surfaces.js';
import { createDojoEquipment } from './dojo-equipment.js';
import { createDojoStudent } from './dojo-student.js';
import { createDojoGroup } from './dojo-group.js';
import { createDojoScrolls } from './dojo-scrolls.js';
import { createVolcanicSummit, summitHeight } from './volcanic-summit.js';
import { createWinterSanctuary, winterHeight } from './winter-sanctuary.js';
import { createCoastalPines } from './coastal-pines.js';
import { createNatureStream } from './outdoor-water.js';

export function createEnvironments({ THREE, scene, renderer, hemi, sun, rim, floor, state }) {
  /* ================= environments ================= */
  const envGroup = new THREE.Group();
  scene.add(envGroup);
  const light = trainingLight(THREE);
  let sky, noise, visibility, reactor;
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
  let ferroviariosHall = null;
  let dojoModel = null;
  function setDojoModel(template) {
    dojoModel = template;
    dojoStudent?.setModel(template);
    dojoGroup?.setModel(template);
  }
  let dojoStudent = null;
  let dojoGroup = null;
  let dojoSurfaces = null;
  let beachSun = null;
  const sunDirection = new THREE.Vector3(-30, 2.4, -125);
  function clearEnv() {
    visibility = null;
    reactor = null;
    state.reactor = null;
    animateEnvironment = () => {};
    dojoCeiling = null;
    ferroviariosHall = null;
    // Release only student-owned buffers before the scenery disposal walk.
    dojoStudent?.setModel(null);
    dojoGroup?.setModel(null);
    dojoStudent = null;
    dojoGroup = null;
    dojoSurfaces = null;
    beachSun = null;
    sky?.material.uniforms.panorama.value.dispose();
    sky = null;
    noise?.dispose();
    sun.castShadow = true;
    sun.shadow.radius = 1;
    rim.intensity = 0.28;
    rim.color.set(0xffffff);
    rim.position.set(-3, 2.5, -2.5);
    envGroup.children.slice().forEach((o) => {
      envGroup.remove(o);
      o.traverse((n) => {
        if (n.isInstancedMesh) n.dispose();
        if (n.isSkinnedMesh) n.skeleton.dispose();
        if (n.geometry) n.geometry.dispose();
        if (n.material)
          [].concat(n.material).forEach((m) => {
            ['map', 'alphaMap', 'bumpMap', 'roughnessMap', 'normalMap'].forEach(
              (k) => m[k] && m[k].dispose(),
            );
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
  const ENVS = {
    dojo() {
      // Diffuse ceiling bounce and a restrained overhead key, rather than outdoor sun.
      hemi.color.set(0xfff5e8);
      hemi.groundColor.set(0xa39482);
      hemi.intensity = 0.72;
      sun.color.set(0xfff1de);
      sun.intensity = 0.36;
      sun.shadow.radius = 4;
      rim.intensity = 0.15;
      rim.color.set(0xffe6bc);
      Object.assign(envLight, { sx: 1.28, sy: 4.1, sz: 1.16 });
      scene.background = new THREE.Color(0x2a1e15);
      const surfaces = (dojoSurfaces = createDojoSurfaces({ THREE, std, ctex }));
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), surfaces.floor);
      fl.name = 'dojo-wood-floor';
      fl.rotation.x = -Math.PI / 2;
      fl.receiveShadow = true;
      envGroup.add(fl);
      const shoji = surfaces.shoji.map;
      const wallMat = surfaces.shoji;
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
      const beam = surfaces.darkWood;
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
        addM(new THREE.PlaneGeometry(18, 18), surfaces.ceiling, 0, 4.4, 0, {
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
      const updateGarden = createDojoGarden({
        noise,
        THREE,
        envGroup,
        std,
        addM,
        ctex,
        ceilingGroup: dojoCeiling,
        surfaces,
      });
      dojoStudent = createDojoStudent({ THREE, envGroup, std });
      dojoGroup = createDojoGroup({ THREE, envGroup, std });
      animateEnvironment = (dt) => {
        dojoStudent.update(dt);
        dojoGroup.update(dt);
        updateGarden(dt);
      };
      // kamiza: shelf, scroll and a small rack
      addM(new THREE.BoxGeometry(3.2, 0.12, 0.5), beam, 0, 1.0, -8.72, { cast: false });
      addM(new THREE.BoxGeometry(3.2, 0.9, 0.06), std({ color: 0x5a3a24 }), 0, 0.55, -8.92, {
        cast: false,
      });
      createDojoScrolls({ THREE, addM, std, ctex });
      // The supplied photograph keeps its original aspect ratio inside a wooden frame.
      const portrait = new THREE.TextureLoader().load(
        new URL('../../images/dojo/founder.png', import.meta.url).href,
      );
      portrait.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      const founderFrame = addM(new THREE.BoxGeometry(1.12, 1.64, 0.1), beam, -0.5, 1.9, -8.7, {
        cast: false,
      });
      founderFrame.userData.dojoTopic = 'funakoshi';
      const founderMount = addM(
        new THREE.PlaneGeometry(1.02, 1.54),
        std({ color: 0xe9dfcc }),
        -0.5,
        1.9,
        -8.64,
        {
          cast: false,
        },
      );
      founderMount.userData.dojoTopic = 'funakoshi';
      const founderPortrait = addM(
        new THREE.PlaneGeometry(0.9, (0.9 * 356) / 247),
        std({ map: portrait, roughness: 1 }),
        -0.5,
        1.93,
        -8.62,
        { cast: false },
      );
      founderPortrait.name = 'dojo-founder-portrait';
      founderPortrait.userData.dojoTopic = 'funakoshi';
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
      caption.userData.dojoTopic = 'funakoshi';
      const pot = std({ color: 0x2d4a3a, roughness: 0.6 });
      addM(new THREE.CylinderGeometry(0.12, 0.1, 0.22, 16), pot, -1.23, 1.17, -8.7, {
        cast: false,
      });
      addBonsai(THREE, envGroup, std);
      createDojoEquipment({ THREE, envGroup, std, surfaces });
    },
    ferroviarios() {
      hemi.color.set(0xe9f1f3);
      hemi.groundColor.set(0xa59a7d);
      hemi.intensity = 0.706;
      sun.color.set(0xfff1d8);
      sun.intensity = 0.502;
      sun.shadow.radius = 4;
      rim.color.set(0xd0e7f2);
      rim.intensity = 0.15;
      Object.assign(envLight, { sx: 3.8, sy: 5.8, sz: 1.5 });
      scene.background = new THREE.Color(0xc7d9de);
      const crestTexture = new THREE.TextureLoader().load(
        new URL('../../images/ferroviarios/club-crest.png', import.meta.url).href,
      );
      const chartTexture = new THREE.TextureLoader().load(
        new URL('../../images/ferroviarios/karate-chart.png', import.meta.url).href,
      );
      const muralTexture = new THREE.TextureLoader().load(
        new URL('../../images/ferroviarios/sports-mural.png', import.meta.url).href,
      );
      const founderTexture = new THREE.TextureLoader().load(
        new URL('../../images/dojo/founder.png', import.meta.url).href,
      );
      founderTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      ferroviariosHall = createFerroviariosHall({
        THREE,
        envGroup,
        std,
        ctex,
        noiseTex,
        crestTexture,
        chartTexture,
        muralTexture,
        founderTexture,
      });
    },
    natureza() {
      hemi.color.set(0xd8ecff);
      hemi.groundColor.set(0x918568);
      hemi.intensity = 0.72;
      sun.color.set(0xfff6e2);
      sun.intensity = 0.51;
      rim.intensity = 0.22;
      Object.assign(envLight, { sx: 3, sy: 7, sz: 2 });
      scene.fog = new THREE.Fog(0xb6ccc3, 10, 55);
      const turf = ground(
        120,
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
      turf.name = 'forest-floor';
      const streamMotion = createNatureStream({ noise, THREE, envGroup, std, addM, ctex, rng });
      const r = rng(11);
      const rock = std({ color: 0x8d8f8a, roughness: 0.95, flatShading: true });
      for (let i = 0; i < 14; i++) {
        const a = r() * 6.28,
          d = 5.5 + r() * 6,
          radius = 0.2 + r() * 0.45,
          ry = r() * 3,
          x = Math.cos(a) * d,
          z = Math.sin(a) * d + 1.6;
        if (onTrail(x, z, radius)) continue;
        addM(stoneGeometry(THREE, radius, i), rock, x, 0.1, z, { s: [1, 0.6, 1], ry, cast: false });
      }
      const deerMotion = forestDeer(THREE, envGroup, rng);
      const forestMotion = createForestVegetation({ THREE, envGroup, std, rng });
      animateEnvironment = (dt) => {
        streamMotion(dt);
        forestMotion(dt);
        deerMotion(dt);
      };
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
    reator() {
      scene.background = new THREE.Color(0x070916);
      scene.fog = new THREE.FogExp2(0x0b1026, 0.019);
      hemi.color.set(0xd0d5ff);
      hemi.groundColor.set(0x7771af);
      hemi.intensity = 0.71;
      sun.color.set(0xffeddf);
      sun.intensity = 0.81;
      rim.position.set(-5, 3, -4);
      rim.intensity = 0.67;
      Object.assign(envLight, { sx: 4, sy: 6, sz: 4 });
      state.reactor = { time: 0, power: 1 };
      reactor = createReactor({
        THREE,
        envGroup,
        scene,
        renderer,
        random: rng(727),
        rim,
        signal: state.reactor,
      });
      animateEnvironment = reactor.update;
    },
    vulcao() {
      hemi.color.set(0xb9c0c3);
      hemi.groundColor.set(0x39322a);
      hemi.intensity = 0.8;
      sun.color.set(0xc9c9c1);
      sun.intensity = 0.65;
      rim.color.set(0xff7844);
      rim.intensity = 0.59;
      Object.assign(envLight, { sx: -6, sy: 9, sz: 5 });
      scene.fog = new THREE.FogExp2(0x896963, 0.0105);
      animateEnvironment = createVolcanicSummit({
        THREE,
        envGroup,
        std,
        addM,
        rng,
        noiseTex,
        noise,
      });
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
      scene.fog = new THREE.FogExp2(0xcbd6e1, 0.0109);
      animateEnvironment = createWinterSanctuary({
        THREE,
        envGroup,
        std,
        addM,
        rng,
        noiseTex,
        noise,
      });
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
      hemi.intensity = 0.76;
      rim.position.set(1.4, 2.4, 3.8);
      rim.color.set(0xe4eaff);
      rim.intensity = 0.3;
      sun.color.set(0xffc996);
      sun.intensity = 0.55;
      Object.assign(envLight, { sx: -2.2, sy: 3.2, sz: -7.9 });
      scene.fog = new THREE.Fog(0xf2c49b, 25, 110);

      const sea = new THREE.Mesh(seaGeometry(THREE), sunsetSea(THREE, noise));
      sea.rotation.x = -Math.PI / 2;
      sea.position.set(0, 0.015, seaCenterZ);
      sea.name = 'beach-sea';
      sea.renderOrder = -1; // Draw the shallow wash before the transparent spray.
      envGroup.add(sea, createCoastalSpray(THREE, sea, rng(3871)));
      const heightAt = createBeachLandscape({
        THREE,
        envGroup,
        std,
        addM,
        rng,
        sandMaterial: std({
          map: noiseTex(
            '#d8c098',
            ['#d2b88e', '#dfc7a2', '#d2b68b', '#e1caa3'],
            2400,
            2,
            [35, 25],
            9,
          ),
          roughness: 1,
        }),
      });
      // Place the whole solar disc above the horizon, at sky distance rather than in the bay.
      const sunD = new THREE.Mesh(
        new THREE.CircleGeometry(1.6, 64),
        new THREE.MeshBasicMaterial({ color: 0xfffce4, fog: false, depthWrite: false }),
      );
      sunD.name = 'beach-sun';
      sunD.renderOrder = 101;
      sunD.position.copy(sunDirection);
      beachSun = sunD;
      envGroup.add(sunD);
      animateEnvironment = (dt) => {
        sea.material.uniforms.clock.value += dt;
      };
      // torii in the water
      const red = std({ color: 0xc8322b, roughness: 0.6 }),
        blk = std({ color: 0x1c1a18 });
      const tx = -5,
        tz = -17.5;
      [-0.85, 0.85].forEach((dx) =>
        addM(new THREE.CylinderGeometry(0.11, 0.13, 3, 14), red, tx + dx, 1.5, tz, { cast: false }),
      );
      // The cap rises gently towards the ends of the lintel.
      const cap = new THREE.BoxGeometry(2.84, 0.147, 0.31, 18);
      const vertices = cap.attributes.position;
      for (let i = 0; i < vertices.count; i++)
        vertices.setY(i, vertices.getY(i) + 0.133 * (vertices.getX(i) / 1.42) ** 4);
      cap.computeVertexNormals();
      addM(cap, blk, tx, 3.058, tz, { cast: false });
      addM(new THREE.BoxGeometry(0.14, 0.6, 0.14), red, tx, 2.6, tz, { cast: false });
      for (const dx of [-0.85, 0.85]) {
        addM(new THREE.CylinderGeometry(0.156, 0.173, 0.64, 16), blk, tx + dx, 0.09, tz, {
          cast: false,
        });
        addM(new THREE.BoxGeometry(0.37, 0.105, 0.35), blk, tx + dx, 2.76, tz, { cast: false });
      }
      addM(new THREE.BoxGeometry(2.4, 0.175, 0.225), red, tx, 2.9, tz, { cast: false });
      addM(new THREE.BoxGeometry(2.1, 0.125, 0.15), red, tx, 2.3, tz, { cast: false });
      // Wind-pruned pines connect the beach to the Japanese coastal setting.
      createCoastalPines({ THREE, rng, addM, heightAt });
      const rock = std({ color: 0x7c746b, roughness: 0.9, flatShading: true });
      const r = rng(21);
      // Small groups of sea-worn stones leave room for the incoming wash.
      const reefs = [
        [-10.6, -8.6, 0.6],
        [-5.25, -8.12, 0.46],
        [3.73, -8.78, 0.74],
        [8.6, -7.82, 0.48],
      ];
      const shadows = softShadows(THREE, reefs.length * 4);
      const patch = new THREE.Object3D();
      for (let i = 0; i < shadows.count; i++) {
        const [cx, cz, size] = reefs[Math.floor(i / 4)];
        const a = i * 2.38;
        const radius = size * (i % 4 ? 0.17 + r() * 0.49 : 1);
        const offset = i % 4 ? size * 1.27 + r() * 0.43 : 0;
        const stone = addM(
          stoneGeometry(THREE, radius, i, i % 4 ? 4 : 8),
          rock,
          cx + offset * Math.cos(a),
          radius * 0.034,
          cz + offset * Math.sin(a),
          { s: [1.08 + r() * 0.37, 0.45 + r() * 0.42, 1], ry: r() * 6, cast: false },
        );
        patch.position.set(
          stone.position.x + 0.12 * radius,
          0.021,
          stone.position.z + 0.46 * radius,
        );
        patch.scale.set(4.2 * radius, 1, 6 * radius);
        patch.rotation.y = 0.27;
        patch.updateMatrix();
        shadows.setMatrixAt(i, patch.matrix);
      }
      envGroup.add(shadows);
    },
  };
  function setEnv(name) {
    if (!Object.hasOwn(ENVS, name)) name = 'dojo';
    if (state.env === name && envGroup.children.length) return;
    state.env = name;
    document.body.dataset.env = name;
    clearEnv();
    noise = cloudTexture(THREE, rng(143));
    ENVS[name]();
    // Indoor targets are fixed while the performer traverses the kata.
    // Cover both ends of the practice strip, even at full extension.
    const extent = name === 'dojo' || name === 'ferroviarios' ? 5.65 : 3.2;
    Object.assign(sun.shadow.camera, {
      left: -extent,
      right: extent,
      bottom: -extent,
      top: extent,
    });
    sun.shadow.camera.updateProjectionMatrix();
    if (name !== 'dojo' && name !== 'ferroviarios' && name !== 'reator') {
      sky = createSky(THREE, name, noise);
      envGroup.add(sky);
      if (name === 'praia') {
        const { panorama, loaded, azimuth } = sky.material.uniforms;
        Object.assign(envGroup.getObjectByName('beach-sea').material.uniforms, {
          panorama,
          loaded,
          azimuth,
        });
      }
    }
    if (name === 'neve' || name === 'natureza')
      addWoodland(THREE, envGroup, rng(391), name === 'neve');
    const floors = {
      reator: ['reactor-deck'],
      dojo: ['dojo-wood-floor'],
      ferroviarios: ['ferroviarios-training-floor', 'ferroviarios-blue-perimeter'],
      natureza: ['forest-floor'],
      praia: ['beach-dunes'],
      neve: ['winter-clearing'],
      vulcao: ['volcanic-mountain'],
    };
    for (const id of floors[name]) light.apply(envGroup.getObjectByName(id).material, name, noise);
    createSceneAccents({
      THREE,
      envGroup,
      std,
      addM,
      kind: name,
      surfaces: dojoSurfaces,
      heightAt:
        name === 'praia'
          ? beachHeight
          : name === 'vulcao'
            ? summitHeight
            : name === 'neve'
              ? winterHeight
              : undefined,
    });
    if (name === 'praia' || name === 'natureza') {
      const animateDetails = createOutdoorDetails({ THREE, envGroup, std, addM, rng, kind: name });
      const animateScene = animateEnvironment;
      animateEnvironment = (dt) => {
        animateScene(dt);
        animateDetails(dt);
      };
    }
    applyScans(THREE, envGroup, name, renderer);
    if (name === 'neve' || name === 'natureza') landscapeContacts(THREE, envGroup, name);
    if (name === 'dojo' || name === 'ferroviarios') lightInterior(envGroup, name, noise);
    if (name === 'dojo') setDojoModel(dojoModel);
    const particles = sceneParticles(THREE, envGroup, name, rng(3931));
    const surprise = reactor ? null : sceneSurprise(THREE, envGroup, name, rng(715));
    visibility = reactor ? reactor.prepare : sceneryVisibility(THREE, envGroup);
    const advance = animateEnvironment;
    animateEnvironment = (dt) => {
      advance(dt);
      particles(dt);
      surprise?.(dt);
    };
    floor.visible = false;
    document
      .querySelectorAll('#envSeg button')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.env === name)));
    try {
      localStorage.setItem('kihon3d.env', name);
    } catch (e) {}
  }

  function updateEnvironment(dt) {
    if (sky) sky.material.uniforms.clock.value += dt;
    animateEnvironment(dt);
  }
  function prepareEnvironment(camera) {
    visibility?.(camera);
    if (sky) sky.position.copy(camera.position);
    dojoStudent?.prepare(camera);
    dojoGroup?.prepare(camera);
    ferroviariosHall?.prepare(camera);
    // A sky body has a fixed direction, without shoreline parallax when panning.
    if (beachSun) {
      beachSun.position.copy(camera.position).add(sunDirection);
      beachSun.quaternion.copy(camera.quaternion);
    }
    // Cut away overhead architecture before the orbit camera reaches it.
    // Keep the indoor lights active even when their fixture meshes are hidden.
    if (dojoCeiling) dojoCeiling.visible = camera.position.y < 4;
  }

  return {
    setEnv,
    setDojoModel,
    envLight,
    updateEnvironment,
    prepareEnvironment,
    trackFeet: light.track,
  };
}
