import { createBearWalk } from './polar-bear-walk.js';

// A quiet wildlife detail, safely outside the training clearing.
export function createPolarBear({ THREE, envGroup, std, heightAt, random = Math.random }) {
  const bear = new THREE.Group();
  bear.name = 'polar-bear';
  bear.position.set(-5, heightAt(-5, -20), -20);
  bear.rotation.y = -0.65;
  envGroup.add(bear);
  const fur = std({ color: 0xe9e5d8, roughness: 1 });
  const shadowFur = std({ color: 0xd9d8cd, roughness: 1 });
  const black = std({ color: 0x171b20, roughness: 0.65 });
  const sphere = new THREE.SphereGeometry(1, 16, 12);
  function part(parent, name, material, position, scale) {
    const mesh = new THREE.Mesh(sphere, material);
    mesh.name = name;
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    mesh.castShadow = false;
    parent.add(mesh);
    return mesh;
  }
  part(bear, 'bear-body', fur, [0, 0.98, 0], [1.08, 0.63, 0.53]);
  part(bear, 'bear-shoulders', fur, [-0.58, 1.05, 0], [0.61, 0.65, 0.5]);
  const neck = part(bear, 'bear-neck', fur, [-1.02, 1.16, 0], [0.65, 0.37, 0.34]);
  neck.rotation.z = -0.22;
  const head = new THREE.Group();
  head.position.set(-1.5, 1.21, 0);
  head.name = 'bear-head';
  bear.add(head);
  part(head, 'bear-skull', fur, [0, 0, 0], [0.36, 0.28, 0.28]);
  part(head, 'bear-muzzle', fur, [-0.29, -0.07, 0], [0.3, 0.16, 0.18]);
  part(head, 'bear-nose', black, [-0.53, -0.035, 0], [0.085, 0.065, 0.105]);
  for (const side of [-1, 1]) {
    part(head, 'bear-ear', fur, [0.09, 0.22, side * 0.22], [0.11, 0.12, 0.07]);
    part(head, 'bear-inner-ear', shadowFur, [0.055, 0.235, side * 0.255], [0.062, 0.07, 0.025]);
    part(head, 'bear-eye', black, [-0.15, 0.045, side * 0.24], [0.026, 0.028, 0.018]);
  }
  const legs = [];
  for (const x of [-0.65, 0.68])
    for (const side of [-1, 1]) {
      const z = side * 0.34;
      const pivot = new THREE.Group();
      pivot.name = 'bear-leg';
      pivot.position.set(x, 0.82, z);
      bear.add(pivot);
      part(pivot, 'bear-limb', fur, [0, -0.38, 0], [0.22, 0.46, 0.23]);
      const paw = part(pivot, 'bear-paw', fur, [-0.08, -0.7, 0], [0.3, 0.13, 0.25]);
      legs.push({ pivot, paw, offset: (x < 0 ? 0 : Math.PI / 2) + (side < 0 ? Math.PI : 0) });
    }
  part(bear, 'bear-tail', fur, [1.03, 0.9, 0], [0.17, 0.17, 0.16]);
  const walk = createBearWalk({ THREE, bear, heightAt, random });
  const body = bear.getObjectByName('bear-body');
  let time = 0;
  return (dt) => {
    time += dt;
    const { travelled, motion } = walk(dt);
    for (const { pivot, paw, offset } of legs) {
      const stride = travelled * 4.4 + offset;
      pivot.rotation.z = Math.sin(stride) * 0.3 * motion;
      paw.position.y = -0.7 + Math.max(0, Math.sin(stride)) * 0.065 * motion;
    }
    body.scale.y = 0.63 + Math.sin(time * 1.35) * 0.009;
    head.rotation.y = Math.sin(time * 0.17) * 0.13;
    head.rotation.z = Math.sin(time * 0.23) * 0.035;
  };
}
