import { capeOffset, reefs, surfPhase } from './coastal-surf.js';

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

// Project one wind-driven layer onto the sky and its reflection. Perspective
// compresses the distant banks into ribbons, with small gaps near the sun.
const sunsetClouds = `
  vec3 sunsetClouds(vec3 clearSky, vec3 ray, sampler2D fieldMap, float time){
    float h=max(0.,ray.y);
    vec2 p=ray.xz*vec2(.132,.178)/(h+.074)+vec2(.00089*time+.19,.37);
    float bank=texture2D(fieldMap,p*.49).r;
    p+=.045*(bank-.5);
    float broken=texture2D(fieldMap,p*1.52,-.65).r;
    float tuft=texture2D(fieldMap,p*3.86,-.8).r;
    float detail=texture2D(fieldMap,p*11.41,-1.).r;
    float density=bank*.46+broken*.27+tuft*.17+detail*.10;
    float coverage=smoothstep(.514,.554,density)*smoothstep(.006,.029,h);
    // Thin sunlit edges, a golden underside and cooler shadows higher up.
    float glow=pow(max(0.,dot(ray,normalize(vec3(-30.,2.4,-125.)))),4.);
    float depth=smoothstep(.53,.65,density);
    float sunward=texture2D(fieldMap,p*.49-vec2(.004,.016)).r;
    float relief=clamp(.52+4.8*(bank-sunward)+1.4*(tuft-.5)+.73*(detail-.5),0.,1.);
    float highCloud=smoothstep(.045,.51,h);
    vec3 core=mix(vec3(.871,.335,.167),vec3(.34,.242,.356),highCloud);
    vec3 lit=mix(vec3(1.,.61,.27),vec3(1.,.489,.364),highCloud);
    vec3 edge=mix(vec3(1.,.64,.41),vec3(1.,.876,.55),glow);
    vec3 body=mix(lit,core,clamp(.78*depth+.47*relief,0.,1.));
    body+=vec3(.09,.073,.019)*glow;
    vec3 cloud=mix(edge,body,smoothstep(.523,.572,density));
    return mix(clearSky,cloud,coverage*.95);
  }
`;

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
      // The outer ridge and the distant ocean extend beyond the sky sphere.
      ${kind === 'vulcao' || kind === 'praia' ? 'gl_Position.z=gl_Position.w;' : ''}
    }`,
      fragmentShader: `
    varying vec3 ray;
    uniform sampler2D cloudMap,panorama;
    uniform float loaded,azimuth;
    uniform vec3 horizon,low,high,shade,light;
    uniform float clock;
    ${kind === 'praia' ? sunsetClouds : ''}
    void main(){
      vec3 v=normalize(ray);
      float y=max(0.,v.y);
      vec3 col=mix(horizon,low,smoothstep(.0,.106,y));
      col=mix(col,high,smoothstep(.035,.36,y));
      vec2 uv=v.xz/(y+.04)*.058+vec2(.0006*clock,0.);
      float n=texture2D(cloudMap,uv).r*.74+texture2D(cloudMap,uv*2.7).r*.26;
      float cloud=smoothstep(.435,.676,n)*smoothstep(.008,.088,y);
      col=mix(col,mix(light,shade,smoothstep(.42,.72,n)),.69*cloud);
      float lon=atan(v.x,-v.z)*.15915494+azimuth;
      float lat=asin(min(1.,y))*.63661977;
      // The longitude jumps by a full turn behind the camera. Prevent the
      // mip selector from sampling the average of the sky at that seam.
      float bias = v.z>0. && abs(v.x)<.005 ? -12. : 0.;
      vec3 sky=texture2D(panorama,vec2(lon+.0012*(n-.5),clamp(lat,.003,.999)),bias).rgb;
      ${
        kind === 'praia'
          ? `
        float sun=length(v-normalize(vec3(-30.,2.4,-125.)));
        vec3 clearSky=mix(vec3(1.,.697,.384),vec3(.96,.578,.502),smoothstep(.0,.13,y));
        clearSky=mix(clearSky,vec3(.289,.372,.58),smoothstep(.055,.41,y));
        clearSky=mix(clearSky,sky,.15*loaded);
        clearSky+=vec3(.31,.237,.104)*exp(-sun*4.)+vec3(.29,.194,.13)*exp(-sun*21.);
        col=sunsetClouds(clearSky,v,cloudMap,clock);`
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
export const seaCenterZ = -106.6;
export function seaGeometry(THREE) {
  function axis(n, at, lo, hi) {
    const values = [at(0)];
    for (let i = 1; i <= n; i++) {
      const start = values[values.length - 1],
        end = at(i / n);
      const steps = end > lo && start < hi ? Math.ceil((end - start) / 0.41) : 1;
      for (let j = 1; j <= steps; j++) values.push(start + ((end - start) * j) / steps);
    }
    return values;
  }
  const east = axis(96, (t) => 20 * t + 180 * t ** 3, 27 + capeOffset, 46 + capeOffset);
  const xs = east
    .slice(1)
    .reverse()
    .map((x) => -x)
    .concat(east);
  // Extend the shallow end to the edge of the six-metre practice area.
  const zs = axis(104, (t) => -6 - 6.6 * (1 - t) - 194 * (1 - t) ** 3, -32, -14);
  const sea = new THREE.PlaneGeometry(400, 200, xs.length - 1, zs.length - 1);
  const p = sea.attributes.position;
  const distance = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = xs[i % xs.length],
      z = zs[Math.floor(i / xs.length)];
    p.setXYZ(i, x, seaCenterZ - z, 0);
    // Precompute the distance to the breakers instead of searching for
    // individual rocks in the water shader on every frame.
    let squaredDistance = 12 ** 2;
    for (const [rx, rz] of reefs)
      squaredDistance = Math.min(squaredDistance, (x - rx) ** 2 + (z - rz) ** 2);
    distance[i] = Math.sqrt(squaredDistance);
  }
  sea.setAttribute('reefDistance', new THREE.BufferAttribute(distance, 1));
  return sea;
}

export function sunsetSea(THREE, noise) {
  // Long waves move towards the beach. Keep the same phase in the surface
  // normals and the mesh so reflected highlights ride the tops of the swells.
  const swell = `
    uniform float clock;
    ${surfPhase}
    varying float reef;
    // Gently bend each train of swells so their intersections drift apart.
    const mat2 direction=mat2(.31,-.49,1.08,.81);
    const mat2 current=mat2(.18,.12,-.07,.15);
    const vec2 bend=vec2(.93,1.16);
    const vec2 height=vec2(.026,.015);
    vec2 driftPhase(vec2 p){return current*p-vec2(.24,.31)*clock;}
    vec2 phase(vec2 p,vec2 drift){
      return direction*p-vec2(1.16,.91)*clock+bend*sin(drift);
    }
    float offshore(float z){return smoothstep(9.8,15.2,-z);}
    // Alongshore variation in arrival time, wave strength and sand contours.
    // Interpolate the unwrapped cycle so a crest never jumps at a mesh edge.
    varying vec3 shore;
    float reach(float cycle){
      float t=fract(cycle);
      return smoothstep(.0,.34,t)*(1.-smoothstep(.34,1.,t));
    }
    float wetEdge(vec3 wave){
      return wave.z+reach(wave.x)*(.98+1.62*wave.y);
    }
    float breakerPhase(vec3 wave,float z){
      return 6.283185*(wave.x+(wave.z-z)*.189-.038);
    }
  `;
  return new THREE.ShaderMaterial({
    // Let the sand show through the thin film at the end of each run-up.
    transparent: true,
    uniforms: {
      waves: { value: noise },
      clock: { value: 0 },
      wake: { value: new THREE.Vector3() },
    },
    vertexShader: `
    ${swell}
    varying vec3 seaPoint;
    attribute float reefDistance;
    void main(){
      reef=reefDistance;
      seaPoint=(modelMatrix*vec4(position,1.)).xyz;
      seaPoint.y+=offshore(seaPoint.z)*dot(sin(phase(seaPoint.xz,driftPhase(seaPoint.xz))),height);
      shore=vec3(0.);
      if(seaPoint.z>-17.){
        float x=seaPoint.x;
        float cycle=.216*clock+.031*x+.121*sin(.59*x+.37*clock)
          +.045*sin(1.32*x-.29*clock)+.053*sin(.64*clock);
        float power=.51+.26*sin(.74*clock-.25*x)+.17*cos(.63*x+.44*clock)
          +.06*sin(1.74*x-.58*clock);
        shore=vec3(cycle,power,-9.13+.21*sin(.48*x)+.085*sin(1.64*x));
        float depth=wetEdge(shore)-seaPoint.z;
        float crest=smoothstep(.48,1.,cos(breakerPhase(shore,seaPoint.z)));
        seaPoint.y+=(.051+.108*power)*crest*smoothstep(.04,.77,depth)
          *(1.-smoothstep(1.45,4.65,depth));
      }
      if(reef<11.){
        float age=mod(waveAge(seaPoint.xz)+1.,period)-1.;
        float lift=exp(-age*age*6.);
        seaPoint.y+=(.53*lift-.055)*(1.-smoothstep(1.,11.,reef));
      }
      // Stretch only the outer water, beyond the whale. Project the distant
      // water just inside the far plane, keeping the near shore at real depth.
      seaPoint.xz*=1.+10.*smoothstep(142.,198.,length(seaPoint.xz));
      gl_Position=projectionMatrix*viewMatrix*vec4(seaPoint,1.);
      gl_Position.z=min(gl_Position.z,.99999*gl_Position.w);
    }`,
    fragmentShader: `
    ${swell}
    varying vec3 seaPoint;
    uniform sampler2D waves, panorama;
    uniform vec3 wake;
    uniform float loaded,azimuth;
    ${sunsetClouds}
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
      vec2 q=vec2(p.x,-15.7*log(-p.y));
      // Large, slow currents bend the ripples in two independent directions.
      // Sample across the wind as well as along it to break up the noise grid.
      float roll=field(mat2(.021,.014,-.017,.032)*q+vec2(.009,-.018)*clock)-.5;
      float gust=field(mat2(-.013,.026,.043,.018)*q-vec2(.024,.008)*clock)-.5;
      vec2 drift=q+vec2(2.13*roll,1.52*gust);
      float chop=field(mat2(.106,.109,-.126,.238)*drift+vec2(.067,-.122)*clock)-.5;
      float crossChop=field(mat2(.173,-.165,.115,.319)*drift-vec2(.082,.157)*clock)-.5;
      float eddy=field(mat2(.31,.217,-.204,.343)*p+vec2(.045,-.108)*clock)-.5;
      vec2 ripple=q+vec2(.51*crossChop,.37*chop)+vec2(roll,gust);
      float micro=texture2D(waves,mat2(.39,.273,-.187,.537)*ripple+vec2(.072,-.192)*clock,-.65).r-.5;
      float capillary=texture2D(waves,mat2(1.03,-.74,.61,.83)*ripple-vec2(.16,.29)*clock,-1.05).r-.5;
      // The shortest capillary waves fade into a softer reflection near the horizon.
      float resolved=smoothstep(.018,.138,-ray.y);
      vec2 driftAngle=driftPhase(p);
      vec2 gradient=height*cos(phase(p,driftAngle));
      vec2 slope=offshore(p.y)*(gradient*direction+(gradient*bend*cos(driftAngle))*current);
      float wind=clamp(1.+1.32*gust-.56*roll,.58,1.43);
      slope+=vec2(.13*eddy-.136*crossChop+.058*chop,.21*chop+.109*eddy+.185*crossChop)*(.53+.47*resolved);
      slope+=vec2(.135*micro-.17*capillary,.226*micro+.174*capillary)*wind*(.42+.58*resolved);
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
      sky=mix(sky,cloud*vec3(1.07,.83,.76),loaded*.16);
      sky=mix(sky,sunsetClouds(sky,reflected,waves,clock),.58);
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

      // A quick uprush fans out on the sand. The backwash stretches the
      // remaining foam into narrow, intermittent trails as the water drains.
      float opacity=1.;
      if(p.y>-15.){
        float age=fract(shore.x);
        float rush=1.-smoothstep(.23,.48,age)+smoothstep(.87,1.,age);
        float run=reach(shore.x);
        float edge=wetEdge(shore);
        float scallop=field(vec2(p.x*.174,.071*clock)+.08*eddy)-.5;
        float depth=edge-p.y+clamp(.63*scallop+.27*eddy+.17*micro,-.216,.216);
        // A thin sheet stays on the sand behind the retreating waterline.
        float drain=max(0.,reach(shore.x-.13)-run);
        float film=depth+drain*(.64+.96*shore.y);
        if(film<0.) discard;
        vec2 wash=vec2(p.x+.09*clock,p.y-.65*edge);
        float cells=field(wash*vec2(.56,.39)+vec2(micro,eddy)*.28);
        float bubbles=field(wash*vec2(2.07,1.56)+cells*.12+vec2(.06,-.13)*clock);
        float streaks=field(vec2(.86*p.x,.19*p.y+.083*clock)+.17*eddy);
        float froth=.55*cells+.28*bubbles+.17*streaks+.16*eddy;
        float lace=1.-smoothstep(.018,.105,abs(froth-.5));
        float foamPatch=smoothstep(.30,.66,froth);
        float lip=1.-smoothstep(.012,.14+.43*rush+.23*foamPatch,depth+.13*micro);
        float runoff=(1.-smoothstep(.12,1.72,depth+.39*eddy))
          *smoothstep(.3,.62,streaks+.37*micro)*(.34+.66*run);
        float phase=breakerPhase(shore,p.y)+.86*eddy+.54*micro+.53*scallop;
        float curl=cos(phase);
        float crest=smoothstep(.52,.98,curl+.31*eddy+.29*micro)
          *(1.-smoothstep(1.6,4.6,depth))*smoothstep(.14,.66,depth);
        float breaker=crest*(.42+.76*shore.y)*(.24+.67*foamPatch+.39*lace);
        float foam=lip*(.22+.78*rush)*(.12+.79*foamPatch+.27*lace)
          +runoff*(.16+.42*lace+.25*foamPatch)+breaker;
        foam*=smoothstep(-.4,.02,depth)*(.74+.26*smoothstep(.22,.58,bubbles));
        float sheet=mix(.19,1.,smoothstep(-.06,.53,depth));
        opacity=smoothstep(.0,.08,film)*mix(sheet,1.,min(1.,foam));
        vec3 shallows=mix(vec3(.592,.418,.334),vec3(.32,.454,.48),smoothstep(.0,1.38,depth));
        water=mix(shallows+.14*flare+.17*glitter+.12*eddy,water,smoothstep(.19,2.4,depth));
        vec3 white=mix(vec3(.865,.868,.88),vec3(1.,.981,.932),.34+.66*bubbles);
        water=mix(water,white,min(1.,foam));
      }
      // A steep green face just ahead of the break, with a much longer
      // trail of aerated water that stays caught between the rocks.
      if(reef<11.){
        float age=mod(waveAge(p)+.41*eddy+.2*micro+1.,period)-1.;
        float shoal=1.-smoothstep(1.5,10.5,reef);
        float lace=field(p*.67+vec2(.09,-.18)*clock+.36*eddy);
        float froth=clamp(.53+eddy+micro+.62*(lace-.5),0.,1.);
        float lip=smoothstep(-.26,.08,age)*(1.-smoothstep(.15,1.38,age));
        float surge=1.-smoothstep(1.1,3.8,reef+eddy*1.6);
        float foam=lip*(.45+froth)+surge*(.38+.69*froth);
        vec3 face=mix(vec3(.09,.24,.29),vec3(.28,.55,.55),froth);
        water=mix(water,face,shoal*(.48+.38*exp(-9.*age*age)));
        water=mix(water,vec3(.91,.95,.98)*(.74+.32*lace+.18*micro),min(1.,foam*shoal));
      }
      // Foam peels away from the back and lingers after the dive.
      if(wake.z>0.){
        vec2 delta=p-wake.xy;
        float aft=3.-delta.x;
        float trail=smoothstep(-1.,1.,aft)*(1.-smoothstep(5.,12.,aft));
        float rim=abs(abs(delta.y)-(.64+.16*aft+.46*eddy+.17*micro));
        float reflection=1.-smoothstep(.1,1.,length(vec2(delta.x*.22,(delta.y+1.6*chop)*.34)));
        water=mix(water,vec3(.09,.13,.17),reflection*wake.z*.72);
        water=mix(water,vec3(.88,.9,.91),wake.z*trail*(1.-smoothstep(.05,.88,rim))*(.74+chop));
      }
      gl_FragColor=vec4(water,opacity);
    }`,
  });
}
