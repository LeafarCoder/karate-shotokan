import { winterHeight } from './winter-mountains.js';
import { softShadows } from './training-light.js';
import { detailGeometry } from './detail-geometry.js';

// A mountain hare bounds between the trees, pauses with ears upright,
// then pushes off again. The paws extend forward just before touchdown.
export function snowHare({ THREE, group }) {
  const fur = 0xf5f2e7,
    shadowFur = 0xc6c7cb,
    black = 0x26202a;
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    transparent: true,
  });
  function oval(parts, color, x, y, z, w, h, d, angle = 0) {
    parts.add(new THREE.SphereGeometry(1, 14, 10).scale(w, h, d).rotateZ(angle), color, x, y, z);
  }
  function joint(parts, parent, x, y, z) {
    const part = new THREE.Mesh(parts.finish(), material);
    part.position.set(x, y, z);
    parent.add(part);
    return part;
  }
  const bodyParts = detailGeometry(THREE);
  oval(bodyParts, fur, 0, 0, 0, 0.255, 0.145, 0.12, -0.1);
  oval(bodyParts, fur, -0.235, 0.035, 0, 0.074, 0.056, 0.055, 0.46);
  const body = joint(bodyParts, group, 0, 0, 0);
  body.name = 'snow-hare';
  const face = detailGeometry(THREE);
  oval(face, fur, 0, 0, 0, 0.125, 0.11, 0.094);
  oval(face, fur, 0.087, -0.034, 0, 0.077, 0.055, 0.069);
  oval(face, 0x64525a, 0.155, -0.019, 0, 0.013, 0.012, 0.02);
  for (const s of [-1, 1]) oval(face, black, 0.058, 0.02, s * 0.08, 0.018, 0.021, 0.012);
  const head = joint(face, body, 0.18, 0.103, 0);
  const limbs = [];
  for (const s of [-1, 1]) {
    const ear = detailGeometry(THREE);
    oval(ear, black, 0, 0.114, 0, 0.035, 0.135, 0.021);
    oval(ear, fur, 0, 0.101, 0, 0.038, 0.12, 0.024);
    oval(ear, 0xd39890, 0.008, 0.113, s * 0.015, 0.022, 0.088, 0.012);
    const rear = detailGeometry(THREE);
    oval(rear, shadowFur, 0, 0, 0, 0.115, 0.126, 0.075);
    oval(rear, fur, 0.026, -0.112, 0, 0.105, 0.032, 0.04, 0.05);
    const front = detailGeometry(THREE);
    oval(front, shadowFur, 0, -0.045, 0, 0.037, 0.081, 0.033);
    oval(front, fur, 0.028, -0.113, 0, 0.058, 0.024, 0.031);
    limbs.push({
      s,
      ear: joint(ear, head, -0.038, 0.052, 0.035 * s),
      rear: joint(rear, body, -0.136, -0.025, s * 0.075),
      front: joint(front, body, 0.14, -0.037, s * 0.068),
    });
  }
  const shadow = softShadows(THREE, 1);
  shadow.setMatrixAt(0, new THREE.Matrix4());
  group.add(shadow);
  return (t) => {
    const time = t - Math.min(1.5, Math.max(0, t - 2.5));
    const stride = time / 0.5;
    const phase = Math.min(1, (stride - Math.floor(stride)) / 0.86);
    const leap = 4 * phase * (1 - phase);
    const alert =
      THREE.MathUtils.smoothstep(t, 2.5, 2.88) * (1 - THREE.MathUtils.smoothstep(t, 3.62, 4));
    const x = -14.4 + 1.52 * (Math.floor(stride) + phase),
      z = -8.55 + 0.33 * Math.sin(x * 0.72);
    const ground = winterHeight(x, z);
    material.opacity =
      THREE.MathUtils.smoothstep(t, 0, 0.4) * (1 - THREE.MathUtils.smoothstep(t, 7.6, 8));
    body.position.set(x, ground + 0.171 + 0.224 * leap + 0.065 * alert, z);
    body.rotation.z = 0.48 * alert + 0.43 * leap * (1 - 2 * phase);
    body.scale.set(1 + 0.14 * leap, 1, 1);
    head.rotation.set(
      0,
      0.37 * alert * Math.sin(t * 7),
      -0.64 * body.rotation.z + 0.044 * Math.sin(14 * t),
    );
    for (const { ear, rear, front, s } of limbs) {
      ear.rotation.set(s * 0.23, 0, 0.72 + 0.58 * leap - 0.94 * alert + s * 0.12 * Math.sin(8 * t));
      rear.rotation.z = -leap * (1.34 - phase) + 0.16 * alert;
      front.rotation.z = leap * (2.5 * phase - 0.69) + 0.5 * alert;
    }
    shadow.position.set(x, ground + 0.018, z);
    shadow.scale.set(1.42 + 0.37 * leap, 1, 0.62 + 0.36 * leap).multiplyScalar(material.opacity);
  };
}
