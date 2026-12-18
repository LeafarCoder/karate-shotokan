// The knot sits in the waist wrap. Each woven tail follows an independent
// curve in the knot's tangent frame, over the moving gi and kicking leg.
export function prepareBelt(THREE, root) {
  const { smoothstep, clamp } = THREE.MathUtils;
  const knots = [],
    tails = [],
    hem = [];
  let jacket,
    samples,
    count = 0;
  // q is the diagonal distance down and out from the knot. The other
  // diagonal h (up and out) measures clearance over the fabric.
  const step = 0.006,
    bins = 77,
    y0 = 1.023;
  const x = new Float32Array(bins),
    h = new Float32Array(bins),
    arc = new Float32Array(bins);
  const path = Array.from({ length: bins }, () => new THREE.Vector3());
  const gravity = new THREE.Vector3(),
    tangent = new THREE.Vector3(),
    across = new THREE.Vector3(),
    point = new THREE.Vector3(),
    outward = new THREE.Vector3();
  root.traverse((mesh) => {
    if (!mesh.isSkinnedMesh) return;
    const { geometry, userData } = mesh;
    const { position, normal, uv, _cut: cut } = geometry.attributes;
    if (userData.hemAnchor) {
      jacket = position;
      for (let i = 0; i < position.count; i++)
        if (cut.getX(i) === 0 && cut.getZ(i) > 0) hem.push(i);
    }
    if (mesh.morphTargetDictionary?.hip_l !== undefined)
      samples = new Float32Array(3 * position.count);
    if (!userData.obiKnot && !userData.obiSide) return;
    position.setUsage(THREE.DynamicDrawUsage);
    normal.setUsage(THREE.DynamicDrawUsage);
    if (userData.obiKnot)
      knots.push({ position, normal, bind: position.array.slice(), normals: normal.array.slice() });
    else {
      // Pattern UVs identify each weft even after glTF vertex reordering.
      const rows = new Map();
      for (let i = 0; i < position.count; i++) {
        const key = uv.getY(i);
        if (!rows.has(key)) rows.set(key, []);
        // Blender uses 23 texture repeats per metre on 44 mm tape.
        const u = uv.getX(i) / (23 * 0.022);
        rows.get(key).push({
          i,
          width: u * 0.022,
          edge: 0.00045 * (Math.round((u + 1) * 12) % 2) - 0.0035 * u ** 14,
        });
      }
      tails.push({
        geometry,
        position,
        rows: [...rows].sort(([a], [b]) => b - a).map(([, row]) => row),
        sign: userData.obiSide === 'L' ? 1 : -1,
        previous: new Float32Array(bins),
      });
    }
  });
  function contact(x, y, z) {
    if (y < 0.65 || z < 0.035) return;
    samples[count++] = x;
    samples[count++] = y;
    samples[count++] = z;
  }
  let cx,
    cz,
    c,
    s,
    turn = 0,
    bias = 0,
    swing = 0,
    velocity = 0;
  const forward = new THREE.Vector3(),
    lag = new THREE.Vector3(),
    rotation = new THREE.Quaternion();
  // Project nearby samples into the diagonal profile of this tail.
  // Reserve its width and a small margin around the turned edges,
  // then fade the influence of cloth off to either side.
  function support(px, py, pz) {
    const u = (px - cx) * c - (pz - cz) * s;
    const v = (px - cx) * s + (pz - cz) * c;
    const i = Math.round((v + y0 - py) / step);
    if (i < 1 || i >= bins) return;
    const gap = Math.max(0, Math.abs(x[i] - u) - 0.029);
    if (gap > 0.035) return;
    h[i] = Math.max(h[i], v + py - y0 + 0.02 - 150 * gap * gap);
  }
  function drape(tail, dt) {
    const { sign, previous, rows, geometry, position } = tail;
    // Resolve world gravity in the belt's local frame.
    const drift = clamp(gravity.x * c - gravity.z * s, -0.3, 0.3);
    const slope = clamp(gravity.z * c + gravity.x * s, -0.2, 0.1);
    h.fill(-1);
    h[0] = 0;
    for (let i = 0; i < bins; i++) {
      const q = i * step,
        t = Math.min(1, q / 0.29);
      const ease = 1 - Math.exp(-q / 0.058);
      x[i] =
        sign * (0.017 + 0.035 * ease - 0.009 * t * t) +
        drift * q * 0.5 +
        0.005 * Math.sin(t * 5.2) +
        bias * ease +
        swing * (0.86 + 0.14 * sign) * t * t;
    }
    for (let i = 0; i < count; i += 3) support(samples[i], samples[i + 1], samples[i + 2]);
    for (const i of hem) support(jacket.getX(i), jacket.getY(i), jacket.getZ(i));
    // Estimate a hanging span from each contact to the next. Longer
    // unsupported spans sag further. The cloth rises immediately on
    // contact but settles gradually after the thigh moves away.
    const retain = tail.ready && dt > 0 && dt < 0.09 ? Math.exp(-dt * 17) : 0;
    for (let i = 1; i < bins; i++) {
      let rise = step * (-1 + 2 * slope - 0.17 * smoothstep(i * step, 0.18, 0.35));
      for (let j = i; j < bins; j++)
        rise = Math.max(
          rise,
          (h[j] - h[i - 1]) / (j + 1 - i) - Math.min(0.0033, 0.000082 * (j - i)),
        );
      h[i] = h[i - 1] + Math.min(rise, step * 1.35);
      previous[i] = Math.max(h[i], h[i] + retain * (previous[i] - h[i]));
    }
    tail.ready = true;
    // Round the contact points, then sample the curve by arc length so
    // lifting a knee does not stretch the weave or the embroidered tips.
    for (let i = 0; i < bins; i++) {
      const span = Math.min(i, bins - 1 - i, 6);
      let value = 0;
      for (let j = i - span; j <= i + span; j++) value += previous[j];
      value /= 2 * span + 1;
      const t = Math.min(1, (i * step) / 0.34);
      value += 0.023 * Math.sin(Math.PI * t) + 0.004 * sign * Math.sin(Math.PI * 2 * t);
      const p = path[i].set(x[i], (value - i * step) * 0.5, (value + i * step) * 0.5);
      if (i) arc[i] = arc[i - 1] + p.distanceTo(path[i - 1]);
    }
    let j = 1;
    for (let k = 0; k < rows.length; k++) {
      const t = k / (rows.length - 1),
        length = (0.26 + 0.018 * sign) * t;
      while (j < bins - 1 && arc[j] < length) j++;
      const f = (length - arc[j - 1]) / (arc[j] - arc[j - 1]);
      point.lerpVectors(path[j - 1], path[j], f);
      tangent.subVectors(path[Math.min(j + 1, bins - 1)], path[Math.max(0, j - 2)]).normalize();
      across
        .set(1, 0, 0)
        .addScaledVector(tangent, -tangent.x)
        .normalize()
        .applyAxisAngle(
          tangent,
          sign *
            (0.61 * Math.cos(4.3 * t) -
              0.19 * Math.sin(6 * t) +
              0.24 * sign * Math.sin(4 * t) +
              0.4 * t * t +
              4 * swing * t),
        );
      outward.crossVectors(tangent, across);
      for (const { i, width, edge } of rows[k]) {
        const u = point.x + width * across.x + edge * outward.x;
        const v = point.z + width * across.z + edge * outward.z;
        position.setXYZ(
          i,
          cx + c * u + s * v,
          y0 + point.y + width * across.y + edge * outward.y,
          cz - s * u + c * v,
        );
      }
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  // Only a knee raised in front can carry the knot around the waist.
  // A leg crossing the centre line pushes it further than a side kick.
  function pressure(dir, sign) {
    const flex = smoothstep(dir.y, -0.3, 0.41);
    return (
      (0.48 +
        0.27 * flex +
        0.06 * smoothstep(sign * dir.x, 0.025, 0.32) -
        0.36 * flex * smoothstep(-sign * dir.x, 0.19, 0.77)) *
      smoothstep(dir.z, 0.3, 0.8) *
      smoothstep(dir.y, -0.96, -0.31)
    );
  }
  function draw(legs, inverse, dt) {
    gravity.set(0, -1, 0).applyQuaternion(inverse);
    const pressureL = pressure(legs.L, -1),
      pressureR = pressure(legs.R, 1);
    const lift = smoothstep(Math.max(legs.L.y, legs.R.y), -0.25, 0.25);
    const push = pressureR - pressureL;
    // Let the knot follow a turn with some friction. When a knee
    // crosses the centre line, move clear before the next draw.
    const goal = push * (0.6 + 0.28 * lift);
    const crossed = push > 0 ? legs.R.x : -legs.L.x;
    const follow =
      dt > 0 && dt < 0.09 && forward.lengthSq()
        ? 1 - Math.exp(-dt * 21) * (1 - lift * smoothstep(crossed, 0.02, 0.25))
        : 1;
    turn += (goal - turn) * follow;
    bias += (0.091 * push * (1 - 0.18 * lift) - bias) * follow;
    // A turn leaves the tips trailing the pelvis. Reset their inertia
    // on seeks and long frames. Both tips stay sewn into the knot.
    if (dt > 0 && dt < 0.09 && forward.lengthSq()) {
      const angular = lag.copy(forward).applyQuaternion(inverse).x;
      velocity =
        (velocity + (clamp(angular / dt, -6, 6) * 1.5 - 145 * swing) * dt) * Math.exp(-dt * 12);
      swing = clamp(swing + dt * velocity, -0.035, 0.035);
    } else swing = velocity = 0;
    forward.set(0, 0, 1).applyQuaternion(rotation.copy(inverse).invert());
    // Run the knot along the outer elliptical wrap of the authored
    // belt. Its back stays in contact with the wrap throughout a turn.
    const yaw = Math.atan2(0.148 * Math.sin(turn), 0.192 * Math.cos(turn));
    s = Math.sin(yaw);
    c = Math.cos(yaw);
    cx = 0.192 * Math.sin(turn) + s * 0.025;
    cz = 0.01 + 0.148 * Math.cos(turn) + c * 0.025;
    for (const { position, normal, bind, normals } of knots) {
      for (let i = 0; i < bind.length; i += 3) {
        const x = bind[i],
          z = bind[i + 2] - 0.182;
        position.array[i] = cx + c * x + s * z;
        position.array[i + 2] = cz - s * x + c * z;
        normal.array[i] = c * normals[i] + s * normals[i + 2];
        normal.array[i + 2] = c * normals[i + 2] - s * normals[i];
      }
      position.needsUpdate = normal.needsUpdate = true;
    }
    for (const tail of tails) drape(tail, dt);
    count = 0;
  }
  // Show the same hang in the bind-pose preview before the first draw.
  const down = new THREE.Vector3(0, -1, 0);
  draw({ L: down, R: down }, rotation, 0);
  forward.setScalar(0);
  for (const tail of tails) tail.ready = false;
  return { contact, draw };
}
