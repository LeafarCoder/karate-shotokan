// Floor light is evaluated in metres. The pattern stays put as the camera
// follows a kata, including when a technique crosses a texture seam.
const light = {
  reator: '', // The deck supplies its own reflected light before foot contact.
  dojo: `
    // A garden opening 4.8 m wide, with a penumbra from the maple and lintel.
    float court=1.-smoothstep(2.1,2.7,abs(p.x+5.7-.58*(p.y+9.)));
    court*=1.-smoothstep(-2.6,.65,p.y);
    float dappling=.68*grain(p*.43)+.32*grain(p*2.7);
    court*=.33+.67*smoothstep(.35,.68,dappling);
    float rail=abs(fract((p.y+.36*p.x)/3.)-.5);
    float paper=smoothstep(.015,.09,rail)*smoothstep(1.2,7.,abs(p.x));
    float edge=max(abs(p.x),abs(p.y));
    float shadeBand=smoothstep(6.7,9.,edge);
    float wallJoint=smoothstep(8.63,9.,edge);
    lit*=vec3(.77,.799,.838)-.26*shadeBand-.21*wallJoint+vec3(.18,.16,.11)*paper;
    lit+=lit*vec3(.38,.34,.254)*court;

    // Reflect the screens across the varnish. At low angles the panel
    // pattern follows the camera, softened by the grain of the boards.
    vec3 ray=normalize(vec3(p.x-cameraPosition.x,cameraPosition.y,p.y-cameraPosition.z));
    vec2 sideDist=(vec2(9.)-sign(ray.xz)*p)/max(abs(ray.xz),vec2(.0001));
    float hit=min(sideDist.x,sideDist.y);
    vec3 screenHit=vec3(p.x,0.,p.y)+ray*hit;
    float along=sideDist.x<sideDist.y?screenHit.z:screenHit.x;
    float pore=grain(p*vec2(8.,.65))-.5;
    float panel=abs(fract((along+.21*pore)/3.)-.5);
    float sheen=smoothstep(.0,.11,panel)*smoothstep(.72,1.9,screenHit.y)
         *(1.-smoothstep(3.43,5.1,screenHit.y));
    float gateway=(1.-smoothstep(1.94,2.92,abs(screenHit.x+5.7)))
         *(1.-smoothstep(-9.,-8.,screenHit.z))*(1.-smoothstep(2.95,4.,screenHit.y));
    float fresnel=pow(max(0.,1.-ray.y),2.);
    lit+=.32*fresnel*(1.+pore*.68)*(vec3(.18,.166,.14)*sheen+vec3(.13,.165,.135)*gateway);
    // Contact at the kamiza plinth, equipment rack and striking post.
    vec2 post=(p-vec2(7.6,-5.))*vec2(4.,4.7);
    lit*=1.-.53*exp(-dot(post,post));
    lit*=1.-.36*(1.-smoothstep(1.5,1.86,abs(p.x)))*(1.-smoothstep(-8.58,-8.13,p.y));
    vec2 rack=(p-vec2(6.85,-8.42))*vec2(1.7,2.45);
    lit*=1.-.42*exp(-dot(rack,rack));
  `,
  ferroviarios: `
    // Project the arched windows and mullions across the one-metre mats.
    float z=p.y+(6.43-p.x)*.36+13.1;
    float bay=abs(mod(z+1.425,2.85)-1.425);
    float across=6.43-p.x;
    float pane=(1.-smoothstep(.81,1.06,bay))*smoothstep(-1.3,-.6,z)*(1.-smoothstep(23.4,24.,z));
    pane*=smoothstep(3.4,3.98,across)*(1.-smoothstep(7.92,8.48,across+bay*bay));
    pane*=.64+.36*smoothstep(.01,.115,bay);
    pane*=.75+.25*smoothstep(.0,.19,abs(across-5.73));
    pane*=.86+.14*smoothstep(.0,.125,abs(bay-.47));
    float tile=grain(floor(p+.5)*3.11);
    lit*=mix(vec3(.64,.7,.785),vec3(.985,1.,1.),smoothstep(-5.4,5.4,p.x))*(.958+.089*tile);
    lit+=lit*vec3(.357,.322,.24)*pane;
    float baseboard=smoothstep(5.96,6.43,abs(p.x));
    float stage=(1.-smoothstep(-12.31,-11.5,p.y))*(1.-smoothstep(4.95,5.53,abs(p.x)));
    lit*=1.-.21*smoothstep(4.5,6.45,abs(p.x))-.35*baseboard-.44*stage;
    lit*=1.-.35*smoothstep(13.45,15.,abs(p.y));
    // A wide, soft reflection from the translucent blinds.
    vec3 ray=normalize(vec3(p.x-cameraPosition.x,cameraPosition.y,p.y-cameraPosition.z));
    float hit=across/max(.01,ray.x);
    float reflectionBay=abs(mod(p.y+ray.z*hit+14.525,2.85)-1.425);
    float sheen=(1.-smoothstep(.7,3.08,abs(ray.y*hit-3.49)))*(1.-smoothstep(.34,1.57,reflectionBay));
    lit+=vec3(.114,.129,.15)*sheen*max(0.,ray.x)*(1.-smoothstep(10.,14.,abs(p.y+ray.z*hit)));
  `,
  natureza: `
    float canopy = grain(p*.14)*.72+grain(p*.47)*.28;
    float open = 1.-smoothstep(1.,6.,length(p-vec2(0.,1.6)));
    float flecks = smoothstep(.37,.68,canopy+open*.11);
    lit *= mix(vec3(.52,.61,.65),vec3(1.,.992,.87),flecks);
    lit *= .82+.21*grain(p*1.6);
    lit = mix(lit,vec3(.19,.27,.25),.28*smoothstep(4.,8.,length(p)));
  `,
  praia: `
    vec2 wind = p*vec2(.65,1.6);
    float dune = grain(wind*.09);
    float sand = grain(wind*.8);
    float ridges = sin(52.*p.y+6.*p.x+14.*dune+4.*sand);
    lit *= vec3(.95,.95,.97)*(.88+.17*dune+.1*sand+.018*ridges*(1.-smoothstep(4.,12.,length(p))));
    float wet=1.-smoothstep(-7.76,-6.32,p.y-.21*sin(p.x*.38)+.39*(sand-.5));
    lit=mix(lit,lit*vec3(.69,.66,.68)+vec3(.065,.04,.06)*dune,wet);
  `,
  vulcao: `
    float heat = 1.-smoothstep(4.,9.,length(p-vec2(-2.8,-7.2)));
    float fissure = 1.-smoothstep(.0,.032,abs(grain(p*.22)-.5));
    lit*=vec3(.88,.9,.98)*(.75+.48*grain(p*.09));
    lit+=vec3(.23,.05,.009)*heat*heat*(.55+fissure);
  `,
  neve: `
    vec2 wind = p*vec2(.12,.27);
    float drift = grain(wind)*.68+grain(wind*3.)*.32;
    float bank = smoothstep(.35,.68,drift);
    lit = mix(lit,vec3(.65,.756,.85),.26);
    lit *= .86+.16*bank;
    lit += vec3(.14,.11,.07)*bank;
    // Warm lantern light lands on the snow without point lights on every material.
    vec2 l0=p-vec2(-9.,-13.), l1=p-vec2(9.,-11.), l2=p-vec2(-10.,4.);
    float d2=min(dot(l0,l0),min(dot(l1,l1),dot(l2,l2)));
    lit=mix(lit,vec3(1.,.693,.34),.39*(1.-smoothstep(.19,3.35,d2)));
    float path = abs(p.x-6.-.23*sin(p.y*.77));
    lit*=1.-.13*(1.-smoothstep(.1,.55,path))*smoothstep(8.,12.,-p.y)*(1.-smoothstep(18.,21.,-p.y));
    for(int i=0;i<2;i++){
      vec2 gate=p-vec2(4.85+float(i)*2.3,-18.);
      lit*=1.-.42*exp(-dot(gate,gate)*4.);
    }
    lit*=1.-.28*(1.-smoothstep(0.,3.9,length((p-vec2(-12.,-30.))*vec2(.7,1.))));
  `,
};

