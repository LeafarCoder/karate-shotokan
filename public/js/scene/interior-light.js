// Fixed architectural lighting in metres. Apply to the scenery only, retaining
// the directional shadow and the local fixtures in the standard material.
const dojo = `
  if (room.z < -9.05) {
    // Leaf shadows on the garden path give way to a hazy tree line.
    vec2 sampleXZ=room.xz+room.y*vec2(.57,.34);
    float dappling=.65*texture2D(roomNoise,sampleXZ*.14).r+.35*texture2D(roomNoise,sampleXZ*.57).r;
    float sun=smoothstep(.35,.68,dappling+.072*room.y);
    roomColor*=mix(vec3(.64,.74,.79),vec3(1.44,1.33,1.08),sun);
    roomColor=mix(roomColor,vec3(.76,.815,.76),.51*smoothstep(12.,37.,-room.z));
  } else {
    float edge=max(abs(room.x),abs(room.z));
    float joints=abs(abs(room.x)-abs(room.z));
    float corner=smoothstep(6.6,9.,edge)*(1.-smoothstep(.0,1.9,joints));
    float eave=smoothstep(3.,4.46,room.y);
    float skirting=1.-smoothstep(0.,.42,room.y);
    roomColor*=1.-.33*corner-.37*eave-.33*skirting;
    // The entrance puts a warm highlight on the uprights and the nearest screens.
    float falloff=length((room.xz-vec2(-5.7,-9.))*vec2(.91,.67));
    roomColor+=vec3(.32,.23,.106)*exp(-falloff*.47)*(1.-eave);
  }
`;
const paper = `
  // Diffusion through washi, with soft silhouettes outside the lattice.
  vec2 panel=vec2(room.x+room.z,room.y);
  float branch=texture2D(roomNoise,panel*.116).r;
  float fiber=texture2D(roomNoise,panel*.48).r;
  float shade=smoothstep(.31,.67,branch*.77+fiber*.23);
  float lightBand=smoothstep(1.16,2.52,room.y)*(1.-smoothstep(3.35,4.4,room.y));
  float reveal=abs(fract(panel.x/3.)-.5)*3.;
  float frame=smoothstep(.01,.26,reveal);
  roomColor+=diffuseColor.rgb*vec3(1.,.945,.84)*(.27+.34*shade)*lightBand*frame;
`;
const hall = `
  // Ambient bounce below the window recesses, shadow under the trusses,
  // and a band of occlusion where the wall meets the training mats.
  float zBay=abs(mod(room.z+13.1+1.425,2.85)-1.425);
  float bay=1.-smoothstep(.48,1.53,zBay);
  float east=smoothstep(1.3,6.42,room.x);
  float heightBand=1.-smoothstep(.7,3.8,abs(room.y-3.5));
  float sky=east*heightBand*(.28+.72*bay);
  float skirting=1.-smoothstep(.0,.48,room.y);
  float end=smoothstep(9.8,15.,abs(room.z));
  float truss=smoothstep(4.5,6.2,room.y);
  float ambient=.94-.36*skirting-.29*truss-.18*end;
  ambient-=.15*end*smoothstep(4.,6.38,abs(room.x));
  ambient-=.16*(1.-smoothstep(-6.34,-5.7,room.x));
  roomColor*=max(.34,ambient)+sky*.34;
  roomColor+=sky*vec3(.085,.12,.17);
  float haze=.095*exp(-abs(room.x-6.25)*.23)*heightBand;
  roomColor=mix(roomColor,vec3(.88,.923,1.),haze);
`;

export function lightInterior(group, kind, noise) {
  const done = new Set();
  group.traverse((mesh) => {
    const m = mesh.material;
    if (!m?.isMeshStandardMaterial || m.transparent || done.has(m) || mesh.userData.dojoTopic)
      return;
    if (
      ['dojo-wood-floor', 'ferroviarios-training-floor', 'ferroviarios-blue-perimeter'].includes(
        mesh.name,
      )
    )
      return;
    done.add(m);
    const compile = m.onBeforeCompile.bind(m);
    const variant = m.userData.shoji ? 'paper' : kind;
    const cacheKey = m.customProgramCacheKey() + '-room-' + variant;
    m.customProgramCacheKey = () => cacheKey;
    m.onBeforeCompile = (shader, renderer) => {
      compile(shader, renderer);
      shader.uniforms.roomNoise = { value: noise };
      shader.vertexShader =
        'varying vec3 room;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
        vec4 roomVertex=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          roomVertex=instanceMatrix*roomVertex;
        #endif
        room=(modelMatrix*roomVertex).xyz;
        #include <project_vertex>`,
        );
      shader.fragmentShader =
        'varying vec3 room;\nuniform sampler2D roomNoise;\n' +
        shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `
        vec3 roomColor=gl_FragColor.rgb;
        ${kind === 'dojo' ? dojo : hall}
        ${variant === 'paper' ? paper : ''}
        gl_FragColor.rgb=roomColor;
        #include <dithering_fragment>`,
        );
    };
  });
}
