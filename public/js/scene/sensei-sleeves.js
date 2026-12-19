// The Blender pattern stores the row, column and cloth radius on each
// vertex. Sweep those sections around a rounded elbow, carrying the seam
// around the bend without twisting the cuff when the wrist turns.
export function prepareSleeves(THREE, mesh, settle) {
  const { geometry, skeleton } = mesh;
  const { position, normal, color, skinIndex, skinWeight, _cut: cut } = geometry.attributes;
  const bind = position.array.slice();
  const tint = color.array.slice();
  color.setUsage(THREE.DynamicDrawUsage);
  const bell = (x) => Math.exp(-x * x);
  function tuck(x) {
    return bell(x) - 0.76 * bell((x - 1.42) * 1.32);
  }
  const weights = mesh.morphTargetInfluences;
  const morph = geometry.morphAttributes;
  const matrices = skeleton.bones.map(() => new THREE.Matrix4());
  const { smoothstep, clamp } = THREE.MathUtils;
  const V = THREE.Vector3;
  const offset = new V(),
    v = new V(),
    n = new V(),
    surface = new V(),
    across = new V(),
    along = new V();
  const work = new THREE.Matrix4();
  function skin(i, mat) {
    mat.elements.fill(0);
    for (let k = i * 4; k < i * 4 + 4; k++) {
      const weight = skinWeight.array[k];
      if (!weight) continue;
      const bone = matrices[skinIndex.array[k]].elements;
      for (let j = 0; j < 16; j++) mat.elements[j] += weight * bone[j];
    }
    return mat;
  }
  function correction(attributes, i) {
    offset.set(0, 0, 0);
    for (let j = 0; j < attributes.length; j++)
      if (weights[j]) offset.addScaledVector(v.fromBufferAttribute(attributes[j], i), weights[j]);
    return offset;
  }
  function pattern(sign) {
    // The sign of the first component selects the arm, while its
    // magnitude is the row index plus one. Row zero is the armhole.
    const rows = [];
    for (let i = 0; i < cut.count; i++) {
      const j = sign * cut.getX(i) - 1;
      if (j < 0) continue;
      const k = cut.getY(i);
      if (!rows[j]) rows[j] = { points: [], inverse: new THREE.Matrix4() };
      rows[j].points[k] = { i, r: cut.getZ(i), p: new V(), relief: new V() };
    }
    const ribs = [];
    for (let i = 0; i < position.count; i++) {
      const x = sign * bind[i * 3],
        y = bind[3 * i + 1];
      if (cut.getX(i) || y < 1.064 || y > 1.35 || x < 0.116) continue;
      const ease =
        smoothstep(y, 1.064, 1.13) * (1 - smoothstep(y, 1.27, 1.35)) * smoothstep(x, 0.116, 0.159);
      ribs.push({ i, ease });
    }
    const columns = rows[0].points.map((_, k) => {
      const angle = (Math.PI * 2 * k) / rows[0].points.length;
      return { angle, cos: Math.cos(angle), sin: Math.sin(angle), radial: new V() };
    });
    const bone = (name) =>
      skeleton.bones.find((b) => b.name === name + '_' + (sign > 0 ? 'l' : 'r'));
    const shoulder = bone('upperarm'),
      elbow = bone('lowerarm'),
      wrist = bone('hand');
    const opposite = (name) =>
      skeleton.bones.find((b) => b.name === name + '_' + (sign > 0 ? 'r' : 'l'));
    const oppositeElbow = opposite('lowerarm'),
      oppositeHand = opposite('hand'),
      oppositeThumb = opposite('thumb_03'),
      oppositeKnuckle = opposite('thumb_02'),
      oppositeIndex = opposite('index_03'),
      oppositePinky = opposite('pinky_03');
    const thumb = new V(),
      thumbJoint = new V(),
      index = new V(),
      pinky = new V();
    const other = new V(),
      hand = new V(),
      reachAxis = new V();
    const start = new V(),
      joint = new V(),
      end = new V(),
      u = new V(),
      f = new V(),
      hinge = new V(),
      inward = new V();
    const up = new V(),
      bisect = new V(),
      origin = new V(),
      worldFront = new V(),
      out = new V(),
      down = new V(),
      front = new V(),
      rotation = new THREE.Quaternion();
    const root = new V(),
      tangent = new V(),
      radial = new V(),
      delta = new V();
    const arcStart = 18,
      arcEnd = 31;
    // Distances from the elbow along the cuff, returning up the lining.
    const cuff = [
      0.179, 0.181, 0.183, 0.186, 0.19, 0.194, 0.197, 0.199, 0.2, 0.199, 0.197, 0.194, 0.191, 0.188,
      0.185, 0.182, 0.179,
    ];
    const gravity = new V(),
      lag = new V(),
      control = new V();
    // Approximate acceleration with the second difference of two
    // critically damped tracks. The first lags the arm, the second
    // follows the first. The cloth catches up as a punch comes to rest.
    // Both snap to the target on a seek.
    function inertia() {
      const first = [{}, {}, {}],
        second = [{}, {}, {}];
      const result = new V();
      return (target, dt) => {
        for (let i = 0; i < 3; i++) {
          const x = target.getComponent(i);
          const y = settle(first[i], x, dt);
          const z = settle(second[i], y, dt);
          result.setComponent(i, y - x + 0.76 * (y - z));
        }
        // About 12 cm of travel on a ballistic strike saturates the fabric.
        return result.multiplyScalar(1 / Math.sqrt(0.12 ** 2 + result.lengthSq()));
      };
    }
    const followElbow = inertia(),
      followWrist = inertia();
    const drag = new V(),
      billow = new V();
    const travel = {},
      extension = {};
    const seam = rows[0].points;
    // The exported cut records the same rows on both arms. Rows 1–17
    // run to the elbow, 18–31 turn the corner, and 41–57 form the cuff.
    const ringMap = new Map(seam.map((point) => [point.i, point]));
    for (const point of seam) {
      point.neighbours = new Set();
      point.normal = new V();
    }
    const indices = geometry.index.array;
    for (let i = 0; i < indices.length; i += 3) {
      for (let j = 0; j < 3; j++) {
        const point = ringMap.get(indices[i + j]);
        if (!point) continue;
        for (let q = 0; q < 3; q++) {
          const idx = indices[i + q];
          if (!cut.getX(idx)) point.neighbours.add(idx);
        }
      }
    }
    function surfaceNormal(j, k) {
      const points = rows[j].points;
      across.subVectors(
        points[(k + 1) % points.length].p,
        points[(k + points.length - 1) % points.length].p,
      );
      along.subVectors(rows[Math.min(rows.length - 1, j + 1)].points[k].p, rows[j - 1].points[k].p);
      return n.crossVectors(along, across).normalize().multiplyScalar(sign);
    }
    function compressRibs() {
      // A chambered forearm presses the side of the jacket inward. Give
      // at the ribs, leaving the lapel, chest patch and waist anchored.
      for (const { i, ease } of ribs) {
        delta
          .fromArray(bind, 3 * i)
          .add(correction(morph.position, i))
          .applyMatrix4(skin(i, work))
          .sub(joint);
        const t = clamp(delta.dot(f), 0.09, 0.21);
        const distance = delta.addScaledVector(f, -t).length();
        const depth = Math.max(0, 0.058 - distance);
        const compression = (ease * depth * depth) / (depth + 0.008);
        const x = bind[3 * i],
          z = bind[3 * i + 2];
        const shrink = 1 - compression / Math.sqrt(x * x + z * z);
        position.setXYZ(i, x * shrink, bind[3 * i + 1], z * shrink);
      }
    }
    function smoothCap() {
      // Fair the cap in both directions while keeping the sewn edge fixed.
      for (let iter = 0; iter < 15; iter++) {
        for (let j = 1; j <= 17; j++)
          for (let k = 0; k < columns.length; k++) {
            const points = rows[j].points;
            const p = points[k].p;
            surface
              .copy(points[(k + 1) % points.length].p)
              .add(points[(k + points.length - 1) % points.length].p)
              .add(rows[j + 1].points[k].p)
              .add(rows[j - 1].points[k].p)
              .multiplyScalar(0.25);
            p.lerp(surface, 0.63 * (1 - smoothstep(j, 11, 18)));
          }
      }
      // Leave five millimetres of ease at the armhole.
      for (let j = 1; j < 6; j++)
        for (let k = 0; k < columns.length; k++)
          rows[j].points[k].p.addScaledVector(out, 0.005 * (1 - smoothstep(j, 1, 6)));
    }
    function gatherSleeve(pull, raise, bend) {
      // The eased surface gives a stable, untwisted base. Restore excess
      // cloth after smoothing, where a section is narrower than its cut.
      const slide = drag.dot(u);
      const crosswise = drag.dot(front),
        vertical = drag.dot(down);
      const raised = smoothstep(raise, -0.35, 0.35);
      for (let j = 5; j < 19; j++) {
        const points = rows[j].points;
        let perimeter = 0;
        for (let k = 0; k < columns.length; k++)
          perimeter += points[k].p.distanceTo(points[(k + 1) % columns.length].p);
        const slack = smoothstep(0.412 - perimeter, 0, 0.076);
        const t = j / 18;
        const envelope = smoothstep(j, 4, 9) * (1 - smoothstep(j, 13, 19));
        for (let k = 0; k < columns.length; k++) {
          const point = points[k],
            { angle: a, cos, sin, radial: base } = columns[k];
          const span = rows[18].points[k].p.distanceTo(seam[k].p);
          const gather = 1 - smoothstep(span, 0.1, 0.27);
          const tilt = billow.dot(base);
          const twist = crosswise * cos - vertical * sin;

          // Long pleats fan out from the armhole. Their crests are broad
          // and turn sharply into the compressed side of the next valley.
          const phase =
            5 * a +
            2.6 * t +
            2.3 * pull * t +
            1.3 * Math.cos(2 * a + 1.7 * t) +
            0.64 * raise +
            0.86 * twist * t -
            0.6 * slide;
          const flute =
            (0.0026 + 0.0036 * slack) * (Math.sin(phase) + 0.39 * Math.sin(2 * phase + 0.69));
          // Oblique creases gather near the front of the shoulder when
          // reaching and fan out across the outer arm when lifting.
          const fold = j - 1.8 * slide - 0.95 * tilt;
          const crease =
            (0.007 + 0.004 * gather) *
              tuck((fold - 5.3 + 4.5 * sin - 4.3 * cos - 1.6 * pull) / 1.62) +
            (0.005 + 0.004 * gather) *
              tuck((fold - 12 - 5.8 * cos + 1.8 * sin + 1.8 * raise) / 1.64) +
            0.006 * tuck((fold - 13 - 3.8 * sin + 1.1 * cos + raise) / 1.54);
          // A loaded cap forms a chevron from the armpit to the
          // deltoid. The ridge turns and unfurls as the arm lifts.
          const sweep =
            0.007 *
            tuck((fold - 9.2 - 7.4 * cos - 2 * raise) / 1.72) *
            smoothstep(-sin, 0.05, 0.79);
          const fan =
            0.009 *
            raised *
            smoothstep(sin, 0.1, 0.76) *
            tuck((fold - 10.7 + 6.6 * cos + 1.6 * pull) / 1.62);
          const relief =
            envelope * (0.54 * flute + 0.46 * crease + 0.6 * (sweep + fan) + 0.005 * tilt);
          const pitch = Math.min(
            point.p.distanceTo(rows[j - 1].points[k].p),
            point.p.distanceTo(rows[j + 1].points[k].p),
          );
          const room =
            smoothstep(pitch, 0.004, 0.012) *
            smoothstep(span, 0.082, 0.175) *
            (1 - 0.86 * smoothstep(cos, 0.68, 0.99) * (1 - smoothstep(j, 8, 15))) *
            (1 - 0.84 * smoothstep(base.dot(inward), 0.05, 1) * smoothstep(bend, 1.62, 2.52));
          surfaceNormal(j, k);
          // Do not add a fold where the rotating cap is already
          // doubled tightly against the armpit.
          const spacing = Math.min(
            point.p.distanceTo(points[(k + 1) % points.length].p),
            point.p.distanceTo(points[(k + points.length - 1) % points.length].p),
          );
          const shear = Math.abs(across.normalize().dot(along.normalize()));
          const projection =
            smoothstep(n.dot(base), 0.44, 0.92) *
            smoothstep(spacing, 0.0035, 0.008) *
            (1 - smoothstep(shear, 0.65, 0.95));
          // A steep crease beside the seam may be deeper than the
          // distance between two adjacent strips in a high block.
          const limit = Math.min(pitch, spacing) * (0.23 + 0.71 * smoothstep(j, 4, 10));
          const depth = relief * room * projection;
          point.relief
            .copy(n)
            .lerp(base, 0.38)
            .multiplyScalar(clamp(depth, -limit, limit));
          point.shade = clamp(-depth * 14, 0, 0.16);
        }
      }
      for (let j = 5; j < 19; j++) for (const point of rows[j].points) point.p.add(point.relief);
    }
    function blendSeam() {
      // Blend the seam normal across the torso and the sleeve in the
      // current pose. Each armhole vertex has individual clavicle weights.
      for (let k = 0; k < columns.length; k++) {
        const { p, i, neighbours, normal: seamNormal } = seam[k];
        control.set(0, 0, 0);
        for (const idx of neighbours) {
          delta
            .fromArray(bind, 3 * idx)
            .add(correction(morph.position, idx))
            .applyMatrix4(skin(idx, work));
          control.add(delta);
        }
        control.multiplyScalar(1 / neighbours.size);
        across.subVectors(
          seam[(k + 1) % columns.length].p,
          seam[(k + columns.length - 1) % columns.length].p,
        );
        along
          .subVectors(p, control)
          .normalize()
          .add(delta.subVectors(rows[2].points[k].p, p).normalize());
        seamNormal.crossVectors(along, across).normalize().multiplyScalar(sign);
        n.copy(seamNormal)
          .transformDirection(skin(i, work).invert())
          .sub(correction(morph.normal, i));
        normal.setXYZ(i, n.x, n.y, n.z);
      }
    }
    function updateMesh() {
      // Recover bind coordinates for the existing skinned draw. Every
      // vertex on a given sleeve row shares one set of bone weights.
      for (let j = 1; j < rows.length; j++) {
        const { points, inverse } = rows[j];
        skin(points[0].i, inverse).invert();
        for (let k = 0; k < points.length; k++) {
          const { i, p } = points[k];
          surfaceNormal(j, k);
          if (j < 5) n.lerp(seam[k].normal, 0.68 * (1 - smoothstep(j, 0, 5))).normalize();
          const c = 4 * i;
          const shade = (1 - (points[k].shade || 0)) * (1 - 0.6 * smoothstep(j, 48, 53));
          for (let channel = c; channel < c + 3; channel++)
            color.array[channel] = tint[channel] * shade;
          surface.copy(p).applyMatrix4(inverse).sub(correction(morph.position, i));
          position.setXYZ(i, surface.x, surface.y, surface.z);
          n.transformDirection(inverse).sub(correction(morph.normal, i));
          normal.setXYZ(i, n.x, n.y, n.z);
        }
      }
    }
    function wrapArm(length, bend, tan, raise, legs, palmContact) {
      const crossing =
        smoothstep(-u.dot(out), 0.214, 0.408) * smoothstep(u.dot(worldFront), 0.28, 0.68);
      other.setFromMatrixPosition(oppositeElbow.matrixWorld).sub(joint);
      hand.setFromMatrixPosition(oppositeHand.matrixWorld);
      reachAxis.copy(hand).sub(joint).sub(other).normalize();
      thumbJoint.setFromMatrixPosition(oppositeThumb.matrixWorld);
      if (palmContact) thumb.copy(thumbJoint).addScaledVector(reachAxis, -0.01);
      thumbJoint.lerp(delta.setFromMatrixPosition(oppositeKnuckle.matrixWorld), 0.6);
      index.setFromMatrixPosition(oppositeIndex.matrixWorld);
      pinky.setFromMatrixPosition(oppositePinky.matrixWorld);
      const separation = other.length();
      other.normalize();
      const squeeze = 1 - smoothstep(separation, 0.127, 0.17);
      const wind = lag.dot(f);
      for (let k = 0; k < columns.length; k++) {
        const { angle, cos, sin, radial: base } = columns[k];
        base.copy(down).multiplyScalar(cos).addScaledVector(front, sin);
        const inside = smoothstep(base.dot(inward), -0.5, 1);
        // Keep the inside radius smaller than the radius of curvature.
        // On the outside the extra length of the arc forms the elbow cap.
        const flex = smoothstep(bend, 1.44, 2.44);
        const d =
          0.055 +
          inside * Math.max(0, Math.min(0.143, 0.073 * tan) - 0.055) -
          0.027 * (1 - inside) * flex;

        const flap = 0.004 * Math.cos(2 * angle + 0.84) + 0.0035 * sin;
        const tuckLine = 3.1 * sin - 1.9 * cos;
        for (let j = 1; j < rows.length; j++) {
          const { p, i, r } = rows[j].points[k];
          const arc = clamp((j - arcStart) / (arcEnd - arcStart), 0, 1);
          const turn = arc * bend;
          radial.copy(base).applyAxisAngle(hinge, turn);
          // Signed displacement keeps the inside valleys of a sculpted
          // fold. Project the shape key onto its original panel radius.
          const opposite = rows[j].points[(k + columns.length / 2) % columns.length].i;
          const wrinkle = correction(morph.position, i).dot(
            n
              .fromArray(bind, 3 * i)
              .sub(v.fromArray(bind, 3 * opposite))
              .normalize(),
          );
          const grain = j + 2.55 * sin + 1.4 * cos;
          const tension = smoothstep(j, 7, 15) * (1 - smoothstep(j, 35, 42));
          const crease =
            0.0016 * Math.sin(grain * 1.05) * tension +
            0.0026 *
              Math.cos(0.77 * j + 4 * sin) *
              smoothstep(j, 4, 8) *
              (1 - smoothstep(j, 15, 20));
          const crush = inside * flex * smoothstep(j, 7, 17);
          const outer =
            (r + 0.62 * crease + 0.75 * wrinkle) * (1 - 0.22 * crush * (1 - smoothstep(j, 31, 43)));
          const pinch = Math.max(0, base.dot(inward));
          const arcLimit = (d * 0.86) / Math.max(0.001, tan * pinch);
          const radius =
            outer -
            Math.max(0, outer - arcLimit) * smoothstep(j, 9, 17) * (1 - smoothstep(j, 32, 41));
          if (j < arcStart) {
            // Round the cap with a cubic from the sewn armhole. Shorten
            // the tangent under the arm to keep the seam from reversing.
            const t = j / arcStart,
              a = 1 - t;
            root.copy(rows[0].points[k].p);
            const reach = 0.015 + 0.013 * (1 - cos);
            const to = length - d;
            const lead = clamp((to - delta.subVectors(root, start).dot(u)) * 0.4, 0.009, 0.083);
            tangent.copy(out).addScaledVector(u, 0.63).normalize();
            p.copy(start).addScaledVector(u, to).addScaledVector(radial, radius);
            const roundness = 0.22 + 0.78 * smoothstep(base.dot(out), -0.65, 0.4);
            const mix = t + (t * t * (3 - 2 * t) - t) * roundness;
            p.multiplyScalar(mix)
              .addScaledVector(u, -3 * lead * t * t * a * roundness)
              .addScaledVector(root, 1 - mix)
              .addScaledVector(tangent, 3 * reach * a * a * t * roundness);
            // Give the cap room to turn in front of the chest when the
            // elbow crosses the shoulder line in a knife hand block.
            p.addScaledVector(worldFront, 0.066 * crossing * t * a * 4);
          } else if (j <= arcEnd) {
            if (tan < 0.001) p.copy(joint).addScaledVector(u, (2 * arc - 1) * d);
            else
              p.copy(joint)
                .addScaledVector(u, d * (Math.sin(turn) / tan - 1))
                .addScaledVector(inward, (d * (1 - Math.cos(turn))) / tan);
            p.addScaledVector(radial, radius);
          } else {
            const distance =
              j < 41 ? d + ((0.179 - d) * (j - arcEnd)) / (41 - arcEnd) : cuff[j - 41];
            const edge = smoothstep(j, 32, 35);
            const hang = gravity.dot(radial);
            const spread = smoothstep(distance, 0.14, 0.204);
            const dragAcross = lag.dot(radial);
            // Shift the whole turned edge and lining together. The
            // compressed side crumples into a diagonal fold above it.
            const fall =
              (flap + 0.005 * hang - 0.005 * f.y + 0.008 * wind + 0.005 * dragAcross) *
              smoothstep(j, 32, 40);
            const shape =
              0.0032 * Math.sin(3 * angle + 0.7 + spread * 0.71 + dragAcross) +
              0.0023 * Math.cos(5 * angle + 0.25 - 0.55 * spread + 0.58 * wind) +
              0.0021 * Math.sin(7 * angle + 0.75 - 1.38 * spread + 0.64 * hang);
            const fold = distance - 0.016 * wind - 0.009 * dragAcross;
            const ripple = 0.003 * tuck((j - 35 + tuckLine - flex * 1.35 - 1.6 * wind) / 2.25);
            const gather =
              (0.0058 - 0.002 * wind) *
                tuck((fold - 0.148 + 0.021 * sin - 0.023 * cos + 0.007 * raise) / 0.015) +
              0.0048 * tuck((fold - 0.115 - 0.026 * sin - 0.014 * cos) / 0.017);
            const cuffWidth =
              0.049 -
              0.005 * spread +
              shape +
              (0.006 + 0.005 * spread) * hang +
              0.65 * gather * (1 - smoothstep(distance, 0.17, 0.197));
            const draped = THREE.MathUtils.lerp(radius + ripple, cuffWidth, edge);
            p.copy(joint)
              .addScaledVector(f, distance + fall)
              .addScaledVector(radial, draped);
          }
          control.copy(p);
          // The torso is wider than the shoulder pivot. Ease the inside
          // of a lowered sleeve outward along the side seam.
          delta.subVectors(p, origin);
          const x = delta.dot(out),
            z = delta.dot(worldFront) - 0.008;
          const rho = Math.sqrt((x / 0.23) ** 2 + (z / 0.184) ** 2);
          const pressure = 1.028 - rho - 0.155 * smoothstep(delta.dot(up), 1.37, 1.51);
          const pad =
            (smoothstep(j, -0.35, 5) *
              (0.5 * (pressure + Math.sqrt(pressure * pressure + 0.004)))) /
            Math.max(0.8, rho);
          p.addScaledVector(out, pad * x).addScaledVector(worldFront, pad * z);
          // Keep the cuff on its side of the folded elbow, including
          // when the forearm lies almost parallel to the upper arm.
          const side = j < arcStart ? -1 : j > arcEnd ? 1 : 0;
          if (side && bend > 1.3) {
            const distance = side * delta.subVectors(p, joint).dot(bisect);
            const gap = 0.0015 - distance;
            const move = 0.5 * (gap + Math.sqrt(gap * gap + 0.00008));
            p.addScaledVector(
              bisect,
              side * move * smoothstep(bend, 1.3, 1.8) * smoothstep(j, 0, 5),
            );
          }
          if (legs)
            for (const leg of legs) {
              const t = clamp(delta.subVectors(p, leg.a).dot(leg.dir), 0, leg.length);
              delta.addScaledVector(leg.dir, -t);
              const dist = delta.length();
              if (dist < leg.r) p.addScaledVector(delta, (leg.r - dist) / Math.max(0.0001, dist));
            }
          // When the elbows meet, flatten the facing folds against the
          // plane between them. Fade out before the lined cuff.
          if (squeeze && j > 15 && j < 38) {
            const reach = delta.subVectors(p, joint).dot(other);
            const press = Math.max(0, reach + 0.0015 - 0.5 * separation);
            p.addScaledVector(
              other,
              -press * squeeze * smoothstep(j, 15, 21) * (1 - smoothstep(j, 33, 38)),
            );
          }
          // Press the sleeve around the opposite wrist, knuckles and
          // fingertips before enforcing the lining's own minimum radius.
          if (j >= 28) {
            const t = clamp(delta.subVectors(p, hand).dot(reachAxis), -0.09, 0.17);
            const dist = delta.addScaledVector(reachAxis, -t).length();
            const dent =
              0.034 + 0.026 * smoothstep(t, 0, 0.06) * (1 - smoothstep(t, 0.132, 0.17)) - dist;
            if (dent > 0) {
              const amount = smoothstep(j, 27, 32) * dent;
              if (j < 34) p.addScaledVector(delta, amount / Math.max(0.001, dist));
              else p.addScaledVector(radial, -amount * 1.24);
            }
          }
          // Either edge of a turning hand can reach the opposite cuff
          // before the palm. Follow the actual finger joints.
          if (j >= 32) {
            const dent = Math.max(
              0.046 - p.distanceTo(thumbJoint),
              0.041 - p.distanceTo(index),
              0.027 - p.distanceTo(pinky),
            );
            if (dent > 0) p.addScaledVector(radial, -dent * 1.4 * smoothstep(j, 31, 35));
          }
          // During mae-empi the folded thumb presses farther into the
          // opposite sleeve than the flat palm. Compress the cloth over
          // the elbow before enforcing the lining clearance below.
          if (palmContact && j >= 20) {
            const dent = 0.06 - p.distanceTo(thumb);
            if (dent > 0) p.addScaledVector(radial, -Math.min(0.032, dent * 1.5) * palmContact);
          }
          if (j >= 34) {
            // Preserve a layer of cloth outside the forearm even when
            // the elbow is folded back against the ribs.
            const axial = delta.subVectors(control, joint).dot(f);
            const minimum =
              0.016 + 0.02 * smoothstep(axial, 0.11, 0.145) - 0.006 * smoothstep(axial, 0.155, 0.2);
            const thickness = j < 49 ? 0.0025 : j === 49 ? 0.0015 : j === 50 ? -0.0005 : -0.002;
            const pressure = delta.subVectors(p, control).dot(radial);
            const width = delta.subVectors(control, joint).dot(radial);
            const reduced = Math.max(minimum + 0.0025, width + Math.min(pressure, 0));
            control.addScaledVector(radial, reduced - width + thickness);
            p.lerp(control, smoothstep(j, 32, 35));
          }
        }
      }
    }
    return (chest, legs, dt, palmContact) => {
      start.setFromMatrixPosition(shoulder.matrixWorld);
      joint.setFromMatrixPosition(elbow.matrixWorld);
      end.setFromMatrixPosition(wrist.matrixWorld);
      const length = u.subVectors(joint, start).length();
      u.normalize();
      f.subVectors(end, joint).normalize();
      const bend = u.angleTo(f);
      const tan = Math.tan(bend * 0.5);
      hinge.crossVectors(u, f).normalize();
      inward.crossVectors(hinge, u);
      bisect.addVectors(u, f).normalize();
      up.set(0, 1, 0).transformDirection(chest);
      origin.setFromMatrixPosition(chest);
      out.set(sign, 0, 0).transformDirection(chest);
      rotation.setFromUnitVectors(out, u);
      down.set(0, -1, 0).transformDirection(chest).applyQuaternion(rotation);
      worldFront.set(0, 0, 1).transformDirection(chest);
      front.copy(worldFront).applyQuaternion(rotation);
      compressRibs();
      const forward = u.dot(worldFront),
        lift = u.dot(up);
      const pull = 0.58 * forward + 0.42 * settle(extension, forward, dt);
      const raise = 0.58 * lift + 0.42 * settle(travel, lift, dt);
      // Track translation as well as rotation. When the sleeve stops,
      // the hem carries on and the caught folds travel back to the elbow.
      drag.copy(followElbow(joint, dt));
      lag.copy(followWrist(end, dt));
      billow.set(0, -0.55, 0).addScaledVector(drag, 1.3).clampLength(0, 1.35);
      gravity
        .set(0, -1, 0)
        .addScaledVector(lag, 1.22)
        .addScaledVector(f, f.y - 1.22 * lag.dot(f))
        .clampLength(0, 1.2);
      for (const { p, i } of rows[0].points) {
        p.fromArray(bind, 3 * i)
          .add(correction(morph.position, i))
          .applyMatrix4(skin(i, work));
      }
      wrapArm(length, bend, tan, raise, legs, palmContact);
      smoothCap();
      gatherSleeve(pull, raise, bend);
      blendSeam();
      updateMesh();
    };
  }
  const left = pattern(1),
    right = pattern(-1);
  const chest = skeleton.bones.findIndex((b) => b.name === 'spine_03');
  const legs = [];
  for (const key of ['l', 'r']) {
    const bone = (name) => skeleton.bones.find((b) => b.name === name + '_' + key);
    for (const [a, b, r] of [
      ['thigh', 'calf', 0.138],
      ['calf', 'foot', 0.132],
    ])
      legs.push({ start: bone(a), end: bone(b), r, a: new V(), dir: new V() });
  }
  return (active, dt, pose) => {
    for (let j = 0; j < matrices.length; j++)
      matrices[j].multiplyMatrices(skeleton.bones[j].matrixWorld, skeleton.boneInverses[j]);
    if (active)
      for (const leg of legs) {
        leg.a.setFromMatrixPosition(leg.start.matrixWorld);
        leg.length = leg.dir.setFromMatrixPosition(leg.end.matrixWorld).sub(leg.a).length();
        leg.dir.normalize();
      }
    left(matrices[chest], active ? legs : null, dt, pose.hR.palmContact);
    right(matrices[chest], active ? legs : null, dt, pose.hL.palmContact);
    color.needsUpdate = normal.needsUpdate = position.needsUpdate = true;
  };
}
