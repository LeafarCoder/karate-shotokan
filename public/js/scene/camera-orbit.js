import { VOLCANIC_CRATER } from './volcanic-details.js';

export function clampOrbitDistance(env, distance) {
  const indoor = env === 'dojo' || env === 'ferroviarios';
  return Math.min(indoor ? 8 : 24, Math.max(2.2, distance));
}

// Keep the focus and orbit length fixed when the low end of the arc would
// enter the stream bank or pass through the crater on its way to the athlete.
export function clearOutdoorOrbit(env, target, azimuth, elevation, radius) {
  if (env !== 'natureza' && env !== 'vulcao') return elevation;
  const ramp = (t) => {
    t = Math.max(0, Math.min(1, t));
    return t * t * (3 - 2 * t);
  };
  let clearance;
  if (env === 'natureza') {
    clearance = 0.88 * ramp((radius - 4.1) / 2.4);
  } else {
    // Measure to the whole sightline, including orbits beyond the far rim.
    const dx = VOLCANIC_CRATER.x - target.x,
      dz = VOLCANIC_CRATER.z - target.z;
    const x = Math.sin(azimuth),
      z = Math.cos(azimuth);
    const along = Math.max(0, Math.min(radius, dx * x + dz * z));
    const distance = Math.hypot(dx - along * x, dz - along * z);
    const overlap = ramp((VOLCANIC_CRATER.radius + 2.4 - distance) / 2.2);
    clearance = overlap * (1.55 + Math.max(0, radius - along) * 0.14);
  }
  // Ease out of the regular floor limit as the camera approaches the bank.
  const minimum = Math.asin(Math.min(0.96, Math.max(-1, (clearance - target.y) / radius)));
  return elevation + ramp(clearance / 0.39) * Math.max(0, minimum - elevation);
}

// Tilt must never change the radius or lens. The summit allows a full
// pullback. Stay inside the clearing elsewhere and use the lens for the
// remaining zoom so trees and dunes can't cross the line of sight.
export function orbitRadius(env, distance) {
  return env === 'vulcao' ? distance : Math.min(distance, 8);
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
