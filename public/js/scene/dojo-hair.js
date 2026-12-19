import { profileReady, profileTexture, profiles } from './dojo-profile.js';
import { portraitTexture, portraits } from './dojo-portrait.js';

// Small swatches measured above each portrait's hairline. Reflect and
// repeat along the comb direction without including forehead or backdrop.
const swatches = {
  part: [215, 23, 58, 18],
  puff: [626, 20, 60, 14],
  braid: [1046, 23, 70, 19],
  crew: [217, 437, 68, 16],
  quiff: [625, 436, 67, 13],
  fade: [1050, 436, 71, 13],
  chignon: [214, 855, 70, 14],
  buzz: [634, 855, 78, 13],
  ponytail: [1053, 854, 67, 12],
};
// Interior patches on the side sheet, excluding the background and ties.
// Use rest-space positions so colour stays attached during the swing.
const bundles = {
  puff: [478, 108, 39, 68],
  chignon: [50, 1017, 28, 38],
  braid: [915, 357, 12, 16],
  ponytail: [867, 1162, 19, 49],
};
export function finishDojoHair(THREE, hair, cut, id) {
  const cropped = cut === 'buzz' || cut === 'crew';
  const textured = cut === 'fade' || cut === 'puff' || cut === 'buzz';
  const bundle = bundles[cut];
  const patch = new THREE.Vector4(...swatches[cut]);
  const texture = portraitTexture(THREE);
  hair.customProgramCacheKey = () =>
    'dojo-strands-' +
    [cropped, textured, cut === 'crew', cut === 'fade', Boolean(bundle)].join('-');
  hair.onBeforeCompile = (shader) => {
    const { eyes, hairline } = portraits[id];
    const [ear, eye] = profiles[id];
    if (bundle) shader.uniforms.bundle = { value: new THREE.Vector4(...bundle) };
    shader.uniforms.sideAnchor = { value: new THREE.Vector2(ear, eye) };
    shader.uniforms.sideAtlas = { value: profileTexture(THREE) };
    shader.uniforms.profileReady = profileReady;
    shader.uniforms.roots = { value: new THREE.Vector2(eyes[0], hairline) };
    shader.uniforms.hairPatch = { value: patch };
    shader.uniforms.hairAtlas = { value: texture };
    shader.vertexShader =
      'attribute vec3 comb; varying vec4 vComb; varying vec3 strandPoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vComb=vec4(comb.xy,abs(comb.z),step(0.,comb.z)); strandPoint=position*1000.;',
      );
    shader.fragmentShader =
      `
      varying vec4 vComb;
      varying vec3 strandPoint;
      uniform vec2 roots,sideAnchor;
      uniform vec4 bundle;
      uniform sampler2D sideAtlas;
      uniform float profileReady;
      uniform vec4 hairPatch;
      uniform sampler2D hairAtlas;
    ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      // Classify scalp versus free locks per vertex so multisampling
      // at t=0 cannot mistake the hairline for a fully opaque lock.
      float t=vComb.z;
      float az=atan(vComb.y,vComb.x);
      float flow=az+.043*sin(az*8.+t*4.)+.025*sin(az*17.-t*3.);
      float stripe=flow*(vComb.w<.5?13.:148.);
      float phase=stripe+.71*sin(stripe*1.41+t*2.7);
      float thread=.5*sin(phase)+.29*sin(phase*2.37)+.21*cos(phase*4.11);
      float closeUp=1.-smoothstep(.85,3.8,fwidth(stripe));
      vec2 tile=vec2(flow*(vComb.w<.5?.42:1.75),t*2.35+.3*sin(az*4.));
      vec2 pixel=hairPatch.xy+hairPatch.zw*(1.-4.*abs(fract(tile)-.5));
      vec3 sampleHair=texture2D(hairAtlas,vec2(pixel.x,1254.-pixel.y)/1254.).rgb;

      // Retain the tint and volume shading of each lock.
      vec3 fibers=clamp(sampleHair,.025,.56)*vColor.rgb;
      ${cut === 'crew' ? 'fibers=mix(fibers,vec3(dot(fibers,vec3(.29,.57,.14))),.88);' : ''}
      diffuseColor.rgb=mix(diffuseColor.rgb,fibers,${cropped ? '.57' : '.45'});
      diffuseColor.rgb*=1.+thread*closeUp*.32;
      ${
        textured
          ? `
        float twist=2.3*sin(az*53.+t*36.)+1.6*cos(t*71.-az*11.);
        float fuzz=sin(phase*1.45+t*93.+twist)*sin(t*127.+phase*.26-twist);
        diffuseColor.rgb*=1.+.33*fuzz*(1.-smoothstep(.6,3.6,fwidth(t)*120.));
      `
          : ''
      }
      // Match the photographic roots on the skin and the first few
      // millimetres of growth. Keep the 3D groom at glancing angles.
      if(vComb.w>.5) {
        float edge=.014+.007*sin(az*33.)+.012*thread*closeUp;
        float rootOpacity=smoothstep(edge,edge+.09,t+.032*thread*closeUp);
        if(rootOpacity<.12) discard;
        diffuseColor.a*=rootOpacity;
        vec2 hairUV=roots+vec2(strandPoint.x*1.56,(72.-strandPoint.y)*1.18);
        hairUV.y=max(roots.y-30.,hairUV.y);
        vec3 rootColor=texture2D(hairAtlas,vec2(hairUV.x,1254.-hairUV.y)/1254.).rgb;
        float photo=(1.-smoothstep(54.,73.,abs(strandPoint.x)))*
          smoothstep(44.,74.,strandPoint.z)*(1.-smoothstep(77.,101.,strandPoint.y));
        vec2 temple=roots+vec2(54.,51.);
        vec3 skin=texture2D(hairAtlas,vec2(temple.x,1254.-temple.y)/1254.).rgb;
        float fadeLength=mix(${cut === 'fade' || cut === 'buzz' ? '.36' : '.18'},.095,smoothstep(30.,78.,strandPoint.z));
        float taper=smoothstep(.0,fadeLength,t+.04*thread*closeUp);
        diffuseColor.rgb=mix(skin*.87,diffuseColor.rgb,.32+.68*taper);
        diffuseColor.rgb=mix(diffuseColor.rgb,rootColor*vec3(1.18,1.20,1.22),photo);
        // Follow the sweep above and behind the ear, keeping the
        // physical strands at the outline and out of neighbouring tiles.
        vec2 lateral=sideAnchor+vec2(strandPoint.z*.97,-strandPoint.y*1.005);
        vec2 cell=floor(sideAnchor/418.)*418.;
        lateral=clamp(lateral,cell+6.,cell+412.);
        vec3 sideHair=texture2D(sideAtlas,vec2(lateral.x,1254.-lateral.y)/1254.).rgb;
        float above=smoothstep(5.,23.,strandPoint.y);
        float behind=1.-smoothstep(-42.,-20.,strandPoint.z);
        float margin=1.-smoothstep(40.,73.,strandPoint.z);
        float cover=max(above,behind)*margin*smoothstep(14.,42.,abs(strandPoint.x));
        float strands=1.+thread*closeUp*.035;
        diffuseColor.rgb=mix(diffuseColor.rgb,sideHair*strands*1.17,.98*profileReady*cover);
      }${
        bundle
          ? `else {
        // Curly bundles have an elliptical silhouette, long locks have
        // their own comb coordinates. Both stay inside the sampled patch.
        bool gathered=bundle.z>24.;
        vec2 st=gathered?vec2((strandPoint.z+135.)/55.,(bundle.z>32.?39.:-9.)-strandPoint.y)
          :vec2(vComb.y,1.-4.*abs(fract(t*2.)-.5));
        if(gathered)st.y/=bundle.z>32.?70.:49.;
        vec2 p=bundle.xy+clamp(st,-1.,1.)*bundle.zw;
        vec3 tiedHair=texture2D(sideAtlas,vec2(p.x,1254.-p.y)/1254.).rgb;
        float weight=gathered?smoothstep(52.,82.,-strandPoint.z):.72;
        diffuseColor.rgb=mix(diffuseColor.rgb,tiedHair*(1.22+.12*thread*closeUp),.81*weight*profileReady);
      }`
          : ''
      }

    `,
        )
        .replace(
          '#include <tonemapping_fragment>',
          `
      // A soft broken highlight running across the direction of growth.
      float sheen=pow(max(0.,dot(normal,normalize(vec3(.26,.64,.73)))),8.);
      gl_FragColor.rgb+=sheen*(.62+.38*thread*closeUp)*${textured ? '.022' : '.062'};
      #include <tonemapping_fragment>
    `,
        );
  };
}

