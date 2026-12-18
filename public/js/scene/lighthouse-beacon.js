// A slow, local coastal beacon: one light and a soft cone, no shadow map.
export function createLighthouseBeacon({ THREE, envGroup, x, y, z }) {
  const rotor = new THREE.Group();
  rotor.name = 'lighthouse-beacon';
  rotor.position.set(x, y, z);
  rotor.rotation.y = Math.PI;
  envGroup.add(rotor);
  const lens = new THREE.Mesh(
    new THREE.SphereGeometry(0.115, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xffefc3 }),
  );
  lens.name = 'lighthouse-lens';
  rotor.add(lens);

  const size = 64,
    pixels = new Uint8Array(size * size * 4);
  for (let py = 0; py < size; py++)
    for (let px = 0; px < size; px++) {
      const distance = Math.hypot(((px + 0.5) / size) * 2 - 1, ((py + 0.5) / size) * 2 - 1);
      const index = (py * size + px) * 4;
      pixels[index] = pixels[index + 1] = pixels[index + 2] = 255;
      pixels[index + 3] = Math.round(Math.max(0, 1 - distance) ** 3 * 255);
    }
  const glow = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat);
  glow.minFilter = glow.magFilter = THREE.LinearFilter;
  glow.needsUpdate = true;
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glow,
      color: 0xffe6ac,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }),
  );
  halo.scale.set(0.9, 0.9, 1);
  rotor.add(halo);

  const length = 24;
  const geometry = new THREE.CylinderGeometry(1.9, 0.045, length, 24, 1, true);
  geometry.rotateX(Math.PI / 2);
  geometry.translate(0, 0, length / 2);
  const beam = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
      vertexShader: `
      varying float beamAlong;
      varying vec3 beamNormal;
      varying vec3 beamView;
      #include <fog_pars_vertex>
      void main() {
        beamAlong=uv.y;
        beamNormal=normalize(normalMatrix*normal);
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        beamView=-mvPosition.xyz;
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
      fragmentShader: `
      varying float beamAlong;
      varying vec3 beamNormal;
      varying vec3 beamView;
      #include <fog_pars_fragment>
      void main() {
        float edge=pow(abs(dot(normalize(beamNormal),normalize(beamView))),.8);
        float alpha=edge*edge*pow(1.-beamAlong,1.65)*.137;
        #ifdef USE_FOG
          #ifdef FOG_EXP2
            alpha*=exp2(-fogDensity*fogDensity*fogDepth*fogDepth*1.442695);
          #else
            alpha*=1.-smoothstep(fogNear,fogFar,fogDepth);
          #endif
        #endif
        gl_FragColor=vec4(1.,.92,.72,alpha);
      }`,
    }),
  );
  beam.name = 'lighthouse-light-beam';
  rotor.add(beam);
  const light = new THREE.SpotLight(0xffedc4, 2.2, length, 0.08, 1, 2);
  light.name = 'lighthouse-beacon-light';
  light.castShadow = false;
  const target = new THREE.Object3D();
  target.position.z = length;
  light.target = target;
  rotor.add(light, target);
  let time = 0;
  return (dt) => {
    time = (time + dt) % 30;
    rotor.rotation.y = Math.PI + (time * Math.PI * 2) / 30;
  };
}
