import { detailGeometry } from './detail-geometry.js';
import { TOWER_BEARING, TOWER_RANGE } from './volcanic-landscape.js';

const eyeHeight = 15.3;
const summitPitch = Math.atan2(eyeHeight - 1.45, TOWER_RANGE);

// Cross sections of the two blades. Each section runs from the outer spine
// over the bevel to the curved inner edge that catches the firelight.
function crownBlade(THREE, side) {
  const pos = [],
    indices = [];
  for (let i = 0; i <= 28; i++) {
    const t = i / 28;
    const inside = (1.72 * Math.sin(t * 1.32)) / Math.sin(1.32);
    const outside = 1.74 + 0.13 * Math.sin(t * Math.PI);
    const y = -1.87 + 3.86 * t * t;
    const depth = 0.025 + 0.68 * (1 - t * t);
    const width = outside - inside;
    for (const [x, z] of [
      [outside, -0.35],
      [outside, 0.35],
      [outside - 0.16 * width, 0.94],
      [inside + 0.26 * width, 0.69],
      [inside, 0.04],
      [inside + 0.26 * width, -0.69],
      [outside - 0.16 * width, -0.94],
    ]) {
      pos.push(x * side, y, z * depth);
    }
    for (let j = 0; i > 0 && j < 7; j++) {
      const a = (i - 1) * 7 + j,
        b = (i - 1) * 7 + ((j + 1) % 7);
      indices.push(a, b, a + 7, b, b + 7, a + 7);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Build a single silhouette from the talus up to the fork. The eye is the
// local origin, so the crown and shaft stay fixed as the beam moves.
function darkTower(THREE, random, uniforms) {
  const stone = detailGeometry(THREE);
  const dark = 0x100f10,
    iron = 0x211c1a,
    edge = 0x342928;
  const tier = (y0, y1, base, top, color = iron) => {
    stone.add(
      new THREE.CylinderGeometry(top, base, y1 - y0, 16, 1, true),
      color,
      0,
      (y0 + y1) / 2,
      0,
    );
  };
  // Sink the shaft directly into the continuous outer ridge.
  tier(-21, -14, 2.32, 1.34, dark);
  tier(-14, -7.3, 1.35, 1.12);
  tier(-7.3, -3.35, 1.12, 1.05);
  tier(-3.35, -2.53, 1.05, 1.83, dark);
  tier(-2.54, -1.92, 1.83, 1.89);
  tier(-1.92, -1.75, 1.89, 1.2, dark);
  for (const [y, r] of [
    [-16.5, 2.04],
    [-13.65, 1.61],
    [-9.2, 1.37],
    [-6.3, 1.33],
    [-3.14, 1.36],
    [-2.08, 1.94],
  ]) {
    tier(y - 0.35, y, r * 0.79, r, dark);
    tier(y, y + 0.065, r, r + 0.035, edge);
    tier(y + 0.065, y + 0.18, r + 0.035, r * 0.93, dark);
  }
  for (let i = 0; i < 24; i++) {
    const a = (2 * Math.PI * i) / 24;
    const rib = (r, y, h, base, top, color, tilt = 0) => {
      const geo = new THREE.CylinderGeometry(top, base, h, 5, 1, false).rotateX(-tilt).rotateY(a);
      stone.add(geo, color, r * Math.sin(a), y, r * Math.cos(a));
    };
    rib(1.24, -8.2, 10.65, i % 3 ? 0.089 : 0.168, 0.046, i % 2 ? edge : dark, 0.031);
    rib(1.8, -2.22, 0.65, 0.063, 0.078, dark);
    rib(1.78, -1.98, 0.5 + random() * 0.62, 0.089, 0.006, dark);
    const h = 3 + random() * 5,
      r = 1.55 + random() * 0.52;
    rib(r, -19 + h / 2, h, 0.43, 0.115, dark, 0.061);
    rib(r - h * 0.03, -19 + h, 0.6 + random() * 2, 0.116, 0.002, iron);
    if (i % 3 === 0) {
      rib(1.33, -11.2, 6, 0.22, 0.11, dark, 0.036);
      rib(1.22, -7.69, 1.25, 0.135, 0.005, iron);
    }
    const foot = 1.8 + random() * 0.62,
      peak = -14.9 - random() * 1.85;
    rib(foot, peak - 2.25, 4.5, 0.58, 0.2, iron, 0.11);
    rib(foot - 0.24, peak + 0.4, 0.94, 0.19, 0.005, dark);
  }
  for (const s of [-1, 1]) {
    stone.add(crownBlade(THREE, s), 0xff8a30);
    stone.add(new THREE.CylinderGeometry(0.004, 0.124, 1.8, 5), dark, s * 1.98, -1.77, 0);
    stone.add(new THREE.BoxGeometry(0.4, 0.68, 0.77), iron, s * 1.86, -2.3, 0);
  }
  // Firelight is restricted to the inner faces. Height-dependent ash
  // veils the lower buttresses without washing out the skyline.
  return new THREE.Mesh(
    stone.finish(),
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.DoubleSide,
      vertexColors: true,
      vertexShader: `
      varying vec3 local,tint;
      void main(){
        local=position;
        tint=color*(.63+.37*abs(dot(normal,vec3(-.69,.32,.61))));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec3 local,tint;
      uniform float clock,power;
      uniform vec2 gaze;
      void main(){
        float shade=smoothstep(-21.,-4.,local.y);
        vec3 col=mix(vec3(.224,.193,.185),vec3(.066,.06,.065),shade)+tint*.38;
        if(tint.r>.45){
          float h=local.y;
          float d=abs(local.x)-.27*gaze.x*sign(local.x);
          float seam=smoothstep(.03,.085,abs(fract(h*3.1+.26*abs(local.x)+local.z*.54)-.5));
          float reflection=(1.-smoothstep(1.43,1.84,d))*exp(-.4*abs(h));
          float grain=fract(52.982*fract(dot(floor(local.xy*121.),vec2(.06711,.005837))));
          reflection*=.88+.23*grain+.07*sin(33.*d+2.*h);
          reflection*=.86+.14*seam;
          col=mix(vec3(.09,.065,.062),vec3(1.,.633,.3)*power,reflection);
          col+=vec3(.32,.23,.09)*exp(-h*h*5.)*reflection;
        }
        gl_FragColor=vec4(col,1.);
      }`,
    }),
  );
}

// A search consists of a fast slew, a settling pause, a narrow sweep and a hold.
// Visits to the summit interrupt the wider searches at irregular intervals.
function searchProgram(random) {
  let yaw = -0.91,
    pitch = 0.44;
  const cues = [];
  let time = 0;
  function to(duration, az, el) {
    cues.push({ start: time, duration, yaw, pitch, az, el });
    yaw = az;
    pitch = el;
    time += duration;
  }
  to(1.75, -0.47, 0.315);
  to(0.54, yaw, pitch);
  for (let i = 0; i < 24; i++) {
    if (i === 1 || i === 7 || i === 12 || i === 20) {
      to(0.29, 0.042, 0.122);
      to(0.5, 0, summitPitch);
      to(0.94 + random(), 0, summitPitch);
    } else {
      const side = yaw > 0 ? -1 : 1;
      const aim = side * (0.57 + random() * 0.74);
      to(0.19 + random() * 0.22, aim, 0.26 + random() * 0.32);
      to(0.15 + random() * 0.53, yaw, pitch);
      to(1.15 + random() * 2.2, aim - side * (0.2 + random() * 0.43), 0.245 + random() * 0.22);
      to(0.36 + random() * 0.95, yaw, pitch);
    }
  }
  to(0.38, -0.91, 0.44);
  return (t, rotation) => {
    const at = t % time;
    const q = cues.find((c) => at < c.start + c.duration);
    const u = (at - q.start) / q.duration,
      k = u * u * (3 - 2 * u);
    rotation.set(q.pitch + k * (q.el - q.pitch), q.yaw + k * (q.az - q.yaw), 0, 'YXZ');
    return q.duration < 0.45 ? Math.sin(u * Math.PI) : 0;
  };
}

// The fire stretches between stationary blades. The moving pupil pulls the
// filaments sideways while the outer flames rise independently.
function eyeMaterial(THREE, uniforms) {
  return new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 p;
      void main(){
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      uniform float clock,power;
      uniform vec2 gaze;
      float hash(vec2 v){
        vec3 q=fract(vec3(v.xyx)*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 v){
        vec2 i=floor(v),f=fract(v);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
          mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec2 q=p-gaze;
        vec2 wind=p*vec2(4.,3.)-vec2(clock*.43,clock*1.63);
        float w=noise(wind)+.54*noise(wind*2.7)+.29*noise(wind*6.7)-.91;
        float r=length(q*vec2(.73,1.14));
        float a=atan(q.y,q.x+.00001);
        vec2 stream=vec2(r*4.-clock*2.4, sin(a*3.)*5.+cos(a)*13.+w*.58);
        float veins=noise(stream)*.55+noise(stream*2.7)*.29+noise(stream*5.2)*.16;
        float span=abs(p.x);
        float tail=abs(p.y-.038*sin(clock*3.+p.x*5.)-.056*w);
        float shape=length(p*vec2(.94,1.08))+.18*span;
        shape=min(shape,tail*(.96+span*1.64)+.39*span);
        float flame=1.-smoothstep(.42,1.19,shape-.34*w-.37*(veins-.5));
        float core=length(q*vec2(5.1,1.69))+.29*abs(q.y)+.08*sin(q.y*8.);
        float sparks=noise(5.8*stream+vec2(w*4.,r*3.));
        float slit=1.-smoothstep(.73,1.07,core+.18*w+.14*(sparks-.5));
        float hot=exp(-abs(core-1.08)*1.47);
        float energy=clamp(.24+1.27*(veins-.38)+.42*w+.31*hot+.21*flame+.69*(sparks-.48)-.19*r,0.,1.);
        vec3 fire=mix(vec3(.54,.137,.045),vec3(1.,.51,.137),smoothstep(.04,.62,energy));
        fire=mix(fire,vec3(1.,.92,.56),smoothstep(.56,1.,energy));
        float haze=exp(-1.18*length(p*vec2(.84,1.)))*(1.-smoothstep(3.,5.,length(p)));
        vec3 col=mix(vec3(.97,.36,.076),fire,flame)*power;
        float alpha=clamp(flame+.74*haze*power,0.,1.);
        gl_FragColor=vec4(mix(col,vec3(.061,.039,.028),slit),max(alpha,slit));
      }`,
  });
}

export function createWatchtower({ THREE, envGroup, rng }) {
  const tower = new THREE.Group();
  tower.name = 'caldera-observatory';
  tower.position.set(
    -Math.sin(TOWER_BEARING) * TOWER_RANGE,
    eyeHeight,
    -Math.cos(TOWER_BEARING) * TOWER_RANGE,
  );
  tower.rotation.y = TOWER_BEARING;
  envGroup.add(tower);
  const uniforms = {
    clock: { value: 0 },
    power: { value: 1 },
    gaze: { value: new THREE.Vector2() },
  };
  const masonry = darkTower(THREE, rng(825), uniforms);
  masonry.name = 'dark-tower';
  masonry.scale.set(0.84, 1, 0.84);
  tower.add(masonry);
  const eye = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), eyeMaterial(THREE, uniforms));
  eye.name = 'furnace-lens';
  eye.renderOrder = 2;
  eye.scale.set(0.84, 0.92, 1);
  tower.add(eye);
  const head = new THREE.Group();
  head.name = 'solar-searchlight';
  tower.add(head);
  // A single camera-facing strip through the shaft. Its projected length
  // collapses as the lens turns towards the viewer.
  const beam = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 1),
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
      varying vec2 ray;
      void main(){
        vec3 base=modelViewMatrix[3].xyz;
        vec3 dir=modelViewMatrix[2].xyz;
        vec3 side=cross(dir,normalize(base));
        float t=uv.y;
        // Interpolate physical distance across the beam. Interpolating
        // normalised UVs instead bends the light at the triangle diagonal.
        ray=vec2(position.x*(.47+10.*t),t);
        vec3 v=base+dir*(t*79.+.08)+side/max(.09,length(side))*ray.x;
        gl_Position=projectionMatrix*vec4(v,1.);
      }`,
      fragmentShader: `
      varying vec2 ray;
      uniform float power;
      void main(){
        float edge=1.-smoothstep(.04,1.,abs(ray.x)/(.47+10.*ray.y));
        float light=edge*edge*pow(max(0.,1.-ray.y),1.85)*smoothstep(.012,.065,ray.y);
        gl_FragColor=vec4(1.,.64,.315,light*.53*power);
      }`,
    }),
  );
  beam.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 39.5), 42);
  beam.name = 'ash-search-beam';
  head.add(beam);
  const scan = searchProgram(rng(646));
  return (time) => {
    const jump = scan(time, head.rotation);
    uniforms.clock.value = time;
    uniforms.gaze.value.set(
      0.57 * Math.sin(head.rotation.y),
      0.6 * (summitPitch - head.rotation.x),
    );
    const aligned = Math.exp(-22 * head.rotation.y ** 2);
    uniforms.power.value =
      0.96 +
      0.26 * aligned +
      0.043 * Math.sin(13 * time) +
      0.032 * Math.sin(23 * time) -
      jump * (0.26 + 0.2 * Math.sin(36 * time));
  };
}
