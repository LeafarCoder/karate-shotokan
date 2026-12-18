// Orthographic colour coordinates in the authored head, before skinning.
// The frontal portrait overlaps the head and throat. Keep the original
// UVs around the sides, ears and nape. Eyes use their own geometry.
export function complexion(material, texture, hair) {
  material.customProgramCacheKey = () => (hair ? 'sensei-hair' : 'sensei-skin');
  material.onBeforeCompile = (shader) => {
    shader.uniforms.complexion = { value: texture };
    shader.vertexShader =
      'varying vec3 bindPoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n bindPoint=position;',
      );
    shader.fragmentShader =
      'varying vec3 bindPoint; uniform sampler2D complexion;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      ${hair ? '' : 'vec3 nativeSkin = diffuseColor.rgb;'}
      #include <color_fragment>
      vec2 coord = vec2(.5,.5) + (bindPoint.xy-vec2(0.,1.667))/vec2(.256,-.32);
      vec3 detail = texture2D(complexion,coord).rgb;
      ${
        hair
          ? `
        float coverage = smoothstep(.024,.105,bindPoint.z)*(1.-smoothstep(.15,.26,detail.r));
        // Wrap a narrow strip of the crown around the temples and nape.
        float arc=atan(bindPoint.x,bindPoint.z-.046);
        vec2 comb = vec2(.48+sin(arc*2.7)*.115, .142+.045*sin(arc*3.1+bindPoint.y*39.));
        vec3 strand=texture2D(complexion,comb).rgb;
        diffuseColor.rgb=mix(diffuseColor.rgb,strand,.38);
        diffuseColor.rgb=mix(diffuseColor.rgb,detail*1.12,coverage*.95);
      `
          : `
        float side = abs(bindPoint.x);
        float front = smoothstep(.062,.132,bindPoint.z);
        float face = front * smoothstep(1.539,1.569,bindPoint.y) *
          (1.-smoothstep(.061,.079,side));
        // Preserve the eye sockets, including the wet edges of the lids.
        vec2 orbit=(vec2(side,bindPoint.y)-vec2(.0338,1.6767))/vec2(.014,.0052);
        face *= smoothstep(.82,1.16,length(orbit));

        // Match the native body map to the cheek in unlit colour space.
        // Keep the original UV detail on the ears, neck, hands and feet.
        // The tint baked into the jaw vertices stops at the neck seam.
        // Fade that tint gradually down the throat to avoid a dark band.
        float jaw = smoothstep(1.528,1.581,bindPoint.y);
        vec3 body = mix(nativeSkin,diffuseColor.rgb,jaw) * vec3(.917,.796,.722);
        // Keep a little natural flush where the native texture has more red.
        vec2 chroma = body.gb - body.r * vec2(.67,.52);
        body.gb -= min(chroma, vec2(0.)) * .34;
        // The portrait also has a narrow section of neck below the chin.
        // Carry that colour and grain over the corresponding longer neck,
        // blending back to the body before the clavicles and around the sides.
        float throat = smoothstep(1.448,1.49,bindPoint.y)
          * (1.-smoothstep(1.538,1.565,bindPoint.y))
          * (1.-smoothstep(.032,.067,side)) * smoothstep(.032,.083,bindPoint.z);
        vec2 neckUV = vec2(.5+bindPoint.x*3.23, .878+(1.54-bindPoint.y)*1.06);
        vec3 neck = texture2D(complexion,neckUV).rgb * vec3(1.34,1.39,1.50);
        body = mix(body, neck, .67*throat);
        // Extend just the high-frequency variation of the forehead over
        // the smoother original UV map. Fold the UVs to avoid tile edges.
        vec2 tile = abs(fract(vUv*vec2(13.,24.))-.5);
        vec2 poreUV = vec2(.402,.312) + tile * vec2(.41,.146);
        float grain = texture2D(complexion,poreUV).g
          - texture2D(complexion,poreUV,1.94).g;
        body *= 1. + .92*clamp(grain,-.055,.055);
        vec3 portrait = detail * vec3(1.16,1.17,1.20);
        diffuseColor.rgb = mix(body, portrait, face*.97);
      `
      }
      `,
      );
    if (!hair) {
      // Let the ambient light fill shadowed skin consistently, regardless
      // of which map supplies the pigment.
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse *= 1.15;',
      );
    }
  };
}
