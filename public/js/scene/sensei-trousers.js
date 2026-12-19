// Sweep the two cloth panels along curved thigh and shin paths. A section
// stays perpendicular to its path, even when the foot rolls or the knee
// crosses the centre line. The top section is sewn into the shared gusset.
export function prepareTrousers(THREE, mesh, settle) {
  const { geometry, skeleton } = mesh;
  const { position, normal, uv, skinIndex, skinWeight } = geometry.attributes;
  const { smoothstep, clamp, lerp } = THREE.MathUtils;
  const V = THREE.Vector3;
  const pelvis = skeleton.bones.findIndex((b) => b.name === 'pelvis');
  const toPelvis = new THREE.Matrix4();
  const bone = (name) => skeleton.bones.find((b) => b.name === name);
  const local = (node, out) => out.setFromMatrixPosition(node.matrixWorld).applyMatrix4(toPelvis);
  const morph = geometry.morphAttributes;
  const slots = mesh.morphTargetInfluences;
  const offset = new V(),
    tmp = new V(),
    point = new V();
  function correction(attributes, i) {
    offset.setScalar(0);
    for (let k = 0; k < attributes.length; k++)
      if (slots[k]) offset.addScaledVector(tmp.fromBufferAttribute(attributes[k], i), slots[k]);
    return offset;
  }
  // Work in the pelvis frame to avoid inverting nearly singular blended
  // bone transforms at full flexion. The original skeleton is untouched.
  const surface = new THREE.BufferGeometry();
  surface.setIndex(geometry.index);
  surface.setAttribute('position', position.clone());
  const posed = surface.attributes.position;
  position.setUsage(THREE.DynamicDrawUsage);
  normal.setUsage(THREE.DynamicDrawUsage);
  const waist = [];
  const { color } = geometry.attributes;
  const tint = color.array.slice();
  color.setUsage(THREE.DynamicDrawUsage);
  const relief = new Float32Array(position.count);
  const neighbours = Array.from({ length: position.count }, () => new Set());
  const ids = geometry.index.array;
  for (let i = 0; i < ids.length; i += 3)
    for (let k = 0; k < 3; k++) {
      neighbours[ids[i + k]].add(ids[i + ((k + 1) % 3)]);
      neighbours[ids[i + k]].add(ids[i + ((k + 2) % 3)]);
    }
  // Smooth compressed folds more than the outside seam, where
  // the cloth has space to form broader ridges.
  const fair = neighbours
    .map((set, i) => ({
      i,
      blend:
        0.69 *
        smoothstep(position.getY(i), 0.428, 0.601) *
        (1 - smoothstep(position.getY(i), 0.789, 0.88)) *
        (1 -
          0.72 *
            smoothstep(Math.cos(uv.getX(i) / (0.099 * 23)), 0.87, 1) *
            (1 - smoothstep(position.getY(i), 0.647, 0.757))),
      near: Array.from(set),
    }))
    .filter((p) => p.blend);

  // Keep the finer press lines in the surface normals after relaxing
  // the geometry. Estimate their slope along each of the sewn edges.
  const slope = new V(),
    edge = new V(),
    baseNormal = new V();
  function pressLines() {
    const normals = surface.attributes.normal;
    for (const { i, near, blend } of fair) {
      point.fromBufferAttribute(posed, i);
      baseNormal.fromBufferAttribute(normals, i);
      slope.setScalar(0);
      for (const k of near) {
        edge.fromBufferAttribute(posed, k).sub(point);
        slope.addScaledVector(edge, (relief[i] - relief[k]) / (edge.lengthSq() + 0.00014));
      }
      slope.addScaledVector(baseNormal, -slope.dot(baseNormal));
      baseNormal.addScaledVector(slope, (blend * 1.9) / near.length).normalize();
      normals.setXYZ(i, baseNormal.x, baseNormal.y, baseNormal.z);
    }
  }
  const sides = [1, -1].map((sign) => {
    const suffix = sign > 0 ? '_l' : '_r';
    const rows = new Map();
    const rest = (name) =>
      new V().setFromMatrixPosition(
        skeleton.boneInverses[skeleton.bones.indexOf(bone(name + suffix))].clone().invert(),
      );
    const hip = rest('thigh'),
      knee = rest('calf'),
      ankle = rest('foot');
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i),
        z = position.getZ(i);
      if ((x < 0 ? -1 : 1) !== sign) continue;
      // The unwrapped pattern repeats 23 times per metre. The facing
      // turns up inside the ankle, so use its height, not its UV length.
      const level = (1 - uv.getY(i)) / 23;
      const h = level < 0.118 ? y : level;
      if (h >= 0.79499) {
        waist.push({ i, x, y: h, z });
        continue;
      }
      const key = uv.getY(i);
      if (!rows.has(key)) rows.set(key, { h, points: [] });
      const center =
        h < knee.y
          ? knee.clone().lerp(ankle, (h - knee.y) / (ankle.y - knee.y))
          : knee.clone().lerp(hip, (h - knee.y) / (hip.y - knee.y));
      const a = uv.getX(i) / (0.099 * 23);
      const c = Math.cos(a),
        q = Math.sin(a);
      rows.get(key).points.push({ i, c, q, dx: x - center.x, dz: z - center.z, dy: y - h, x, z });
    }
    return {
      sign,
      travel: [{}, {}, {}],
      lag: new V(),
      rows: [...rows.values()],
      calf: bone('calf' + suffix),
      foot: bone('foot' + suffix),
      hip: new V(sign * 0.1, 0.94, 0.003),
      knee: new V(),
      ankle: new V(),
      hand: bone('hand' + suffix),
      elbow: bone('lowerarm' + suffix),
      start: new V(),
      axis: new V(),
    };
  });
  for (let i = 0; i < position.count; i++) {
    skinIndex.setXYZW(i, pelvis, 0, 0, 0);
    skinWeight.setXYZW(i, 1, 0, 0, 0);
  }
  const center = new V(),
    thigh = new V(),
    shin = new V(),
    forward = new V(),
    hinge = new V(),
    inside = new V(),
    pivot = new V(),
    turn = new V();
  const down = new V(0, -1, 0),
    rotation = new THREE.Quaternion(),
    swing = new THREE.Quaternion(),
    radial = new V(),
    tangent = new V();
  const bisect = new V(),
    near = new V(),
    inner = new V(),
    pressure = new V();
  function crease(t) {
    return Math.exp(-t * t) - 0.85 * Math.exp(-((t - 1.28) ** 2) * 1.76);
  }
  const gravity = new V(),
    billow = new V();
  function panel(side, top, highLeg, dt) {
    const { sign, rows, knee, ankle } = side;
    // A kick carries the cuff along for a few frames after the strike.
    const { lag, travel } = side;
    for (let i = 0; i < 3; i++) {
      const v = ankle.getComponent(i);
      lag.setComponent(i, settle(travel[i], v, dt) - v);
    }
    lag.multiplyScalar(1 / Math.sqrt(0.13 * 0.13 + lag.lengthSq()));
    const hipX = sign * 0.1;
    const hipZ = 0.003;
    const r = 0.113;
    // Lay the leg out below the obi first. Lift the free part of the leg
    // beyond the jacket, so the turn stays rounded at a high chamber.
    const raised = smoothstep(knee.y, 0.683, 1.08);
    const lift = Math.max(0, knee.y - 0.99) * 0.42;
    knee.y -= lift;
    ankle.y -= lift;
    forward.set(knee.x - hipX, 0, knee.z - hipZ);
    const reach = forward.length();
    forward.normalize();
    const x = reach - r,
      y = knee.y - top;
    const bend = Math.max(
      0,
      Math.atan2(y, x) + Math.asin(clamp(r / Math.sqrt(x * x + y * y), 0, 1)) + Math.PI / 2,
    );
    hinge.crossVectors(down, forward).normalize();
    swing.setFromAxisAngle(hinge, bend);
    thigh.copy(down).applyQuaternion(swing);
    shin.subVectors(ankle, knee);
    const length = shin.length();
    shin.normalize();
    const flex = thigh.angleTo(shin);
    bisect.addVectors(thigh, shin).normalize();
    turn.crossVectors(thigh, shin).normalize();
    inside.crossVectors(turn, thigh);
    const straight = Math.sqrt(Math.max(0.0001, x * x + y * y - r * r));
    const tan = Math.tan(flex * 0.5);
    const cut = Math.min(straight * 0.88, length * 0.62, 0.117 * tan);
    const radius = tan > 1e-6 ? cut / tan : 0.117;
    const arc = r * bend;
    const start = arc + straight - cut;
    const mid = start + flex * radius * 0.5;
    const end = start + flex * radius;
    const bottom = end + length - cut;
    pivot.copy(knee).addScaledVector(thigh, -cut).addScaledVector(inside, radius);
    inner.copy(inside).applyQuaternion(swing.invert());
    swing.invert();
    for (const { h, points } of rows) {
      const dist =
        h > 0.522
          ? (mid * (0.795 - h)) / (0.795 - 0.522)
          : mid + ((bottom - mid) * (0.522 - h)) / (0.522 - 0.073);
      if (dist < arc) {
        const phi = dist / r;
        rotation.setFromAxisAngle(hinge, phi);
        center
          .set(hipX, top - r * Math.sin(phi), hipZ)
          .addScaledVector(forward, r * (1 - Math.cos(phi)));
      } else if (dist < start) {
        rotation.copy(swing);
        center.copy(knee).addScaledVector(thigh, dist - start - cut);
      } else if (dist < end) {
        rotation.setFromAxisAngle(turn, (dist - start) / radius);
        center.copy(inside).applyQuaternion(rotation).multiplyScalar(-radius).add(pivot);
        rotation.multiply(swing);
      } else {
        rotation.setFromAxisAngle(turn, flex).multiply(swing);
        center.copy(ankle).addScaledVector(shin, dist - bottom);
      }
      tangent.copy(down).applyQuaternion(rotation);
      const saddle = smoothstep(h, 0.677, 0.795);
      const crush = smoothstep(dist, start - 0.09, start) * (1 - smoothstep(dist, end, end + 0.09));
      const limit = lerp(0.18, 0.88 * radius, crush);
      const cuff = 1 - smoothstep(h, 0.15, 0.25);
      const loose = 1 - smoothstep(h, 0.196, 0.48);
      const bendFold = smoothstep(flex, 0.21, 1.9);
      const move = lag.dot(tangent);
      const hang = gravity.dot(tangent);
      billow
        .copy(gravity)
        .addScaledVector(tangent, -hang)
        .multiplyScalar(0.012)
        .addScaledVector(lag, 0.015)
        .addScaledVector(tangent, -0.008 * move)
        .multiplyScalar(loose);
      for (const { i, dx, dz, dy, x, z, c, q } of points) {
        correction(morph.position, i);
        radial.set(
          lerp(dx, x * 0.806 - hipX, saddle) + offset.x * 0.7,
          0,
          lerp(dz, (z - hipZ) * 0.82, saddle) + offset.z * 0.7,
        );
        // The grain gathers in diagonal fans below the kneecap and
        // tension lines run back to the inside seam as the hip opens.
        const slack = smoothstep(h, 0.142, 0.25) * (1 - smoothstep(h, 0.68, 0.753));
        if (slack) {
          const drift = 0.016 * move + 0.009 * hang;
          const along = h + drift * loose;
          const wedge = 0.5 + 0.5 * (q * bendFold + 0.52 * c * (1 - bendFold));
          const folds =
            0.68 *
            smoothstep(c, -0.98, -0.28) *
            ((0.003 + 0.006 * bendFold) * crease((along - 0.366 + 0.047 * c - 0.034 * q) / 0.026) +
              (0.005 + 0.009 * wedge) *
                crease((along - 0.448 - 0.058 * c + 0.021 * q - 0.026 * bendFold) / 0.022) +
              (0.006 + 0.009 * wedge) *
                crease((along - 0.53 + 0.047 * c + 0.044 * q + 0.02 * bendFold) / 0.022) +
              (0.007 + 0.006 * raised) *
                crease((h - 0.591 - 0.043 * c + 0.061 * q + 0.018 * raised) / 0.021) +
              (0.009 + 0.007 * raised) *
                crease((h - 0.665 - 0.059 * c - 0.027 * q - 0.009 * move) / 0.025) +
              0.004 * crease((along - 0.26 - 0.065 * q - 0.03 * c) / 0.025));
          relief[i] = slack * folds;
          radial.x += sign * c * slack * folds;
          radial.z -= q * slack * folds;
        }
        const upper = radial.dot(forward);
        const hipLimit = 0.103 + 0.06 * smoothstep(dist, arc, arc + 0.086);
        if (upper > hipLimit) radial.addScaledVector(forward, hipLimit - upper);
        const inward = radial.dot(inner);
        if (inward > limit) radial.addScaledVector(inner, limit - inward);
        radial.applyQuaternion(rotation);
        point
          .copy(center)
          .add(radial)
          .addScaledVector(tangent, -dy * cuff)
          .add(billow);

        point.y += lift * smoothstep(dist, 0.115, 0.47);
        // Keep both panels of the bent knee on their own side of its
        // bisecting plane, even as the heel pulls back to the seat.
        const layer = dist < start ? -1 : dist > end ? 1 : 0;
        if (layer && flex > 1.2) {
          const gap = layer * tmp.subVectors(point, knee).dot(bisect);
          const move = 0.5 * (0.004 - gap + Math.sqrt((0.004 - gap) ** 2 + 0.000025));
          point.addScaledVector(
            bisect,
            layer * move * smoothstep(flex, 1.2, 1.7) * smoothstep(0.795 - h, 0, 0.065),
          );
        }
        // Ease the front under the jacket without making a flat shelf.
        const d = Math.hypot(point.x, point.z);
        const rise = raised * smoothstep(d, 0.017, 0.26) * (1 - smoothstep(d, 0.26, 0.464));
        point.y += rise * 0.096 * (1 - smoothstep(dist, mid - 0.093, mid + 0.059));
        const height =
          0.91 + 0.034 * smoothstep(d, 0.098, 0.189) + 0.354 * smoothstep(d, 0.214, 0.386);
        const overshoot = point.y - height;
        if (overshoot > -0.04 && dist < mid + 0.19)
          point.y -=
            0.48 *
            (overshoot + Math.sqrt(overshoot * overshoot + 0.00023)) *
            (1 - smoothstep(dist, mid + 0.06, mid + 0.19));
        // Keep the two inside seams separated near the saddle.
        if (Math.abs(point.z) < 0.29 && sign * point.x < 0.036 && h > 0.24) {
          const a = sign * point.x;
          const gap = 0.036 * Math.exp((a - 0.036) / 0.036);
          point.x +=
            sign *
            (gap - a) *
            (1 - smoothstep(Math.abs(point.z), 0.128, 0.285)) *
            smoothstep(0.795 - h, 0, 0.04) *
            smoothstep(h, 0.26, 0.56) *
            smoothstep(point.y, 0.46, 0.74);
        }
        // The heel passes close behind the seat in a back kick.
        if (h < 0.416 && point.y > 0.56) {
          const t = smoothstep(point.y, 0.56, 0.81);
          const z = -point.z;
          const clearance = 0.136 - z;
          const move = 0.5 * (clearance + Math.sqrt(clearance * clearance + 0.00008));
          point.z -=
            t * move * smoothstep(-ankle.z, 0.063, 0.17) * 0.81 * (1 - smoothstep(h, 0.31, 0.416));
        }
        // A forearm can meet the shin in a cross-body kick. Press
        // the adjacent cloth together in one direction, so the two
        // sides of the trouser cuff stay on the same side of the arm.
        if (highLeg && center.y > 0.54)
          for (const arm of sides) {
            const t = clamp(near.subVectors(point, arm.start).dot(arm.axis), 0.085, 0.211);
            const length = near.addScaledVector(arm.axis, -t).length();
            if (length < 0.19) {
              pressure.set(sign * 0.74, -1, 0);
              pressure.addScaledVector(arm.axis, -pressure.dot(arm.axis)).normalize();
              const projection = near.dot(pressure);
              const sideDist = Math.sqrt(Math.max(0, length * length - projection * projection));
              const depth = 0.081 - projection;
              if (depth > 0)
                point.addScaledVector(
                  pressure,
                  0.9 *
                    depth *
                    (1 - smoothstep(sideDist, 0.025, 0.134)) *
                    smoothstep(projection, -0.17, -0.095),
                );
            }
          }
        posed.setXYZ(i, point.x, point.y, point.z);
      }
    }
  }
  // At a closed stance the two cuffs share the same height. A turn
  // can also put one cuff against the opposite knee. Compress each panel
  // toward its own leg on the bisector of the two closest bone segments.
  const own = new V(),
    opposite = new V(),
    axis = new V(),
    candidate = new V();
  function project(p, knee, end, target) {
    axis.subVectors(end, knee);
    const t = clamp(tmp.subVectors(p, knee).dot(axis) / axis.lengthSq(), 0, 1);
    target.copy(knee).addScaledVector(axis, t);
  }
  function closestLeg(p, side, result) {
    const { hip, knee, ankle } = side;
    project(p, knee, ankle, result);
    project(p, knee, hip, candidate);
    if (candidate.distanceToSquared(p) < result.distanceToSquared(p)) result.copy(candidate);
  }
  function separateLegs(side, other) {
    for (const { h, points } of side.rows) {
      if (h >= 0.73) continue;
      for (const { i } of points) {
        point.fromBufferAttribute(posed, i);
        closestLeg(point, other, opposite);
        if (point.distanceToSquared(opposite) > 0.15 ** 2) continue;
        closestLeg(point, side, own);
        axis.subVectors(own, opposite);
        const span = axis.length();
        if (span < 1e-6) continue;
        axis.multiplyScalar(1 / span);
        const depth = tmp.subVectors(point, own).dot(axis) + span / 2;
        if (depth >= 0.025) continue;
        const gap = 0.003 + 0.022 * Math.exp((depth - 0.025) / 0.022);
        point.addScaledVector(axis, (gap - depth) * (1 - smoothstep(h, 0.61, 0.73)));
        posed.setXYZ(i, point.x, point.y, point.z);
      }
    }
  }
  return (contact, highLeg, dt) => {
    toPelvis
      .multiplyMatrices(skeleton.bones[pelvis].matrixWorld, skeleton.boneInverses[pelvis])
      .invert();
    let rise = 0;
    for (const s of sides) {
      local(s.calf, s.knee);
      local(s.foot, s.ankle);
      if (highLeg) {
        local(s.elbow, s.start);
        local(s.hand, s.axis).sub(s.start).normalize();
      }
      rise = Math.max(rise, smoothstep(s.knee.y, 0.5, 0.88));
    }
    const top = lerp(0.82, 0.942, rise);
    for (const { i, x, y, z } of waist) {
      const t = clamp((y - 0.795) / 0.217, 0, 1);
      posed.setXYZ(
        i,
        x * lerp(0.806, 1, t),
        lerp(top, 1.012, t),
        0.003 + (z - 0.003) * lerp(0.82, 1, t),
      );
    }
    gravity.set(0, -1, 0).transformDirection(toPelvis);
    for (const s of sides) panel(s, top, highLeg, dt);
    for (let n = 0; n < 6; n++)
      for (const { i, blend, near } of fair) {
        point.setScalar(0);
        for (const k of near) point.add(tmp.fromBufferAttribute(posed, k));
        point
          .multiplyScalar(blend / near.length)
          .addScaledVector(tmp.fromBufferAttribute(posed, i), 1 - blend);
        posed.setXYZ(i, point.x, point.y, point.z);
      }
    separateLegs(sides[0], sides[1]);
    separateLegs(sides[1], sides[0]);
    surface.computeVertexNormals();
    pressLines();
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(posed, i);
      contact(point.x, point.y, point.z);
      point.sub(correction(morph.position, i));
      position.setXYZ(i, point.x, point.y, point.z);
      point.fromBufferAttribute(surface.attributes.normal, i).sub(correction(morph.normal, i));
      normal.setXYZ(i, point.x, point.y, point.z);
    }
    // A folded valley loses some of the diffuse skylight. Use the
    // current creases, so the shade travels with the moving cotton.
    for (let i = 0; i < position.count; i++) {
      const r = Math.hypot(posed.getX(i), posed.getZ(i));
      const shadow = smoothstep(posed.getY(i), 0.717, 0.87) * (1 - smoothstep(r, 0.165, 0.266));
      const shade = 1 - clamp(-relief[i] * 11, 0, 0.17) - 0.16 * shadow;
      for (let j = 4 * i; j < 4 * i + 3; j++) color.array[j] = tint[j] * shade;
    }
    color.needsUpdate = position.needsUpdate = normal.needsUpdate = true;
  };
}
