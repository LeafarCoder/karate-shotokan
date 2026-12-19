// Bake coloured details into a single indexed mesh per surface. All construction
// happens when entering a scene, with no hierarchy of tiny per-frame draw calls.
export function detailGeometry(THREE) {
  const positions = [],
    colors = [],
    normals = [],
    uvs = [],
    indices = [];
  const rgb = new THREE.Color();
  function add(geometry, color, x = 0, y = 0, z = 0, turnUV = false) {
    const { position, normal, uv } = geometry.attributes;
    const start = positions.length / 3;
    rgb.set(color);
    for (let i = 0; i < position.count; i++) {
      positions.push(x + position.getX(i), y + position.getY(i), z + position.getZ(i));
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      colors.push(rgb.r, rgb.g, rgb.b);
      if (!uv) uvs.push(0, 0);
      else if (turnUV) uvs.push(uv.getY(i), uv.getX(i));
      else uvs.push(uv.getX(i), uv.getY(i));
    }
    const idx = geometry.index;
    for (let i = 0; i < (idx?.count ?? position.count); i++)
      indices.push(start + (idx ? idx.getX(i) : i));
  }
  function box(color, w, h, d, x, y, z) {
    add(new THREE.BoxGeometry(w, h, d), color, x, y, z, w > h);
  }
  function finish() {
    const geo = new THREE.BufferGeometry();
    geo.setIndex(indices);
    for (const [name, values, n] of [
      ['position', positions, 3],
      ['normal', normals, 3],
      ['color', colors, 3],
      ['uv', uvs, 2],
    ])
      geo.setAttribute(name, new THREE.Float32BufferAttribute(values, n));
    return geo;
  }
  return {
    add,
    box,
    finish,
    get vertexCount() {
      return positions.length / 3;
    },
  };
}