// Comb the hair from the temples, forehead and nape into a high tie. The
// angular coordinate follows a lock all the way along each swept surface.
export function createDojoHair(THREE, base) {
  const head = base.head;
  head.name = 'dojo-student-hair';

  const tie = new THREE.Group();
  tie.name = 'dojo-student-ponytail';
  head.add(tie);
  tie.position.set(0, 0.005, -0.121);
  const hair = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.56,
    side: THREE.DoubleSide,
  });
  finishDojoHair(THREE, hair, 'ponytail', 'mat');
  const point = new THREE.Vector3();
  function locks(group, strands, steps, sample) {
    const geometry = new THREE.BufferGeometry();
    const count = strands * (steps + 1);
    const positions = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    const colors = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    const grain = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    const indices = [];
    for (let i = 0; i < strands; i++) {
      const a = (i * Math.PI * 2) / strands;
      const sheen =
        0.88 + 0.21 * Math.cos(17 * a) + 0.14 * Math.sin(39 * a) + 0.16 * Math.cos(7 * a);
      for (let j = 0; j <= steps; j++) {
        const k = j * strands + i;
        sample(point, a, j / steps);
        grain.setXYZ(k, Math.cos(a), Math.sin(a), -(j + 0.01) / steps);
        positions.setXYZ(k, point.x, point.y, point.z);
        colors.setXYZ(k, 0.19 * sheen, 0.138 * sheen, 0.106 * sheen);
        if (!j) continue;
        const next = j * strands + ((i + 1) % strands);
        indices.push(k - strands, next - strands, k, k, next - strands, next);
      }
    }
    geometry.setIndex(indices);
    geometry.setAttribute('position', positions);
    geometry.setAttribute('color', colors);
    geometry.setAttribute('comb', grain);
    geometry.computeVertexNormals();
    group.add(new THREE.Mesh(geometry, hair));
  }
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.019, 0.022, 0.016, 32),
    new THREE.MeshStandardMaterial({ color: 0x251d22, roughness: 0.87 }),
  );
  band.rotation.x = -1.38;
  tie.add(band);
  const tail = new THREE.Group();
  tail.name = 'dojo-ponytail-locks';
  tie.add(tail);
  // The locks share a centreline at the ribbon, then fan out and taper
  // independently, with a loose outer layer near the tips.
  for (let lock = 0; lock < 13; lock++) {
    const theta = lock * 2.4;
    const spread = lock === 0 ? 0 : lock < 5 ? 0.019 : 0.031;
    const length = lock === 0 ? 1 : 0.83 + 0.16 * Math.sin(theta * 3);
    locks(tail, 16, 30, (p, a, t) => {
      const u = t * length;
      const turn = (Math.PI / 2) * (1 - Math.exp(-14 * u));
      const flare = (0.28 + 0.72 * (1 - Math.exp(-14 * u))) * (1 - 0.62 * u);
      const r =
        (lock === 0 ? 0.034 : 0.019) * flare * (1 - t ** 3) * (1 + 0.075 * Math.sin(7 * a + 4 * t));
      const angle = theta + 0.9 * u;
      const offset = spread * flare;
      const depth = Math.cos(angle) * offset + Math.cos(a) * r;
      p.set(
        0.019 * Math.sin(5 * u) +
          Math.sin(angle) * offset +
          Math.sin(a) * r +
          0.021 * t * t * Math.sin(theta * 2 + 3 * t),
        0.012 * (1 - Math.exp(-12 * u)) - 0.272 * u ** 1.24 + depth * Math.cos(turn),
        -0.045 * (1 - Math.exp(-10 * u)) -
          0.019 * Math.sin(7 * u) -
          depth * Math.sin(turn) +
          0.011 * t * Math.sin(10 * u + theta),
      );
    });
  }

  const swing = createHairSpring(THREE, head, tie.position);
  function update(dt) {
    const { pitch, sway, dp, ds } = swing(dt);
    tail.rotation.set(pitch, 0, sway);
    // Outer locks trail the heavier core as the direction reverses.
    for (let i = 1; i < tail.children.length; i++) {
      const lag = i * 0.0016;
      tail.children[i].rotation.set(-lag * dp, 0, -lag * ds);
    }
  }
  return { head, update, fit: base.fit };
}

