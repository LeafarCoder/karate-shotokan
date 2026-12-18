// Seamless noise shared by the sky, water and floor. Hardware mipmaps
// soften the finer layers at grazing angles and distant horizons.
export function cloudTexture(THREE, random) {
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  const values = new Float32Array(size * size);
  for (let n = 8; n <= size; n *= 2) {
    const grid = Float32Array.from({ length: n * n }, random);
    for (let i = 0; i < values.length; i++) {
      const x = ((i % size) * n) / size,
        y = (Math.floor(i / size) * n) / size;
      const a = Math.floor(x),
        b = (a + 1) % n,
        c = Math.floor(y) * n,
        d = (c + n) % grid.length;
      const u = THREE.MathUtils.smoothstep(x - a, 0, 1),
        v = THREE.MathUtils.smoothstep(y - Math.floor(y), 0, 1);
      values[i] +=
        (((grid[c + a] * (1 - u) + grid[c + b] * u) * (1 - v) +
          (grid[d + a] * (1 - u) + grid[d + b] * u) * v) *
          4) /
        n;
    }
  }
  for (let i = 0; i < values.length; i++) pixels[4 * i] = Math.round(255 * values[i]);
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const skies = {
  praia: [0xffcd93, 0xd58481, 0x444878, 0x885975, 0xffd8a2],
  natureza: [0xe6eee0, 0x9acae0, 0x508acc, 0xa6c0cd, 0xffffff],
  vulcao: [0xa77563, 0x64515a, 0x191f31, 0x211e2c, 0x956258],
  neve: [0xffdec6, 0xc3cedf, 0x628db7, 0xa1adca, 0xffefe5],
};

// Horizontal offset aligns the brightest patch of each panorama to its key light.
// The image contains just the upper hemisphere, from the zenith to the horizon.
const panoramas = {
  praia: ['belfast_sunset', 0.647],
  natureza: ['kloofendal_48d_partly_cloudy', 0.189],
  neve: ['snow_field', 0.69],
  vulcao: ['wasteland_clouds', 0.265],
};
export function createSky(THREE, kind, noise) {
  const [file, azimuth] = panoramas[kind];
  const loaded = { value: 0 };
  const panorama = new THREE.TextureLoader().load(
    new URL('../../images/materials/' + file + '_sky.webp', import.meta.url).href,
    () => {
      loaded.value = 1;
    },
  );
  panorama.wrapS = THREE.RepeatWrapping;
  const [horizon, low, high, shade, light] = skies[kind].map((c) => new THREE.Color(c));
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(151, 36, 22),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        cloudMap: { value: noise },
        panorama: { value: panorama },
        loaded,
        azimuth: { value: azimuth },
        clock: { value: 0 },
        horizon: { value: horizon },
        low: { value: low },
        high: { value: high },
        shade: { value: shade },
        light: { value: light },
      },
      vertexShader: `
    varying vec3 ray;
    void main(){
      ray=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
      fragmentShader: `
    varying vec3 ray;
    uniform sampler2D cloudMap,panorama;
    uniform float loaded,azimuth;
    uniform vec3 horizon,low,high,shade,light;
    uniform float clock;
    void main(){
      vec3 v=normalize(ray);
      float y=max(0.,v.y);
      vec3 col=mix(horizon,low,smoothstep(.0,.106,y));
      col=mix(col,high,smoothstep(.035,.36,y));
      vec2 uv=v.xz/(y+.04)*.058+vec2(.0006*clock,0.);
      float n=texture2D(cloudMap,uv).r*.74+texture2D(cloudMap,uv*2.7).r*.26;
      float cloud=smoothstep(.435,.676,n)*smoothstep(.008,.088,y);
      col=mix(col,mix(light,shade,smoothstep(.42,.72,n)),.69*cloud);
      ${
        kind === 'praia'
          ? `
        float sun=length(v-normalize(vec3(-30.,2.4,-125.)));
        col+=vec3(.17,.082,.036)*exp(-sun*4.)+vec3(.33,.145,.05)*exp(-sun*21.);`
          : ''
      }
      float lon=atan(v.x,-v.z)*.15915494+azimuth;
      float lat=asin(min(1.,y))*.63661977;
      // The longitude jumps by a full turn behind the camera. Prevent the
      // mip selector from sampling the average of the sky at that seam.
      float bias = v.z>0. && abs(v.x)<.005 ? -12. : 0.;
      vec3 sky=texture2D(panorama,vec2(lon+.0012*(n-.5),clamp(lat,.003,.999)),bias).rgb;
      ${
        kind === 'praia'
          ? `
        sky*=vec3(1.07,.83,.76);
        sky+=vec3(.14,.08,.019)*exp(-sun*4.);
        col=mix(col,sky,.74*loaded*smoothstep(0.,.048,y)+.12*loaded);`
          : kind === 'vulcao'
            ? `
        sky=sky*vec3(.67,.47,.39)+vec3(.215,.082,.043)*exp(-y*6.);
        col=mix(col,sky,.65*loaded);
        // Low clouds gather above the pass, leaving a brighter break at the horizon.
        float pass=smoothstep(.57,.98,dot(v.xz,vec2(-.43837,.89879)));
        vec2 vapour=vec2(v.x*.79+clock*.0009,v.y*2.7+.23);
        float ash=texture2D(cloudMap,vapour).r*.68+texture2D(cloudMap,vapour*3.1).r*.32;
        ash+=.105*(texture2D(cloudMap,vapour*11.7).r-.5);
        float storm=smoothstep(.34,.7,ash+y*1.72);
        vec3 clouded=mix(vec3(.575,.499,.445),vec3(.098,.10,.106),storm);
        col=mix(col,clouded,pass*.85);`
            : `
        col=mix(col,sky,.87*loaded*smoothstep(.0,.08,y));`
      }
      gl_FragColor=vec4(col,1.);
    }`,
    }),
  );
  sky.name = 'distant-clouds';
  // Let opaque surfaces hide the expensive sky shader before it runs.
  sky.renderOrder = 100;
  return sky;
}

// Tighter spacing over the first metres resolves the curl of the breakers
// without subdividing the whole ocean at shoreline density.
export function seaGeometry(THREE) {
  const sea = new THREE.PlaneGeometry(400, 200, 192, 104);
  const p = sea.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / 200,
      v = (p.getY(i) + 100) / 200;
    p.setXYZ(i, 20 * u + 180 * u * u * u, -100 + 6 * v + 194 * v * v * v, 0);
  }
  return sea;
}

export function sunsetSea(THREE, noise) {
  // Long waves move towards the beach. Keep the same phase in the surface
  // normals and the mesh so reflected highlights ride the tops of the swells.
  const swell = `
    uniform float clock;
    vec2 phase(vec2 p){
      return vec2(dot(p,vec2(.31,1.08))-1.16*clock,dot(p,vec2(-.49,.81))-.91*clock);
    }
    float offshore(float z){return smoothstep(9.8,15.2,-z);}
    float tidePhase(float x){return 1.04*clock+.31*x+.24*sin(.87*x);}
    float edge(float x){
      float a=tidePhase(x);
      return -8.23+.24*sin(.39*x)+.47*sin(a)+.082*sin(2.*a)+.071*sin(x*2.7+.61*clock);
    }
    float breakerPhase(vec2 p){
      return 2.37*(-8.17-p.y)+2.08*clock+.42*sin(.92*p.x)+.31*cos(1.7*p.x+.72*clock);
    }
  `;
  return new THREE.ShaderMaterial({
    uniforms: { waves: { value: noise }, clock: { value: 0 } },
    vertexShader: `
    ${swell}
    varying vec3 seaPoint;
    void main(){
      seaPoint=(modelMatrix*vec4(position,1.)).xyz;
      seaPoint.y+=offshore(seaPoint.z)*dot(sin(phase(seaPoint.xz)),vec2(.026,.015));
      float distanceToSand=edge(seaPoint.x)-seaPoint.z;
      float crest=smoothstep(.35,1.,sin(breakerPhase(seaPoint.xz)));
      seaPoint.y+=.088*crest*smoothstep(.1,.83,distanceToSand)
        *(1.-smoothstep(1.3,4.7,distanceToSand));
      gl_Position=projectionMatrix*viewMatrix*vec4(seaPoint,1.);
    }`,
    fragmentShader: `
    ${swell}
    varying vec3 seaPoint;
    uniform sampler2D waves, panorama;
    uniform float loaded,azimuth;
    float field(vec2 p){return texture2D(waves,p).r;}
    float strip(float x,float width){
      return 1.-smoothstep(width*.55,width*1.35,abs(x));
    }
    // Intersect a reflected ray with the torii's plane. The horizontal
    // rails only appear when the observer can actually see their reflection.
    float torii(vec3 reflected,vec3 ray){
      float t=(-17.5-seaPoint.z)/min(-.001,reflected.z);
      vec2 p=seaPoint.xy+t*reflected.xy+vec2(5.,0.);
      p.x+=.051*t*clamp(6.*(reflected.x-ray.x),-.8,.8);
      float posts=strip(abs(p.x)-.85,.13)*(1.-smoothstep(2.84,3.,p.y));
      float rails=strip(p.y-2.3,.09)*strip(p.x,1.07)
                 +strip(p.y-3.,.15)*strip(p.x,1.37);
      return min(1.,posts+rails)*step(0.,t)*step(.0,reflected.y)*step(reflected.z,-.001);
    }
    void main(){
      vec3 ray=normalize(seaPoint-cameraPosition);
      vec2 p=seaPoint.xz;
      // Broaden only the distant waves along the line of sight. This keeps
      // some chop when a pixel covers several metres near the horizon.
      vec2 q=vec2(.174*p.x,-3.3*log(-p.y))-vec2(.024,.094)*clock;
      float roll=field(q*.39+vec2(.051*clock,0.))-.5;
      float chop=field(q+roll*.23)-.5;
      float eddy=field(p*vec2(.36,.39)+vec2(.045,-.108)*clock)-.5;
      float micro=field(q*vec2(2.12,2.38)+vec2(-.08,.14)*clock+eddy*.23)-.5;
      float crossChop=field(q*mat2(.39,.66,-1.23,.54)+vec2(.042,.013)*clock)-.5;
      float capillary=texture2D(waves,vec2(p.x*1.72,q.y*3.23)+vec2(-.21,.193)*clock+chop*.39,-.82).r-.5;
      // The shortest capillary waves fade into a softer reflection near the horizon.
      float resolved=smoothstep(.018,.138,-ray.y);
      vec2 slope=offshore(p.y)*(cos(phase(p))*mat2(.008,-.007,.028,.012));
      slope+=vec2(.15*eddy-.107*micro-.13*crossChop-.16*capillary,.26*chop+.15*eddy+.195*micro+.173*crossChop+.135*capillary)*(.49+.51*resolved);
      vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
      vec3 reflected=reflect(ray,normal);
      float fresnel=.07+.93*pow(clamp(1.+dot(ray,normal),0.,1.),5.);
      float skyHeight=max(0.,reflected.y);
      vec3 sky=mix(vec3(.943,.648,.478),vec3(.748,.436,.49),smoothstep(.0,.26,skyHeight));
      sky=mix(sky,vec3(.31,.339,.529),smoothstep(.16,.42,skyHeight));
      // Reuse the active cloud panorama. Fine ripples blur the image and
      // the sky gradient remains available as the map is decoded.
      float lon=atan(reflected.x,-reflected.z)*.15915494+azimuth;
      float lat=asin(min(1.,skyHeight))*.63661977;
      vec3 cloud=texture2D(panorama,vec2(lon,clamp(lat,.003,.999)),.46).rgb;
      sky=mix(sky,cloud*vec3(1.07,.83,.76),loaded*(.15+.28*smoothstep(0.,.079,skyHeight)));
      vec3 sea=mix(vec3(.054,.194,.247),vec3(.105,.373,.404),.54+roll+chop);
      vec3 water=mix(sea,sky,fresnel);
      water+=vec3(.11,.092,.102)*(chop+eddy+micro+.62*capillary);
      // A low sun makes a long path of bright, broken glints on facing slopes.
      vec3 sun=normalize(vec3(-30.,2.4,-125.));
      vec2 separation=reflected.xz-sun.xz;
      float az=dot(separation,separation);
      float flare=exp(-az*45.)*exp(-abs(reflected.y-sun.y)*2.8);
      float glitter=exp(-az*935.-pow(abs(reflected.y-sun.y)*9.,2.));
      water+=vec3(.5,.215,.081)*flare+vec3(1.43,1.01,.57)*glitter;
      water=mix(water,vec3(.296,.106,.088),.75*torii(reflected,ray));
      water=mix(water,vec3(1.,.764,.558),.73*(1.-smoothstep(.005,.063,-ray.y)));

      // Wind-frayed breaking waves spill a lacy wash across the wet sand.
      // Keep the advancing edge continuous, then separate it into cells
      // and streaks that drain back with a different velocity.
      float tide=tidePhase(p.x);
      float depth=edge(p.x)-p.y+.36*eddy+.17*micro+.058*capillary;
      if(depth<0.) discard;
      if(depth<5.4){
        float surge=.5+.5*cos(tide);
        vec2 wash=vec2(p.x+.12*clock,depth-.39*sin(tide-.63));
        float cells=field(wash*vec2(.76,.49)+vec2(micro,eddy)*.39);
        float bubbles=field(wash*vec2(2.04,1.71)+.14*cells+vec2(.04,-.18)*clock);
        float textureFoam=.65*cells+.35*bubbles+.22*eddy;
        float foamWidth=.24+.36*surge+.25*cells;
        float lip=1.-smoothstep(.055,foamWidth,depth+.19*micro);
        float runoff=(1.-smoothstep(.12,1.48,depth+.25*eddy))*(1.-.56*surge);
        float lace=1.-smoothstep(.017,.115,abs(textureFoam-.506));
        float froth=smoothstep(.31,.61,textureFoam);
        float crest=sin(breakerPhase(p)+.68*eddy+.38*micro);
        float breaker=smoothstep(.4,.96,crest+.54*eddy+.27*micro)
          *(1.-smoothstep(1.5,5.25,depth))*smoothstep(.3,.85,depth);
        float foam=lip*(.77+.29*froth)+runoff*(.36*froth+.6*lace)
          +breaker*(.32+.54*froth+.34*lace);
        vec3 shallows=mix(vec3(.673,.445,.316),vec3(.39,.465,.499),smoothstep(.0,1.32,depth));
        water=mix(shallows+.15*flare+.21*glitter+.09*eddy,water,smoothstep(.27,2.4,depth));
        vec3 white=mix(vec3(.865,.868,.88),vec3(1.,.981,.932),.34+.66*bubbles);
        water=mix(water,white,min(1.,foam));
      }
      gl_FragColor=vec4(water,1.);
    }`,
  });
}
