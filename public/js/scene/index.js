import {
  clampOrbitDistance,
  clearOutdoorOrbit,
  orbitRadius,
  keepOrbitAboveFloor,
  keepOrbitInsideRoom,
  FERROVIARIOS_CAMERA_BOUNDS,
  DOJO_CAMERA_BOUNDS,
} from './camera-orbit.js';
import { D2R, add, lerp } from '../core/math.js';
import { ease } from '../core/animation.js';
import { KATA } from '../core/kata.js';

import { createCharacter } from './character.js';
import { createEnvironments } from './environments.js';
import { initTopicPicker } from './topic-picker.js';

export function createScene({ THREE, state, getRoles, onSelectTopic = () => {} }) {
  const $ = (id) => document.getElementById(id);
  /* ================= three.js scene ================= */
  const stage = $('stage');
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stage.insertBefore(renderer.domElement, stage.firstChild);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 160);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a90a2, 0.6);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 0.72);
  sun.position.set(2.2, 5.2, 3.2);
  sun.castShadow = true;
  const compact = Math.min(stage.clientWidth, stage.clientHeight) < 620;
  const shadowSize = Math.min(renderer.capabilities.maxTextureSize, compact ? 1024 : 2048);
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(sun.shadow.camera, {
    left: -3.2,
    right: 3.2,
    top: 3.2,
    bottom: -3.2,
    near: 0.5,
    far: 30,
  });
  scene.add(sun.target);
  sun.shadow.bias = -0.0006;
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0xffffff, 0.28);
  rim.position.set(-3, 2.5, -2.5);
  scene.add(rim);

  const floorMat = new THREE.MeshStandardMaterial({ roughness: 1 });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 96), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const M = {
    gi: new THREE.MeshStandardMaterial({ color: 0xf4f2ed, roughness: 0.92 }),
    skin: new THREE.MeshStandardMaterial({ color: 0xd6a07a, roughness: 0.72 }),
    belt: new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.8 }),
    hair: new THREE.MeshStandardMaterial({ color: 0x2a231f, roughness: 0.9 }),
    eye: new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.5 }),
  };
  const MAT = {
    hL: M.skin.clone(),
    hR: M.skin.clone(),
    fL: M.skin.clone(),
    fR: M.skin.clone(),
    eL: M.gi.clone(),
    eR: M.gi.clone(),
  };
  const targetMat = new THREE.MeshStandardMaterial({
    transparent: true,
    opacity: 0.85,
    roughness: 0.4,
  });
  const lineMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.35 });

  function applyTheme() {
    floorMat.color.set(css('--floor'));
    paintMarkers(activeStep);
    targetMat.color.set(css('--beni'));
    targetMat.emissive = new THREE.Color(css('--beni'));
    targetMat.emissiveIntensity = 0.35;
    lineMat.color.set(css('--beni'));
    paintHighlights();
  }
  function paintHighlights() {
    const beni = css('--beni') || '#b8253f',
      ai = css('--ai') || '#1d8282';
    const { strike, hikite } = getRoles();
    const role = (k) => (k === strike ? beni : k === hikite ? ai : null);
    MAT.hL.color.set(role('LH') || '#d6a07a');
    MAT.hR.color.set(role('RH') || '#d6a07a');
    MAT.fL.color.set(role('LF') || '#d6a07a');
    MAT.fR.color.set(role('RF') || '#d6a07a');
    MAT.eL.color.set(role('LE') || '#f4f2ed');
    MAT.eR.color.set(role('RE') || '#f4f2ed');
  }

  /* ================= embusen markers ================= */
  const markerGroup = new THREE.Group();
  markerGroup.visible = false;
  scene.add(markerGroup);
  const markers = [];
  const pathMat = new THREE.LineDashedMaterial({
    dashSize: 0.08,
    gapSize: 0.06,
    transparent: true,
    opacity: 0.8,
  });
  function setKataPath(kata) {
    for (const child of [...markerGroup.children]) {
      child.geometry.dispose();
      if (child.material !== pathMat) {
        child.material.alphaMap?.dispose();
        child.material.dispose();
      }
      markerGroup.remove(child);
    }
    markers.length = 0;
    const pts = kata.steps.slice(1, -1).map((st) => new THREE.Vector3(st.c[0], 0.006, st.c[1]));
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), pathMat);
    line.computeLineDistances();
    markerGroup.add(line);
    const groups = [];
    kata.steps.slice(1, -1).forEach((st) => {
      const g = groups.find((g) => Math.hypot(g.c[0] - st.c[0], g.c[1] - st.c[1]) < 0.2);
      if (g) g.ks.push(st.k);
      else groups.push({ c: st.c, ks: [st.k] });
    });
    groups.forEach((g) => {
      const cv = document.createElement('canvas');
      cv.width = 128;
      cv.height = 64;
      const x = cv.getContext('2d');
      x.fillStyle = '#fff';
      x.font = '700 40px system-ui,sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(g.ks.join('·'), 64, 34, 124);
      const tex = new THREE.CanvasTexture(cv);
      const mat = new THREE.MeshBasicMaterial({
        color: 0x8a95a8,
        transparent: true,
        alphaMap: tex,
        depthWrite: false,
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.18), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(g.c[0] + 0.22, 0.008, g.c[1] + 0.22);
      markerGroup.add(m);
      markers.push({ mesh: m, mat, ks: g.ks });
    });
  }
  setKataPath(KATA);
  let activeStep = null;
  function paintMarkers(k) {
    activeStep = k;
    // These markings sit on the scenery, independent of the UI theme.
    const dark = state.env === 'vulcao' || state.env === 'reator';
    const off = dark ? 0xf9eed2 : 0x22334b;
    const on = dark ? 0xffc653 : 0xb10e37;
    pathMat.color.set(off);
    markers.forEach((m) => m.mat.color.set(m.ks.includes(k) ? on : off));
  }

  const {
    setEnv: changeScene,
    envLight,
    updateEnvironment,
    prepareEnvironment,
    setDojoModel,
    trackFeet,
  } = createEnvironments({
    THREE,
    scene,
    renderer,
    hemi,
    sun,
    rim,
    floor,
    state,
  });
  const {
    draw: drawCharacter,
    ball,
    seg,
    geometry: G,
    setModel,
  } = createCharacter({
    THREE,
    scene,
    M,
    MAT,
    onModel: setDojoModel,
    onStatus: (status, model = 'mpfb') => {
      const label = { sensei: 'Sensei', karate: 'Karate', kento: 'Kento' }[model] || 'Humano';
      const messages = {
        loading: `A carregar ${label}…`,
        ready: {
          sensei: 'Sensei · Karategi de algodão com pregas articuladas e cinto preto.',
          karate: 'Modelo próprio · primeiro protótipo. Roupa e deformações em desenvolvimento.',
          kento: 'Kento · versão de teste. Experimenta as técnicas e os katas.',
          mpfb: 'O modelo humano ainda está em desenvolvimento.',
        }[model],
        legacy: '',
        error: `Não foi possível carregar ${label}. A mostrar a Figura. Seleciona ${label} para tentar novamente.`,
      };
      $('characterStatus').textContent = messages[status];
      $('kentoCredits').hidden = model !== 'kento';
    },
  });
  function setCharacterModel(value) {
    state.character = setModel(value);
    document.querySelectorAll('#characterSeg button').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.character === state.character));
    });
  }
  const target = new THREE.Mesh(G.sph, targetMat);
  scene.add(target);
  const tline = new THREE.Mesh(G.cylS, lineMat);
  scene.add(tline);

  /* camera */
  const cam = { az: 25, el: 12, dist: 6, ty: 0.82, tx: 0, tz: 0 };
  // Keep the user's framing relative to the moving kata target.
  const pan = new THREE.Vector3();
  const focus = new THREE.Vector3();
  const dragOffset = new THREE.Vector3();
  function placeCam(radius) {
    focus.set(cam.tx, cam.ty, cam.tz).add(pan);
    const a = cam.az * D2R,
      e = clearOutdoorOrbit(state.env, focus, a, cam.el * D2R, radius);
    camera.position.set(
      focus.x + Math.sin(a) * Math.cos(e) * radius,
      focus.y + Math.sin(e) * radius,
      focus.z + Math.cos(a) * Math.cos(e) * radius,
    );
    if (state.env === 'ferroviarios')
      keepOrbitInsideRoom(camera.position, focus, FERROVIARIOS_CAMERA_BOUNDS);
    if (state.env === 'dojo') keepOrbitInsideRoom(camera.position, focus, DOJO_CAMERA_BOUNDS);
    keepOrbitAboveFloor(camera.position, focus);
    camera.lookAt(focus);
    const indoor = state.env === 'dojo' || state.env === 'ferroviarios';
    sun.position.set(
      (indoor ? 0 : cam.tx) + envLight.sx,
      envLight.sy,
      (indoor ? 0 : cam.tz) + envLight.sz,
    );
    sun.target.position.set(indoor ? 0 : cam.tx, 0, indoor ? 0 : cam.tz);
  }
  function syncRot() {
    // A selected preset stays active throughout the move to its destination.
    const az = anim?.a1 ?? cam.az;
    const el = anim?.e1 ?? cam.el;
    document
      .querySelectorAll('.vbtn[data-az]')
      .forEach((b) =>
        b.setAttribute(
          'aria-pressed',
          String(
            Math.abs(((((+b.dataset.az - az) % 360) + 540) % 360) - 180) < 1 &&
              Math.abs(+b.dataset.el - el) < 1,
          ),
        ),
      );
  }
  let viewWidth = 0,
    viewHeight = 0,
    viewInset = -1;
  let stageWidth = stage.clientWidth,
    stageHeight = stage.clientHeight;
  new ResizeObserver(([entry]) => {
    stageWidth = Math.round(entry.contentRect.width);
    stageHeight = Math.round(entry.contentRect.height);
  }).observe(stage);
  function frameContent(radius) {
    const inset = Math.min(state.sceneInset || 0, viewWidth * 0.75);
    const fit = viewWidth < 600 && inset ? Math.max(0.45, (viewWidth - inset) / viewWidth) : 1;
    const zoom = fit * (radius / cam.dist);
    if (inset === viewInset && zoom === camera.zoom) return;
    viewInset = inset;
    // Fit narrow screens while centering the performer beside the movement list.
    camera.zoom = zoom;
    camera.setViewOffset(viewWidth, viewHeight, -inset / 2, 0, viewWidth, viewHeight);
  }
  // The portal is just to the right of the performer. On portrait phones,
  // turn slightly towards it to keep both emitter columns inside the frame.
  function defaultAzimuth(aspect) {
    return state.env === 'reator' && aspect < 0.9 ? 22 : 25;
  }
  function defaultDistance(aspect) {
    if (state.env === 'reator') return aspect < 0.9 ? 5.6 : 7.6;
    return aspect < 0.9 ? 5.2 : 6;
  }
  function resizeForFrame() {
    if (!stageWidth || !stageHeight || (viewWidth === stageWidth && viewHeight === stageHeight))
      return;
    const aspect = stageWidth / stageHeight;
    if (!viewWidth) cam.dist = defaultDistance(aspect);
    viewWidth = stageWidth;
    viewHeight = stageHeight;
    viewInset = -1;
    camera.fov = aspect < 0.9 ? 40 : 30;
    // Limit supersampling on large Retina displays while keeping native CSS resolution.
    const ratio = Math.min(
      window.devicePixelRatio || 1,
      2,
      Math.max(
        1,
        Math.sqrt(
          (Math.min(viewWidth, viewHeight) < 620 ? 960000 : 2073600) / (viewWidth * viewHeight),
        ),
      ),
    );
    renderer.setDrawingBufferSize(viewWidth, viewHeight, ratio);
  }

  let autoRot = false,
    anim = null;
  function animateCamTo(az, el) {
    let d = ((((az - cam.az) % 360) + 540) % 360) - 180;
    anim = { a0: cam.az, a1: cam.az + d, e0: cam.el, e1: el, t: 0 };
    syncRot();
  }
  function resetCamera() {
    if (autoRot) toggleAutoRotate();
    pan.setScalar(0);
    cam.dist = defaultDistance(stageWidth / stageHeight);
    anim = null;
    cam.az = defaultAzimuth(stageWidth / stageHeight);
    cam.el = state.env === 'reator' ? 1 : 12;
    syncRot();
  }
  const ptrs = new Map();
  const cvs = renderer.domElement;
  cvs.addEventListener('pointerdown', (e) => {
    cvs.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    anim = null;
    syncRot();
  });
  function panCamera(dx, dy) {
    const unitsPerPixel = (2 * cam.dist * Math.tan((camera.fov * D2R) / 2)) / cvs.clientHeight;
    pan.add(
      dragOffset.set(-dx, dy, 0).applyQuaternion(camera.quaternion).multiplyScalar(unitsPerPixel),
    );
  }
  cvs.addEventListener('pointermove', (e) => {
    if (!ptrs.has(e.pointerId)) return;
    const prev = ptrs.get(e.pointerId);
    const cur = { x: e.clientX, y: e.clientY };
    ptrs.set(e.pointerId, cur);
    const dx = cur.x - prev.x;
    const dy = cur.y - prev.y;
    if (ptrs.size > 2) return;
    if (ptrs.size === 2) {
      const [a, b] = ptrs.values();
      const other = a === cur ? b : a;
      const before = Math.hypot(prev.x - other.x, prev.y - other.y);
      const after = Math.hypot(cur.x - other.x, cur.y - other.y);
      if (before && after) cam.dist = clampOrbitDistance(state.env, (cam.dist * before) / after);
      // Only one contact moves per pointer event, so the midpoint travels half as far.
      panCamera(dx / 2, dy / 2);
      return;
    }
    if (e.metaKey) {
      panCamera(dx, dy);
      return;
    }
    cam.az -= dx * 0.45;
    cam.el = Math.min(85, Math.max(-30, cam.el + dy * 0.3));
    syncRot();
  });
  const endPtr = (e) => {
    ptrs.delete(e.pointerId);
  };
  cvs.addEventListener('pointerup', endPtr);
  cvs.addEventListener('pointercancel', endPtr);
  cvs.addEventListener('lostpointercapture', endPtr);
  initTopicPicker({
    THREE,
    canvas: cvs,
    scene,
    camera,
    enabled: () => state.env === 'dojo' || state.env === 'ferroviarios',
    onSelect: onSelectTopic,
  });
  cvs.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      // Trackpads emit many tiny pixel deltas; a fixed step per event makes
      // a gentle two-finger scroll zoom far too much.
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? cvs.clientHeight : 1;
      const pixels = Math.max(-80, Math.min(80, e.deltaY * unit));
      cam.dist = clampOrbitDistance(state.env, cam.dist * Math.exp(pixels * 0.0005));
    },
    { passive: false },
  );

  function updateCamera(dt) {
    updateEnvironment(dt);
    if (anim) {
      anim.t = Math.min(1, anim.t + dt * 2.2);
      const k = ease.io(anim.t);
      cam.az = lerp(anim.a0, anim.a1, k);
      cam.el = lerp(anim.e0, anim.e1, k);
      if (anim.t >= 1) anim = null;
      syncRot();
    } else if (autoRot && ptrs.size === 0) {
      cam.az = (cam.az + dt * 24 * state.orbitSpeed) % 360;
      syncRot();
    }
  }
  function toggleAutoRotate() {
    autoRot = !autoRot;
    anim = null;
    $('autoRot').setAttribute('aria-pressed', String(autoRot));
    syncRot();
  }
  function setAzimuth(az) {
    cam.az = az;
    anim = null;
    syncRot();
  }
  function setKataMode(enabled, showPath = true) {
    markerGroup.visible = enabled && showPath;
  }
  function drawTarget(position, pulse, reduce) {
    if (position) {
      target.visible = tline.visible = true;
      const s = 0.045 * (1 + (reduce ? 0 : pulse * 0.8));
      ball(target, position, s);
      target.matrixAutoUpdate = false;
      seg(tline, [position[0], 0, position[2]], position, 0.004);
      tline.matrixAutoUpdate = false;
    } else target.visible = tline.visible = false;
  }
  function render() {
    // Resizing clears WebGL's drawing buffer. Redraw it in the same frame.
    resizeForFrame();
    if (!viewWidth || !viewHeight) return;
    const radius = orbitRadius(state.env, cam.dist);
    frameContent(radius);
    placeCam(radius);
    prepareEnvironment(camera);
    renderer.render(scene, camera);
  }
  return {
    cam,
    draw(joints, dt) {
      trackFeet(joints);
      drawCharacter(joints, dt);
    },
    drawTarget,
    isCameraMoving: () =>
      autoRot || !!anim || ptrs.size > 0 || stageWidth !== viewWidth || stageHeight !== viewHeight,
    render,
    updateCamera,
    toggleAutoRotate,
    setAzimuth,
    setKataMode,
    setKataPath,
    animateCamTo,
    syncRot,
    applyTheme,
    paintHighlights,
    paintMarkers,
    setEnv(name) {
      const aspect = stageWidth / stageHeight;
      const defaultView =
        cam.az === defaultAzimuth(aspect) && cam.el === (state.env === 'reator' ? 1 : 12);
      const defaultZoom = cam.dist === defaultDistance(aspect);
      changeScene(name);
      if (defaultZoom) cam.dist = defaultDistance(aspect);
      if (defaultView) {
        cam.az = defaultAzimuth(aspect);
        cam.el = state.env === 'reator' ? 1 : 12;
      }
      cam.dist = clampOrbitDistance(state.env, cam.dist);
      // The far caldera ridge and tower can be over 160 m from a low, wide orbit.
      camera.far = state.env === 'vulcao' ? 200 : 160;
      camera.updateProjectionMatrix();
      paintMarkers(activeStep);
    },
    resetCamera,
    setCharacterModel,
  };
}
