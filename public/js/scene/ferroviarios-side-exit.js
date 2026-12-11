// The entrance-end bay on the window wall contains a second, metal exit.
export const FERROVIARIOS_SIDE_EXIT = Object.freeze({
  z: 12.8,
  width: 1.86,
  height: 2.4,
  bayWidth: 3.2,
});

export function createFerroviariosSideExit({ THREE, parent, std, ctex, plaster }) {
  const { z, width, height, bayWidth } = FERROVIARIOS_SIDE_EXIT;
  const exit = new THREE.Group();
  exit.name = 'ferroviarios-window-side-exit';
  parent.add(exit);
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const metal = std({ color: 0xa6b1ae, metalness: 0.22, roughness: 0.48 });
  const trim = std({ color: 0xc0c9c4, metalness: 0.35, roughness: 0.4 });
  const inset = std({ color: 0x929f9b, metalness: 0.18, roughness: 0.58 });
  function box(name, mat, p, size, owner = exit) {
    const mesh = new THREE.Mesh(cube, mat);
    mesh.name = name;
    mesh.position.set(...p);
    mesh.scale.set(...size);
    mesh.receiveShadow = true;
    owner.add(mesh);
    return mesh;
  }
  // Plain plaster replaces the old arched window above and beside the doorway.
  const pier = (bayWidth - width) / 2;
  box(
    'ferroviarios-side-exit-upper-wall',
    plaster,
    [6.51, (height + 6.1) / 2, z],
    [0.16, 6.1 - height, bayWidth],
  );
  for (const sign of [-1, 1]) {
    box(
      'ferroviarios-side-exit-pier',
      plaster,
      [6.51, height / 2, z + (sign * (width + pier)) / 2],
      [0.16, height, pier],
    );
    box('ferroviarios-side-exit-jamb', trim, [6.4, 1.25, z + sign * 0.98], [0.22, 2.5, 0.1]);
    const leaf = new THREE.Group();
    leaf.name = 'ferroviarios-metal-door-leaf';
    leaf.position.set(6.41, 0, z + sign * 0.46);
    exit.add(leaf);
    box('ferroviarios-metal-door-panel', metal, [0, 1.19, 0], [0.065, 2.34, 0.9], leaf);
    box('ferroviarios-metal-door-inset', inset, [-0.037, 1.24, 0], [0.012, 1.98, 0.71], leaf);
    box(
      'ferroviarios-metal-door-lockplate',
      trim,
      [-0.062, 1.03, -sign * 0.33],
      [0.025, 0.16, 0.055],
      leaf,
    );
    box(
      'ferroviarios-metal-door-handle',
      trim,
      [-0.088, 1.03, -sign * 0.29],
      [0.045, 0.035, 0.16],
      leaf,
    );
    for (const y of [0.48, 1.92]) {
      box(
        'ferroviarios-metal-door-hinge',
        trim,
        [-0.035, y, sign * 0.43],
        [0.05, 0.12, 0.025],
        leaf,
      );
    }
  }
  box('ferroviarios-side-exit-header', trim, [6.4, 2.47, z], [0.22, 0.12, 2.06]);
  box('ferroviarios-side-exit-threshold', trim, [6.4, 0.02, z], [0.3, 0.04, width]);
  const signTexture = ctex(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#35644a';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 82px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SAÍDA', w / 2, h / 2);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.165), std({ map: signTexture }));
  sign.name = 'ferroviarios-side-exit-sign';
  sign.position.set(6.32, 2.67, z);
  sign.rotation.y = -Math.PI / 2;
  exit.add(sign);
}