// Soft contact complements the directional shadow. Project the heel and
// forefoot separately so that the heel can lift without lifting the toes.
export function trainingLight(THREE) {
  const feet = Array.from({ length: 4 }, () => new THREE.Vector3(0, 2, 0));
  const body = new THREE.Vector2();
  function track(joints) {
    body.set(joints.pel[0], joints.pel[2]);
    for (const [index, f] of [joints.footL, joints.footR].entries()) {
      for (let j = 0; j < 2; j++) {
        const point = feet[index * 2 + j].fromArray(f.p);
        for (let i = 0; i < 3; i++)
          point.setComponent(
            i,
            point.getComponent(i) - 0.075 * f.u[i] + (j ? 0.134 : -0.019) * f.d[i],
          );
        point.y -= f.soleDrop || 0;
      }
    }
  }
  function apply(material, kind, texture) {
    // Chain the basalt shader, retaining its original rock normals.
    const compile = material.onBeforeCompile.bind(material);
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + '-training-' + kind;
    material.onBeforeCompile = (shader, renderer) => {
      compile(shader, renderer);
      shader.uniforms.contactFeet = { value: feet };
      shader.uniforms.bodyXZ = { value: body };
      shader.uniforms.lightNoise = { value: texture };
      shader.vertexShader =
        'varying vec2 groundXZ;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
        groundXZ=(modelMatrix*vec4(transformed,1.)).xz;
        #include <project_vertex>`,
        );
      if (kind === 'neve')
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
        #ifdef USE_MAP
          // Break up the repeated tracks in the scan with wind-deposited
          // powder. Keep the deliberate trail to the gate legible.
          float driftCover=smoothstep(.33,.63,grain(groundXZ*.39));
          vec3 packed=texture2D(map,vUv).rgb;
          vec3 powder=texture2D(map,mat2(.63,-.52,.52,.63)*vUv).rgb;
          diffuseColor.rgb*=mix(packed,powder,driftCover)*.61+vec3(.39)*.84;
        #endif`,
        );
      if (kind === 'natureza')
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
        #include <map_fragment>
        vec2 patchXZ=groundXZ-vec2(0.,1.6);
        float margin=length(patchXZ)+1.55*(grain(patchXZ*.45)-.5)+.37*(grain(patchXZ*3.)-.5);
        float trail=1.-smoothstep(3.43,4.92,margin);
        float x=groundXZ.x;
        float pathZ=2.6+2.1*sin((x-5.8)*(.18/.65));
        float grit=grain(groundXZ*4.)-.5;
        float wear=abs(groundXZ.y-pathZ)+.65*(grain(groundXZ*.8)-.5)+.37*grit;
        float footpath=(1.-smoothstep(.26,.94,wear))*smoothstep(2.4,4.,x)*(1.-smoothstep(15.,25.,x));
        trail=max(trail,footpath);
        vec3 earth=diffuseColor.rgb*vec3(1.13,1.08,1.18);
        earth*=1.+footpath*(.06+.29*grit);
        diffuseColor.rgb*=vec3(.46,.79,.53);
        diffuseColor.rgb=mix(diffuseColor.rgb,earth,trail);`,
        );
      shader.fragmentShader =
        `
        varying vec2 groundXZ;
        uniform vec3 contactFeet[4];
        uniform vec2 bodyXZ;
        uniform sampler2D lightNoise;
        float grain(vec2 p){return texture2D(lightNoise,p*.125).r;}
        float contact(vec2 p,vec3 heel,vec3 toe){
          vec2 axis=toe.xz-heel.xz;
          float t=clamp(dot(p-heel.xz,axis)/max(.0001,dot(axis,axis)),0.,1.);
          vec3 point=mix(heel,toe,t);
          float h=max(0.,point.y);
          vec2 v=p-point.xz;
          float width=.065+h*.36;
          float d=dot(v,v)/(width*width);
          return (.43*exp(-d)+.18*exp(-d*.17))*exp(-h*12.);
        }
        ` +
        shader.fragmentShader.replace(
          '#include <fog_fragment>',
          `
          vec2 p=groundXZ;
          vec3 lit=gl_FragColor.rgb;
          ${light[kind]}
          vec2 centre=p-bodyXZ;
          float shade=.12*exp(-dot(centre,centre)*2.1)
            +contact(p,contactFeet[0],contactFeet[1])+contact(p,contactFeet[2],contactFeet[3]);
          gl_FragColor.rgb=lit*(1.-min(.73,shade));
          #include <fog_fragment>`,
        );
    };
  }
  return { apply, track };
}

// One draw for a batch of soft contact shadows outside the main shadow map.
export function softShadows(THREE, count) {
  return new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 offset;
        void main(){
          offset=uv-.5;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec2 offset;
        void main(){
          float radius=dot(offset,offset);
          gl_FragColor=vec4(.15,.08,.04,.32*exp(-radius*24.)+.12*exp(-radius*14.));
        }`,
    }),
    count,
  );
}
