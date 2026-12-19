import * as THREE from 'three';

// A triangle can overlap several 25 mm grid cells. Only test pairs that
// share at least one cell, including edges crossing the opposite surface.
function visit(triangles, callback) {
  for (const triangle of triangles) {
    const [a, b, c] = triangle;
    triangle.x0 = Math.min(a.x, b.x, c.x);
    triangle.x1 = Math.max(a.x, b.x, c.x);
    triangle.y0 = Math.min(a.y, b.y, c.y);
    triangle.y1 = Math.max(a.y, b.y, c.y);
    triangle.z0 = Math.min(a.z, b.z, c.z);
    triangle.z1 = Math.max(a.z, b.z, c.z);
    const minX = Math.floor(triangle.x0 * 40),
      maxX = Math.floor(triangle.x1 * 40);
    const minY = Math.floor(triangle.y0 * 40),
      maxY = Math.floor(triangle.y1 * 40);
    const minZ = Math.floor(triangle.z0 * 40),
      maxZ = Math.floor(triangle.z1 * 40);
    for (let x = minX; x <= maxX; x++)
      for (let y = minY; y <= maxY; y++)
        for (let z = minZ; z <= maxZ; z++)
          if (callback(x + 2048 * (y + 2048 * z), triangle)) return true;
  }
  return false;
}
const hit = new THREE.Vector3(),
  ray = new THREE.Ray();
function pierces(a, b, c, d, e) {
  ray.origin.copy(a);
  ray.direction.subVectors(b, a);
  const length = ray.direction.lengthSq();
  ray.direction.normalize();
  return ray.intersectTriangle(c, d, e, false, hit) && hit.distanceToSquared(a) < length;
}
function intersect(a, b, c, d, e, f) {
  return (
    pierces(a, b, d, e, f) ||
    pierces(b, c, d, e, f) ||
    pierces(c, a, d, e, f) ||
    pierces(d, e, a, b, c) ||
    pierces(e, f, a, b, c) ||
    pierces(f, d, a, b, c)
  );
}
function overlaps(t, candidates, skip, self) {
  const [a, b, c] = t;
  for (const other of candidates) {
    if (
      t.x0 > other.x1 ||
      t.x1 < other.x0 ||
      t.y0 > other.y1 ||
      t.y1 < other.y0 ||
      t.z0 > other.z1 ||
      t.z1 < other.z0
    )
      continue;
    const [d, e, f] = other;
    // Faces sharing a sewn vertex meet by construction. Check every
    // other pair, including folds within a single trouser leg.
    if (
      self &&
      (a === d ||
        a === e ||
        a === f ||
        b === d ||
        b === e ||
        b === f ||
        c === d ||
        c === e ||
        c === f)
    )
      continue;
    if (skip && skip(d, e, f)) continue;
    if (intersect(a, b, c, d, e, f)) return true;
  }
  return false;
}
export function collisionTest(triangles, checkSelf = false) {
  const cells = new Map();
  let crossed = false;
  visit(triangles, (key, t) => {
    let list = cells.get(key);
    if (!list) cells.set(key, (list = []));
    else if (checkSelf && !crossed) crossed = overlaps(t, list, null, true);
    list.push(t);
  });
  const hits = (other, skip, sharedVertices = false) =>
    visit(other, (key, t) => {
      const candidates = cells.get(key);
      return candidates && overlaps(t, candidates, skip, sharedVertices);
    });
  hits.crossed = crossed;
  return hits;
}
