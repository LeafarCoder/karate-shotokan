import { cloudTexture } from './atmosphere.js';

// Stream and pond use the same height field, sampled at different scales and
// velocities. Keep its UV transform independent of the sky and terrain.
export function inlandWater(THREE, { noise, random, pond = false, repeats = 1 }) {
  const height = noise ? noise.clone() : cloudTexture(THREE, random);
  height.needsUpdate = true;
  height.repeat.set(repeats, 1);
  const surface = new THREE.ShaderMaterial({
    fog: true,
    transparent: pond,
    depthWrite: !pond,
    defines: pond ? { POND: 1 } : {},
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      heights: { value: height },
      drift: { value: height.offset },
      scaleUV: { value: height.repeat },
      clock: { value: 0 },
      ...(pond ? { koi: { value: Array.from({ length: 3 }, () => new THREE.Vector2()) } } : {}),
    },
    vertexShader: `
      varying vec3 waterPoint;
      varying vec2 channel;
      #include <fog_pars_vertex>
      void main() {
        waterPoint = (modelMatrix * vec4(position,1.)).xyz;
        channel = uv;
        vec4 mvPosition = viewMatrix * vec4(waterPoint,1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      varying vec3 waterPoint;
      varying vec2 channel;
      uniform sampler2D heights;
      uniform vec2 drift, scaleUV;
      uniform float clock;
      #ifdef POND
        uniform vec2 koi[3];
      #endif
      #include <fog_pars_fragment>

      float grain(vec2 p) { return texture2D(heights,p).r; }

      void main() {
        vec2 p = waterPoint.xz;
        vec3 ray = normalize(waterPoint-cameraPosition);
        #ifdef POND
          vec2 uv0 = p * vec2(.43, .73);
          bool basin = waterPoint.y > .2;
          float bridge = abs(p.x+5.8);
          float rim = length((p+vec2(4.6,18.3))/vec2(2.6,1.8));
          float edge = smoothstep(.72,1.06,rim);
          vec2 wake = vec2(0.);
          for(int i=0;i<3;i++){
            vec2 delta = p-koi[i];
            float r = length(delta);
            wake += delta/(.04+r)*cos(34.*r-clock*3.1)*exp(-4.*r);
          }
          if(basin){
            vec2 delta = p+vec2(7.14,10.92);
            float r = length(delta);
            wake = 2.*delta/(.01+r)*sin(106.*r-9.*clock)*exp(-6.*r);
          }
        #else
          vec2 uv0 = channel * scaleUV * vec2(1.,.72);
          float bridge = abs(p.x+5.3);
          float edge = smoothstep(.29,.50,abs(channel.y-.5));
          float turbulence = smoothstep(.0,.56,p.x-3.1)*(1.-smoothstep(.72,1.83,p.x-3.1));
          vec2 wake = vec2(0.,turbulence*sin(p.x*11.+channel.y*21.-3.2*clock));
        #endif

        float a = grain(uv0+drift)-.5;
        float b = grain(uv0*1.83+vec2(-.071,.024)*clock+.21*a)-.5;
        float wave = grain(uv0*3.7+vec2(-.116,-.032)*clock+.22*b)-.5;
        vec2 slope = vec2(.14*a+.083*wave,.23*b+.126*wave)+wake*.055;
        #ifdef POND
          slope *= .61;
        #endif
        vec3 normal = normalize(vec3(slope.x,1.,slope.y));
        vec3 reflected = reflect(ray,normal);
        float fresnel = .14+.86*pow(clamp(1.+dot(ray,normal),0.,1.),4.);

        // Dark tree shapes break up the reflection of the bright sky. Sample
        // in reflection space so glints shift with orbit and camera height.
        vec2 lookup = p*.041 + reflected.xz / (.26+abs(reflected.y))*.21;
        float canopy = grain(lookup)*.68+grain(lookup*3.4)*.32;
        float sky = smoothstep(.422,.633,canopy+reflected.y*.38);
        vec3 reflection = mix(vec3(.096,.178,.134),vec3(.73,.889,.933),sky);
        vec3 bed = mix(vec3(.11,.276,.239),vec3(.42,.389,.262),edge);
        float mottling = grain(p*.25+.16*slope);
        bed *= .62+.64*mottling+.15*wave;
        vec3 water = mix(bed,reflection,fresnel);
        float shadow = 1.-smoothstep(.48,1.,bridge);
        water *= 1.-shadow*.58-edge*.16;
        water += vec3(.34,.34,.29)*smoothstep(.21,.41,abs(wave))*(1.-shadow);
        #ifdef POND
          float opacity = basin ? .83 : .49+.37*fresnel;
        #else
          float opacity = 1.;
          float churn = edge*.51+turbulence*.73;
          water += vec3(.57,.674,.686)*churn*smoothstep(.15,.43,b+wave*.72);
        #endif
        gl_FragColor = vec4(water,opacity);
        #include <fog_fragment>
      }`,
  });
  // Expose the active texture to the shared scene disposal path.
  if (pond) surface.bumpMap = height;
  else surface.map = height;
  return surface;
}
