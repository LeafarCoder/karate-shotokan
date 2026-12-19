import { palmFrame } from '../core/poses.js';
import { pelvicVector } from '../core/pelvis-frame.js';
import { D2R, add, sub, mul, cross, len, nrm, ortho, anyPerp, rotate, rotY } from '../core/math.js';

export function createCharacter({ THREE, scene, M, MAT, detail = 'full', customHead, build }) {
  const { chest = 1, waist = 1, hips = waist, arms = 1, legs = 1 } = build || {};
  const fig = new THREE.Group();
  scene.add(fig);
  const background = detail === 'background';
  const G = {
    cyl: new THREE.CylinderGeometry(0.82, 1, 1, background ? 10 : 18),
    cylS: new THREE.CylinderGeometry(1, 1, 1, background ? 12 : 24),
    chest: new THREE.CylinderGeometry(1, (0.8 * waist) / chest, 1, background ? 12 : 24),
    sph: new THREE.SphereGeometry(1, background ? 12 : 22, background ? 8 : 16),
    box: new THREE.BoxGeometry(1, 1, 1),
  };
  function mk(geo, mat) {
    const m = new THREE.Mesh(geo, mat);
    m.matrixAutoUpdate = false;
    m.castShadow = true;
    fig.add(m);
    return m;
  }
  function setM(m, p, x, y, z, sx, sy, sz) {
    m.matrix.set(
      x[0] * sx,
      y[0] * sy,
      z[0] * sz,
      p[0],
      x[1] * sx,
      y[1] * sy,
      z[1] * sz,
      p[1],
      x[2] * sx,
      y[2] * sy,
      z[2] * sz,
      p[2],
      0,
      0,
      0,
      1,
    );
    m.matrixWorldNeedsUpdate = true;
  }
  function basisY(dir, ref) {
    const y = nrm(dir);
    let z = ortho(ref, y);
    z = len(z) < 1e-3 ? anyPerp(y) : nrm(z);
    return [cross(y, z), y, z];
  }
  function seg(m, a, b, r, ref = [0, 0, 1], rz) {
    const d = sub(b, a),
      l = len(d) || 1e-3;
    const [x, y, z] = basisY(d, ref);
    setM(m, mul(add(a, b), 0.5), x, y, z, r, l, rz ?? r);
  }
  function ball(m, p, r) {
    setM(m, p, [1, 0, 0], [0, 1, 0], [0, 0, 1], r, r, r);
  }

  if (customHead) fig.add(customHead);
  const P3 = {
    abd: mk(G.cylS, M.gi),
    chest: mk(G.chest, M.gi),
    pelv: mk(G.cylS, M.gi),
    belt: mk(G.cylS, M.belt),
    knot: mk(G.box, M.belt),
    tailA: mk(G.box, M.belt),
    tailB: mk(G.box, M.belt),
    neck: mk(G.cylS, M.skin),
    head: !customHead && mk(G.sph, M.skin),
    hair: !customHead && mk(G.sph, M.hair),
    eyeL: !customHead && mk(G.sph, M.eye),
    eyeR: !customHead && mk(G.sph, M.eye),
    shL: mk(G.sph, M.gi),
    shR: mk(G.sph, M.gi),
    uaL: mk(G.cyl, M.gi),
    uaR: mk(G.cyl, M.gi),
    elL: mk(G.sph, MAT.eL),
    elR: mk(G.sph, MAT.eR),
    faL: mk(G.cyl, M.gi),
    faR: mk(G.cyl, M.gi),
    wrL: mk(G.sph, M.skin),
    wrR: mk(G.sph, M.skin),
    handL: mk(G.box, MAT.hL),
    handR: mk(G.box, MAT.hR),
    thL: mk(G.sph, MAT.hL),
    thR: mk(G.sph, MAT.hR),
    hipL: mk(G.sph, M.gi),
    hipR: mk(G.sph, M.gi),
    thighL: mk(G.cyl, M.gi),
    thighR: mk(G.cyl, M.gi),
    kneeL: mk(G.sph, M.gi),
    kneeR: mk(G.sph, M.gi),
    shinL: mk(G.cyl, M.gi),
    shinR: mk(G.cyl, M.gi),
    ankL: mk(G.sph, M.skin),
    ankR: mk(G.sph, M.skin),
    footL: mk(G.box, MAT.fL),
    footR: mk(G.box, MAT.fR),
    toesL: mk(G.box, MAT.fL),
    toesR: mk(G.box, MAT.fR),
  };

  function drawHand(box, nub, h) {
    const wrist = h.palmDrop ? add(h.w, [0, -h.palmDrop, 0]) : h.w;
    const z = h.f,
      x = h.t,
      y = cross(z, x);
    if (h.open) {
      setM(box, add(wrist, mul(z, 0.085)), x, y, z, 0.085, 0.028, 0.19);
      ball(nub, add(add(wrist, mul(z, 0.05)), mul(x, 0.035)), 0.014);
    } else {
      // The folded knuckles sit off the wrist axis when the fist rests against the other sleeve.
      const grip = add(h.w, mul(x, h.gripInset || 0));
      setM(box, add(grip, mul(z, 0.05)), x, y, z, 0.088, 0.078, 0.1);
      ball(nub, add(add(grip, mul(z, 0.035)), mul(x, 0.05)), 0.022);
    }
  }
  function drawFoot(box, toes, f) {
    const z = f.d,
      y = f.u,
      x = cross(y, z);
    const sole = add(add(f.p, mul(y, -0.045)), [0, -(f.soleDrop || 0), 0]);
    const hinge = add(sole, mul(z, 0.13));
    const bend = -(f.toeLift ?? 0) * D2R;
    const toe = rotate(z, x, bend);
    setM(box, add(sole, mul(z, 0.0325)), x, y, z, 0.095, 0.06, 0.195);
    setM(toes, add(hinge, mul(toe, 0.0275)), x, rotate(y, x, bend), toe, 0.095, 0.06, 0.055);
  }

  function draw(j) {
    const fwdP = pelvicVector([0, 0, 1], j.yaw, j.pelvicTilt),
      fwdT = rotY([0, 0, 1], j.T);
    const p = j.pel,
      torsoUp = j.torsoUp || [0, 1, 0],
      torsoFront = j.torsoFront || (j.torsoUp ? nrm(ortho(fwdT, torsoUp)) : fwdT),
      torsoBase = add(p, [0, 0.032 * (j.floorStretch || 0), 0]),
      top = j.torsoUp
        ? add(torsoBase, mul(torsoUp, 0.27))
        : add(add(p, [0, 0.27, 0]), mul(j.lean, 0.45));
    seg(
      P3.abd,
      add(torsoBase, mul(torsoUp, -0.05)),
      top,
      0.155 * waist,
      j.torsoUp ? torsoFront : fwdP,
      0.105 * waist,
    );
    seg(
      P3.chest,
      add(top, mul(torsoUp, -0.03)),
      add(j.S, mul(torsoUp, 0.05)),
      0.19 * chest,
      torsoFront,
      0.115 * chest,
    );
    const pelvisUp = pelvicVector([0, 1, 0], j.yaw, j.pelvicTilt);
    const floorStretch = j.floorStretch || 0;
    seg(
      P3.pelv,
      add(p, mul(pelvisUp, -0.1 + 0.015 * floorStretch)),
      add(p, mul(pelvisUp, 0.06)),
      0.17 * hips,
      fwdP,
      0.115 * hips,
    );
    const bc = add(
      add(p, [0, 0.11 - 0.035 * floorStretch, 0]),
      mul(j.lean, 0.2 * (1 - floorStretch)),
    );
    seg(
      P3.belt,
      add(bc, [0, -0.028, 0]),
      add(bc, [0, 0.028, 0]),
      0.166 * waist,
      fwdP,
      0.12 * waist,
    );
    const kn = add(bc, mul(fwdP, 0.12 * waist)),
      [bx, by, bz] = basisY([0, 1, 0], fwdP);
    setM(P3.knot, kn, bx, by, bz, 0.075, 0.05, 0.03);
    const tailBasis = floorStretch
      ? basisY([0, 1 - floorStretch, -floorStretch], [0, 1, 0])
      : [bx, by, bz];
    setM(
      P3.tailA,
      add(add(kn, mul(tailBasis[1], -0.1)), mul(bx, 0.025)),
      ...tailBasis,
      0.035,
      0.16,
      0.012,
    );
    setM(
      P3.tailB,
      add(add(kn, mul(tailBasis[1], -0.1)), mul(bx, -0.03)),
      ...tailBasis,
      0.035,
      0.15,
      0.012,
    );
    const pitch = ((j.bow || 0) * Math.PI) / 180;
    const tiltHead = (vector) => {
      if (!pitch) return vector;
      const [x, y, z] = vector;
      return [
        x,
        y * Math.cos(pitch) - z * Math.sin(pitch),
        y * Math.sin(pitch) + z * Math.cos(pitch),
      ];
    };
    const hc = add(j.S, tiltHead([0, 0.205, 0])),
      hf = rotY(tiltHead([0, 0, 1]), j.head);
    seg(
      P3.neck,
      j.S,
      add(j.S, tiltHead([0, 0.13, 0])),
      0.048 * ((build?.female ? 0.84 : 1) + (chest - 1) * 0.55),
    );
    if (customHead) {
      customHead.position.set(...hc);
      customHead.rotation.set(pitch, j.head * D2R, 0, 'YXZ');
    } else {
      ball(P3.head, hc, 0.105);
      setM(
        P3.hair,
        add(hc, add(tiltHead([0, 0.022, 0]), mul(hf, -0.025))),
        ...basisY(tiltHead([0, 1, 0]), hf),
        0.109,
        0.1,
        0.109,
      );
      ball(P3.eyeL, add(hc, rotY(tiltHead([0.036, 0.015, 0.097]), j.head)), 0.012);
      ball(P3.eyeR, add(hc, rotY(tiltHead([-0.036, 0.015, 0.097]), j.head)), 0.012);
    }
    ball(P3.shL, j.shL, 0.062 * arms);
    ball(P3.shR, j.shR, 0.062 * arms);
    seg(P3.uaL, j.shL, j.elL, 0.052 * arms, fwdT);
    seg(P3.uaR, j.shR, j.elR, 0.052 * arms, fwdT);
    ball(P3.elL, j.elL, 0.045 * arms);
    ball(P3.elR, j.elR, 0.045 * arms);
    seg(P3.faL, j.elL, j.hL.w, 0.043 * arms, fwdT);
    seg(P3.faR, j.elR, j.hR.w, 0.043 * arms, fwdT);
    ball(P3.wrL, j.hL.w, 0.032);
    ball(P3.wrR, j.hR.w, 0.032);
    drawHand(P3.handL, P3.thL, palmFrame(j.hL, 'L'));
    drawHand(P3.handR, P3.thR, palmFrame(j.hR, 'R'));
    ball(P3.hipL, j.hipL, 0.085 * legs);
    ball(P3.hipR, j.hipR, 0.085 * legs);
    for (const side of ['L', 'R']) {
      const hip = j['hip' + side],
        knee = j['knee' + side],
        ankle = j['foot' + side].p;
      const thigh = sub(knee, hip),
        shin = sub(ankle, knee);
      const hinge = nrm(cross(thigh, shin));
      seg(P3['thigh' + side], hip, knee, 0.085 * legs, cross(thigh, hinge));
      ball(P3['knee' + side], knee, 0.066 * legs);
      seg(P3['shin' + side], knee, ankle, 0.064 * legs, cross(shin, hinge));
    }
    ball(P3.ankL, j.footL.p, 0.042);
    ball(P3.ankR, j.footR.p, 0.042);
    drawFoot(P3.footL, P3.toesL, j.footL);
    drawFoot(P3.footR, P3.toesR, j.footR);
  }

  return { draw, ball, seg, geometry: G, group: fig };
}
