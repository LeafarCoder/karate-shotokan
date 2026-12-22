const turn = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

// Whole route envelope, including randomized bends/lap lengths. The clearance
// covers the nose, body and moving paws at any heading, not just the root point.
export const BEAR_WALK_BOUNDS = Object.freeze({
  minX: -6.2,
  maxX: 3.6,
  minZ: -53.5,
  maxZ: -19.49,
  clearance: 2.5,
});

// Long, gently meandering straights join semicircles with a four-metre minimum
// radius. This open snow corridor stays behind the training area and beside the
// shrine. Position and heading always come from the same advancing path.
export function createBearWalk({ bear, heightAt, random = Math.random }) {
  const radius = 4 + random() * 0.4;
  const centerX = -1.3;
  const top = -19.5 - radius;
  function newLap() {
    const bottom = -44 - random() * 5;
    const straight = top - bottom;
    return {
      bottom,
      straight,
      length: straight * 2 + Math.PI * radius * 2,
      bends: [(random() - 0.5) * 0.8, (random() - 0.5) * 0.8],
    };
  }
  let pause = 2 + random() * 3;
  let previous,
    lap = newLap(),
    next = newLap();
  let distance = radius * 0.78;
  // Traverse the loop in reverse, starting three quarters into the near
  // bend. The first steps approach the clearing on the shrine side.
  function sample(distanceAlong) {
    // A planted foot may still be on the previous lap, or reaching into the next.
    let route = lap;
    if (distanceAlong < 0) {
      route = previous;
      distanceAlong += route.length;
    } else if (distanceAlong >= lap.length) {
      distanceAlong -= lap.length;
      route = next;
    }
    const { length, straight, bends, bottom } = route;
    const s = length - distanceAlong;
    let x, z, dx, dz;
    if (s < straight) {
      const u = s / straight;
      x = centerX - radius + bends[0] * Math.sin(Math.PI * u) ** 2;
      z = top - s;
      dx = ((bends[0] * Math.PI) / straight) * Math.sin(2 * Math.PI * u);
      dz = -1;
    } else if (s < straight + Math.PI * radius) {
      const angle = Math.PI + (s - straight) / radius;
      x = centerX + radius * Math.cos(angle);
      z = bottom + radius * Math.sin(angle);
      dx = -Math.sin(angle);
      dz = Math.cos(angle);
    } else if (s < straight * 2 + Math.PI * radius) {
      const along = s - straight - Math.PI * radius,
        u = along / straight;
      x = centerX + radius + bends[1] * Math.sin(Math.PI * u) ** 2;
      z = bottom + along;
      dx = ((bends[1] * Math.PI) / straight) * Math.sin(2 * Math.PI * u);
      dz = 1;
    } else {
      const angle = (s - straight * 2 - Math.PI * radius) / radius;
      x = centerX + radius * Math.cos(angle);
      z = top + radius * Math.sin(angle);
      dx = -Math.sin(angle);
      dz = Math.cos(angle);
    }
    return { x, z, yaw: Math.atan2(-dz, dx) };
  }

  // Start and finish on four feet. Integrating a one-cycle acceleration
  // ramp at either end also shortens the first and last steps naturally.
  const stride = 1.21;
  let cycle = 0,
    cycles = 0,
    period = 1;
  function travel(c) {
    if (c < 1) return stride * 0.5 * Math.max(0, c) ** 2;
    if (c > cycles - 1) return stride * (cycles - 1 - 0.5 * Math.max(0, cycles - c) ** 2);
    return stride * (c - 0.5);
  }

  // A lateral couplet walk. The hind paw lifts first on each side.
  // Place each print halfway through its support interval on the curved
  // route. Both its centre and heading stay fixed until the next toe-off.
  function footprint(offset, x, z) {
    const swing = 0.345;
    // Hold the last landing through the pause, including the leading hind paw.
    const step = Math.min(cycles - 1, Math.floor(cycle - offset));
    const start = step + offset;
    const halfStance = (1 - swing) / 2;
    const from = step <= 0 ? 0 : travel(start - halfStance);
    const to = step >= cycles - 1 ? travel(cycles) : travel(start + 1 - halfStance);
    const u = step < 0 || !cycles ? 0 : Math.min(1, (cycle - start) / swing);
    const blend = u * u * (3 - 2 * u);
    const pose = sample(distance + (from + (to - from) * blend - travel(cycle)));
    const lift = Math.sin(Math.PI * u) ** 2 * Math.min(1, (to - from) / 0.65);
    const side = z + Math.sign(z) * lift * 0.044;
    const sin = Math.sin(pose.yaw),
      cos = Math.cos(pose.yaw);
    return {
      x: pose.x + x * cos + side * sin,
      z: pose.z - x * sin + side * cos,
      yaw: pose.yaw,
      lift,
      pitch: lift * (0.14 + 0.38 * Math.cos(Math.PI * u)),
    };
  }

  return (dt) => {
    let left = Number.isFinite(dt) ? Math.min(dt, 60) : 0;
    while (left > 0) {
      if (pause > 0) {
        const elapsed = Math.min(left, pause);
        pause -= elapsed;
        left -= elapsed;
        if (pause > 0) break;
        period = stride / (0.65 + random() * 0.15);
        cycles = Math.round((16 + random() * 14) / period) + 1;
        cycle = 0;
      }
      const elapsed = Math.min(left, (cycles - cycle) * period);
      left -= elapsed;
      const before = travel(cycle);
      cycle = Math.min(cycles, cycle + elapsed / period);
      if (cycles - cycle < 1e-8) {
        cycle = cycles;
        pause = 3 + random() * 5;
      }
      distance += travel(cycle) - before;
      if (distance >= lap.length) {
        distance -= lap.length;
        previous = lap;
        lap = next;
        next = newLap();
      }
    }
    const point = sample(distance);
    bear.position.set(point.x, heightAt(point.x, point.z), point.z);
    bear.rotation.y += turn(point.yaw - bear.rotation.y);
    return { cycle, motion: Math.min(1, cycle, cycles - cycle), footprint };
  };
}
