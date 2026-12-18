export function clampOrbitDistance(env, distance) {
  const indoor = env === 'dojo' || env === 'ferroviarios';
  return Math.min(indoor ? 8 : 24, Math.max(2.2, distance));
}

// At eye level keep the lens inside the clearing and widen the field of view.
// As the orbit rises above nearby props, transition to a physical pullback.
export function orbitRadius(env, distance, elevation) {
  if (distance <= 8) return distance;
  const clearAngle = env === 'natureza' || env === 'neve' ? 65 : 36;
  const t = Math.max(0, Math.min(1, (elevation - 5) / (clearAngle - 5)));
  return 8 + (distance - 8) * t * t * (3 - 2 * t);
}

// Keep the lens inside the screens and clear of the display shelf.
export const DOJO_CAMERA_BOUNDS = Object.freeze({ minX: -8.5, maxX: 8.5, minZ: -8.1, maxZ: 8.5 });

// Clear the projecting wall bars, glazing, stage edge and open entrance leaf.
export const FERROVIARIOS_CAMERA_BOUNDS = Object.freeze({
  minX: -5.45,
  maxX: 6,
  minZ: -12.7,
  maxZ: 13.8,
});

// Shorten the requested orbit along its viewing ray before it crosses the room.
// A pan also moves its focus back inside, leaving space for a non-zero orbit.
export function keepOrbitInsideRoom(position, target, bounds) {
  for (const [axis, minimum, maximum] of [
    ['x', bounds.minX, bounds.maxX],
    ['z', bounds.minZ, bounds.maxZ],
  ]) {
    const next = Math.min(maximum - 1, Math.max(minimum + 1, target[axis]));
    position[axis] += next - target[axis];
    target[axis] = next;
  }
  const dx = position.x - target.x,
    dy = position.y - target.y,
    dz = position.z - target.z;
  let fraction = 1;
  if (dx > 0) fraction = Math.min(fraction, (bounds.maxX - target.x) / dx);
  if (dx < 0) fraction = Math.min(fraction, (bounds.minX - target.x) / dx);
  if (dz > 0) fraction = Math.min(fraction, (bounds.maxZ - target.z) / dz);
  if (dz < 0) fraction = Math.min(fraction, (bounds.minZ - target.z) / dz);
  position.set(target.x + dx * fraction, target.y + dy * fraction, target.z + dz * fraction);
}

// Once the orbit reaches the floor, lift the camera and its look target together.
// This preserves the requested viewing angle while allowing an upward ceiling view.
export function keepOrbitAboveFloor(position, target, minimumHeight = 0.12) {
  const lift = Math.max(0, minimumHeight - position.y);
  position.y += lift;
  target.y += lift;
}