export function createHairSpring(THREE, head, anchor, stiffness = 1, response = 1) {
  // Damped angular springs in the head frame. Acceleration of the tie
  // excites the swing, including when she turns to look along the kick.
  const previous = new THREE.Vector3(),
    velocity = new THREE.Vector3();
  const pivot = new THREE.Vector3(),
    speed = new THREE.Vector3(),
    impulse = new THREE.Vector3();
  const inverse = new THREE.Quaternion();
  const gravity = new THREE.Vector3();
  const damping = Math.sqrt(stiffness);
  let pitch = 0,
    sway = 0,
    dp = 0,
    ds = 0;
  function update(dt) {
    pivot.copy(anchor).multiply(head.scale).applyQuaternion(head.quaternion).add(head.position);
    inverse.copy(head.quaternion).invert();
    gravity.set(0, -1, 0).applyQuaternion(inverse);
    // Let the tail lie along the back in the deep forward stretch.
    const drape = -0.29 * Math.max(0, gravity.z);
    if (!dt || dt > 0.12) {
      pitch = drape;
      sway = dp = ds = 0;
      velocity.setScalar(0);
    } else {
      speed.subVectors(pivot, previous).divideScalar(dt);
      impulse.subVectors(speed, velocity).applyQuaternion(inverse).multiplyScalar(response);
      velocity.copy(speed);
      const clamp = THREE.MathUtils.clamp;
      dp += clamp(impulse.z * 2.6 - impulse.y * 1.25, -3, 3);
      ds -= clamp(impulse.x * 2.8, -3, 3);
      const steps = Math.ceil(dt * 120),
        h = dt / steps;
      for (let i = 0; i < steps; i++) {
        dp -= (92 * stiffness * (pitch - drape) + 8.5 * damping * dp) * h;
        ds -= (72 * stiffness * sway + 7.5 * damping * ds) * h;
        pitch = clamp(pitch + dp * h, drape - 0.12, 0.55);
        sway = clamp(sway + ds * h, -0.57, 0.57);
      }
    }
    previous.copy(pivot);
    return { pitch, sway, dp, ds };
  }
  return update;
}
