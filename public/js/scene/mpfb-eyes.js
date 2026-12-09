// MakeHuman's eye atlas also has a blue swatch for the outer corneal shell.
// Rendering that shell as opaque diffuse color hides the actual iris underneath.
export function refineMpfbEyes({ THREE, root }) {
  root.traverse((mesh) => {
    if (
      !mesh.isMesh ||
      Array.isArray(mesh.material) ||
      !mesh.material.name.endsWith('.high-poly') ||
      mesh.userData.refinedEyes
    )
      return;
    const uv = mesh.geometry.attributes.uv,
      index = mesh.geometry.index;
    if (!uv || !index) return;
    const eye = [],
      cornea = [];
    for (let i = 0; i < index.count; i += 3) {
      const triangle = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      const shell = triangle.every((vertex) => uv.getX(vertex) > 0.86 && uv.getY(vertex) > 0.86);
      (shell ? cornea : eye).push(...triangle);
    }
    if (!eye.length || !cornea.length) return;
    const geometry = mesh.geometry.clone();
    geometry.setIndex([...eye, ...cornea]);
    geometry.clearGroups();
    geometry.addGroup(0, eye.length, 0);
    geometry.addGroup(eye.length, cornea.length, 1);
    const lens = new THREE.MeshPhongMaterial({
      name: 'MPFB cornea',
      color: 0xffffff,
      specular: 0xffffff,
      shininess: 90,
      transparent: true,
      opacity: 0.06,
      depthWrite: false,
      skinning: true,
    });
    mesh.material.roughness = 0.58;
    mesh.geometry = geometry;
    mesh.material = [mesh.material, lens];
    mesh.userData.refinedEyes = true;
  });
}
