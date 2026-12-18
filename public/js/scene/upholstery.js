// A soft pad with tangent normals on the rolled edge. The perimeter is
// tessellated independently of the size so wide mats keep broad flat faces.
export function cushionGeometry(THREE, width, height, depth, radius) {
  const shape = new THREE.BoxGeometry(1, 1, 1, 5, 5, 5);
  const position = shape.attributes.position;
  const normal = shape.attributes.normal;
  const uv = shape.attributes.uv;
  const dimensions = [width, height, depth];
  for (let i = 0; i < position.count; i++) {
    const point = new THREE.Vector3().fromBufferAttribute(position, i);
    const inner = new THREE.Vector3();
    const direction = new THREE.Vector3();
    for (let axis = 0; axis < 3; axis++) {
      const coordinate = point.getComponent(axis);
      const side = Math.sign(coordinate);
      const inset = dimensions[axis] / 2 - radius;
      inner.setComponent(axis, side * inset);
      direction.setComponent(axis, side * Math.max(0, Math.abs(coordinate) - 0.1));
    }
    direction.normalize();
    point.copy(inner).addScaledVector(direction, radius);
    const x = point.x / width,
      y = point.y / height,
      z = point.z / depth;
    const u = normal.getX(i) ? z : x;
    const v = normal.getY(i) ? z : y;
    uv.setXY(i, u + 0.5, v + 0.5);
    position.setXYZ(i, point.x, point.y, point.z);
    normal.setXYZ(i, direction.x, direction.y, direction.z);
  }
  return shape;
}
