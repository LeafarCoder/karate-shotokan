// Widen the bay equally on both sides, keeping the capes and breakers together.
export const capeOffset = 16;

// Exposed reefs on each headland, from the outer point into the bay.
// Each entry gives the world X/Z of a rock and the upward speed of the spray.
export const reefs = [
  [-39.0, -26.1, 6.15],
  [-38.2, -24.85, 5.6],
  [-37.6, -23.1, 4.3],
  [-36.5, -21.2, 5.7],
  [-34.6, -19.3, 4.9],
  [-33.3, -17.4, 3.9],
  [-31.3, -15.6, 3.1],
  [42.7, -26.0, 5.2],
  [39.6, -24.2, 6.4],
  [37.9, -22.4, 5.2],
  [36.9, -20.1, 4.4],
  [36.8, -17.8, 5.7],
  [36.9, -15.6, 4.2],
  [36.4, -13.1, 3.5],
].map(([x, z, speed]) => [x + Math.sign(x) * capeOffset, z, speed]);

// Seconds since a crest crossed this point. Use the same wave front for
// shoaling, white water and the moment spray leaves each rock.
export const surfPhase = `
  float waveAge(vec2 p){
    vec2 d=vec2(${(39 + capeOffset).toFixed(1)}-abs(p.x),p.y+26.1);
    return clock+.72-dot(d,vec2(-.52,1.))*.38+.11*sin(d.x*1.35+.47*d.y);
  }
  const float period=4.65;
`;

// The sea and spray share a clock so each burst follows its incoming crest.
export function createCoastalSpray(THREE, sea, random) {
  const count = 180 * reefs.length;
  const origins = [],
    seeds = [];
  for (const [x, z, speed] of reefs) {
    for (let i = 0; i < count / reefs.length; i++) {
      const along = random() - 0.5;
      const radius = i < 80 ? 0.19 + random() * 0.45 : 0.015 + random() ** 2 * 0.04;
      origins.push(x - Math.sign(x) * (0.39 + along * 0.48), z - 0.1 + along * 1.78, speed, radius);
      seeds.push(random(), random(), random(), random());
    }
  }
  return sprayCloud(
    THREE,
    'coastal-spray',
    sea.material.uniforms,
    origins,
    seeds,
    new THREE.Sphere(new THREE.Vector3(2, 1, -21), 48 + capeOffset),
    `
        float arrival=waveAge(origin.xy)-.42*seed.x;
        float age=mod(arrival,period);
        float cycle=floor(arrival/period);
        float strength=.91+.13*cos(2.4*cycle+origin.x*.79);
        float vy=origin.z*strength*(.44+.62*seed.y);
        float mist=step(.15,origin.w);
        vec2 drift=vec2(.59,.62)+vec2(2.6,4.6)*(seed.zw-.5);
        drift.x*=-sign(origin.x);
        vec2 p=origin.xy+drift*age;
        float h=.19+age*(vy-4.9*age);
        opacity=smoothstep(.0,.09,age)*smoothstep(.0,.32,h)*mix(.7,.32,mist);
        light=.74+.15*seed.z+.087*min(h,2.);
    `,
    surfPhase,
  );
}

// Billboards have a radius in metres so mist and spray shrink with distance.
export function sprayCloud(
  THREE,
  name,
  { clock, waves },
  origins,
  seeds,
  bounds,
  motion,
  phase = '',
) {
  const geometry = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(2, 2);
  geometry.setIndex(quad.index);
  geometry.setAttribute('position', quad.attributes.position);
  geometry.setAttribute('origin', new THREE.InstancedBufferAttribute(new Float32Array(origins), 4));
  geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 4));
  geometry.instanceCount = origins.length / 4;
  geometry.boundingSphere = bounds;
  const material = new THREE.ShaderMaterial({
    uniforms: { clock, waves },
    depthWrite: false,
    transparent: true,
    vertexShader: `
      uniform float clock;
      attribute vec4 origin, seed;
      varying vec2 offset, noiseUV;
      varying float opacity, light;
      ${phase}
      void main(){
        ${motion}
        offset=position.xy;
        noiseUV=seed.yz+.29*offset+vec2(.03,-.12)*age;
        vec4 center=modelViewMatrix*vec4(p.x,h,p.y,1.);
        center.xy+=offset*origin.w*(1.+.55*age)*step(.001,opacity);
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader: `
      uniform sampler2D waves;
      varying vec2 offset, noiseUV;
      varying float opacity, light;
      void main(){
        float noise=texture2D(waves,noiseUV).r;
        float density=1.-smoothstep(.03,1.,dot(offset,offset)+.93*(.5-noise));
        gl_FragColor=vec4(vec3(.96,.975,1.)*light,opacity*density*smoothstep(.18,.67,noise));
      }`,
  });
  const spray = new THREE.Mesh(geometry, material);
  spray.name = name;
  return spray;
}
