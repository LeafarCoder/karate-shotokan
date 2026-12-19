import { valleyHaze } from './volcanic-landscape.js';

// Metre-scaled basalt grain and cooled flow layers stay consistent on every rock face.
export function volcanicRockMaterial(THREE, std, options = {}) {
  const material = std({ roughness: 1, ...options });
  material.extensions = { derivatives: true };
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying vec3 vBasaltPosition;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vBasaltPosition = (modelMatrix * vec4(transformed, 1.)).xyz;`,
    );
    shader.fragmentShader = `
      ${valleyHaze}
      varying vec3 vBasaltPosition;
      float basaltHash(vec3 p) { return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
      float basaltNoise(vec3 p) {
        vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(mix(basaltHash(i),basaltHash(i+vec3(1,0,0)),f.x),
          mix(basaltHash(i+vec3(0,1,0)),basaltHash(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(basaltHash(i+vec3(0,0,1)),basaltHash(i+vec3(1,0,1)),f.x),
          mix(basaltHash(i+vec3(0,1,1)),basaltHash(i+vec3(1,1,1)),f.x),f.y),f.z);
      }
      ${shader.fragmentShader}`
      .replace(
        '#include <fog_fragment>',
        `#include <fog_fragment>
        gl_FragColor.rgb = valleyHaze(gl_FragColor.rgb, vBasaltPosition.y);`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
       float basaltBroad = basaltNoise(vBasaltPosition * .65);
       float basaltGrain = basaltNoise(vBasaltPosition * 19.);
       float basaltFracture = 1.-smoothstep(.012,.07,abs(basaltNoise(vBasaltPosition*4.8)-.5));
       float basaltLayer = smoothstep(.91,.99,
         sin(vBasaltPosition.y*8. + basaltBroad*5.));
       diffuseColor.rgb *= .76 + basaltBroad*.4 + basaltGrain*.14
         - basaltFracture*.12 - basaltLayer*.06;`,
      )
      .replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
       float relief = basaltBroad*.008 + basaltGrain*.002 - basaltFracture*.0015;
       vec3 dpdx = dFdx(-vViewPosition), dpdy = dFdy(-vViewPosition);
       vec3 r1 = cross(dpdy,normal), r2 = cross(normal,dpdx);
       float det = dot(dpdx,r1);
       vec3 grad = sign(det)*(dFdx(relief)*r1 + dFdy(relief)*r2);
       normal = normalize(abs(det)*normal-grad);`,
      );
  };
  material.customProgramCacheKey = () => 'volcanic-basalt-v1';
  return material;
}
