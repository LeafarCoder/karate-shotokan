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
  let bottom, straight, length, bends;
  let distance = 0,
    travelled = 0,
    speed = 0;
  let phase = 'pause',
    remaining = 2 + random() * 3;
  let cruising = 0.65 + random() * 0.15;
  function newLap() {
    bottom = -44 - random() * 5;
    straight = top - bottom;
    length = straight * 2 + Math.PI * radius * 2;
    bends = [(random() - 0.5) * 0.8, (random() - 0.5) * 0.8];
  }
  // Traverse the loop in reverse, starting three quarters into the near
  // bend. The first steps approach the clearing on the shrine side.
  function sample(distanceAlong) {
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
  newLap();
  distance = radius * 0.78;
  const start = sample(distance);
  bear.position.set(start.x, heightAt(start.x, start.z), start.z);
  bear.rotation.y = start.yaw;
  function tick(dt) {
    remaining -= dt;
    if (remaining <= 0) {
      if (phase === 'pause') {
        phase = 'walk';
        remaining = 16 + random() * 14;
        cruising = 0.65 + random() * 0.15;
      } else if (phase === 'walk') phase = 'brake';
    }
    const target = phase === 'walk' ? cruising : 0;
    const previous = speed;
    speed += Math.max(-dt * 0.5, Math.min(dt * 0.5, target - speed));
    const step = (speed + previous) * 0.5 * dt;
    if (step > 0) {
      distance += step;
      travelled += step;
      if (distance >= length) {
        distance -= length;
        newLap();
      }
      const point = sample(distance);
      bear.position.set(point.x, heightAt(point.x, point.z), point.z);
      bear.rotation.y += turn(point.yaw - bear.rotation.y);
    }
    if (phase === 'brake' && speed === 0) {
      phase = 'pause';
      remaining = 3 + random() * 5;
    }
  }
  return (dt) => {
    if (Number.isFinite(dt) && dt > 0) {
      let left = Math.min(dt, 60);
      while (left > 1e-8) {
        const step = Math.min(left, 0.05);
        tick(step);
        left -= step;
      }
    }
    return { travelled, motion: Math.min(1, speed / 0.65) };
  };
}
