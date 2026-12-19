// Mirror the actual camera, including the off-centre lens used by the kata
// sidebar. Clip the reflected view at deck level to exclude the lower gantries.
export function reactorDeck(THREE, group, scene, renderer, width, length) {
  const mirror = new THREE.PerspectiveCamera();
  const target = new THREE.WebGLRenderTarget(512, 288);
  const plane = new THREE.Plane();
  const normal = new THREE.Vector3(0, 1, 0);
  const clip = new THREE.Vector4(),
    corner = new THREE.Vector4();
  const flipY = new THREE.Matrix4().makeScale(1, -1, 1);
  const flipX = new THREE.Matrix4().makeScale(-1, 1, 1);
  const material = new THREE.MeshStandardMaterial({
    color: 0x1e1e2b,
    roughness: 0.65,
    metalness: 0.22,
  });
  const deck = new THREE.Mesh(
    new THREE.PlaneGeometry(width, length).rotateX(-Math.PI / 2),
    material,
  );
  deck.name = 'reactor-deck';
  deck.receiveShadow = true;
  group.add(deck);
  material.addEventListener('dispose', () => target.dispose());
  material.onBeforeCompile = (shader) => {
    shader.uniforms.deckImage = { value: target.texture };
    shader.vertexShader =
      'varying vec4 deckClip; varying vec2 panel;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
      deckClip=gl_Position; panel=position.xz;`,
      );
    shader.fragmentShader =
      'uniform sampler2D deckImage; varying vec4 deckClip; varying vec2 panel;\n' +
      shader.fragmentShader.replace(
        '#include <fog_fragment>',
        `
      vec2 st=deckClip.xy/deckClip.w*.5+.5;
      st.x=1.-st.x;
      float scuff=grain(panel*vec2(1.7,23.))-.5;
      float brush=grain(panel*vec2(5.,65.))-.5;
      float fresnel=pow(1.-clamp(cameraPosition.y/length(vViewPosition),0.,1.),3.);
      vec2 seam=abs(fract(panel/vec2(1.8,1.35))-.5);
      vec2 aa=clamp(fwidth(seam),vec2(.0001),vec2(.2));
      vec2 joint=1.-smoothstep(vec2(.001),.003+aa,seam);
      float bevel=max(joint.x,joint.y);
      st+=vec2(.002*brush,.014*scuff+.009*brush);
      vec2 blur=vec2(0.,.004+.005*fresnel);
      vec3 reflection=.34*texture2D(deckImage,st).rgb;
      reflection+=.22*(texture2D(deckImage,st+blur).rgb+texture2D(deckImage,st-blur).rgb);
      reflection+=.11*(texture2D(deckImage,st+2.6*blur).rgb+texture2D(deckImage,st-2.6*blur).rgb);
      gl_FragColor.rgb=(gl_FragColor.rgb*(.87+.43*scuff+.62*brush)+reflection*(.098+.30*fresnel+.15*brush))*(1.-.28*bevel);
      #include <fog_fragment>`,
      );
  };
  return (camera) => {
    mirror.matrixWorld.multiplyMatrices(flipY, camera.matrixWorld).multiply(flipX);
    mirror.matrixWorld.decompose(mirror.position, mirror.quaternion, mirror.scale);
    mirror.updateMatrixWorld();
    const projection = mirror.projectionMatrix.copy(camera.projectionMatrix);
    const m = projection.elements;
    m[8] *= -1;
    plane.set(normal, 0).applyMatrix4(mirror.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    corner
      .set(Math.sign(clip.x), Math.sign(clip.y), 1, 1)
      .applyMatrix4(mirror.projectionMatrixInverse.copy(projection).invert());
    const dot = clip.dot(corner);
    if (dot <= 0) return;
    clip.multiplyScalar(2 / dot);
    m[2] = clip.x;
    m[6] = clip.y;
    m[10] = clip.z + 1;
    m[14] = clip.w;
    mirror.projectionMatrixInverse.copy(projection).invert();
    const previous = renderer.getRenderTarget();
    const shadows = renderer.shadowMap.autoUpdate;
    deck.visible = false;
    try {
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, mirror);
    } finally {
      renderer.setRenderTarget(previous);
      renderer.shadowMap.autoUpdate = shadows;
      deck.visible = true;
    }
  };
}
