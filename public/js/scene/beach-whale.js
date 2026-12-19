import { sprayCloud } from './coastal-surf.js';

// Only the upper back breaks the surface. The ocean depth buffer hides
// the submerged part of the animal as it pitches forward into its dive.
export function surfacingWhale({ THREE, group, sea, random }) {
  const { waves, wake } = sea.material.uniforms;
  const clock = { value: 0 };
  const geometry = new THREE.SphereGeometry(1, 64, 32);
  const p = geometry.attributes.position;
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const girth = 1 + 0.24 * u;
    const sheen = 0.65 + 0.35 * y + 0.038 * Math.cos(23 * u + 5 * z);
    p.setXYZ(
      i,
      6.1 * u,
      1.31 * y * girth - 0.87 * u * u + 0.1 * Math.exp(-52 * (u + 0.37) ** 2),
      1.36 * z * girth,
    );
    colors.push(0.071 * sheen, 0.113 * sheen, 0.15 * sheen);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  // The crossing lies beyond the dunes' fog cutoff. Blend in sunset haze
  // on the wet skin while retaining a silhouette against the open water.
  const skin = { fog: false, emissive: 0x574348, roughness: 0.32 };
  const back = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ ...skin, vertexColors: true }),
  );
  back.name = 'whale-back';
  const finShape = new THREE.Shape();
  finShape.moveTo(-0.7, 0);
  finShape.quadraticCurveTo(-0.22, 0.13, -0.54, 0.59);
  finShape.bezierCurveTo(-0.1, 0.56, 0.14, 0.16, 0.96, 0);
  const fin = new THREE.Mesh(
    new THREE.ExtrudeGeometry(finShape, {
      depth: 0.07,
      bevelSize: 0.035,
      bevelThickness: 0.03,
      bevelSegments: 2,
    }),
    new THREE.MeshStandardMaterial({ ...skin, color: 0x101b23 }),
  );
  fin.position.set(-2.2, 0.92, -0.035);
  back.add(fin);
  group.add(back);

  const smooth = THREE.MathUtils.smoothstep;
  const startX = -24.5,
    depth = -126;
  function pose(t) {
    const rise = smooth(t, 0, 2.1) * (1 - smooth(t, 3.8, 6.6));
    back.position.set(startX + 1.31 * t, -1.98 + 1.38 * rise, depth);
    back.rotation.z = 0.09 - 0.27 * smooth(t, 2.45, 5.25);
  }
  // Release from the moving blowhole. Once airborne the fine mist travels
  // with the breeze, while heavier drops fall back past the animal.
  const seeds = [],
    origins = [];
  for (let i = 0; i < 530; i++) {
    const birth = 1.83 + random() * 1.08;
    pose(birth);
    const point = new THREE.Vector3(2.48, 1.04, 0).applyEuler(back.rotation).add(back.position);
    origins.push(
      point.x - startX,
      point.y,
      birth,
      i < 300 ? 0.11 + random() * 0.28 : 0.018 + random() * 0.045,
    );
    seeds.push(random(), random(), random(), random());
  }
  const blow = sprayCloud(
    THREE,
    'whale-blow',
    { clock, waves },
    origins,
    seeds,
    new THREE.Sphere(new THREE.Vector3(6, 2, 0), 7),
    `
        float age=max(0.,clock-origin.z);
        float mist=step(.1,origin.w);
        vec2 p=vec2(origin.x,0.)+age*(vec2(.34,0.)+(.5-seed.zw)*1.88);
        float h=origin.y+age*(6.25+2.05*seed.x-4.9*age);
        float fade=1.-smoothstep(.62,1.55,age);
        opacity=smoothstep(.0,.017,age)*fade*mix(.65,.21,mist);
        light=.93+.13*seed.y;
    `,
  );
  blow.position.set(startX, 0, depth);
  group.add(blow);
  return (t) => {
    pose(t);
    clock.value = t;
    wake.value.set(back.position.x, depth, smooth(t, 0.72, 2) * (1 - smooth(t, 4.6, 7.8)));
  };
}
