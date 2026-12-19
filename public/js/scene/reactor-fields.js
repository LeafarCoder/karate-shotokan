// Fields travel along the corridor in sequence. Hold fully open for a patrol
// interval, then re-energise starting at the far end.
export const gateCount = 6;
export const gateZ = (index) => -20.3 - 4 * index;
const step = 0.9;
export function gateCharge(time, index) {
  const phase = time % 23;
  const opening = 3.25 + index * step;
  const closing = 14.25 + (gateCount - 1 - index) * step;
  const x = Math.min(
    1,
    Math.max(0, (Math.abs(phase - (opening + closing) / 2) - (closing - opening) / 2) / 0.46 + 0.5),
  );
  return x * x * (3 - 2 * x);
}

export function gateCurtain(THREE, clock, index) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { clock, charge: { value: 1 } },
    vertexShader: `
      varying vec2 v;
      void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      varying vec2 v;
      uniform float clock,charge;
      void main(){
        float x=abs(v.x*2.-1.);
        float d=x-(1.-charge);
        float fill=smoothstep(-.06,.02,d);
        float fringe=exp(-abs(d)*27.)*sin(charge*3.14159);
        float line=exp(-abs(x-.975)*58.);
        float ripple=.035*sin(455.*v.y+clock*3.+1.9*sin(40.*v.y-clock*2.));
        float hot=.5*pow(x,4.)+1.4*line+.69*fringe+.26*exp(-v.y*7.);
        gl_FragColor=vec4(vec3(1.,.33,.32)+vec3(0.,.78,.86)*hot,
            charge*(fill*(.28+hot+ripple)+.48*fringe));
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.64, 5.3), material);
  mesh.name = 'energy-curtain';
  mesh.position.set(0, 2.65, gateZ(index));
  mesh.renderOrder = 20 - index;
  return mesh;
}

// One camera-facing sheet per column. The inner core, fibrous plasma, glass
// envelope and scattered light share a depth test and one additive blend.
export function plasmaColumn(THREE, clock, gold) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { clock, gold: { value: gold ? 1 : 0 } },
    vertexShader: `
      varying vec2 v;
      varying float range;
      varying float phase;
      void main(){
        vec3 base=modelMatrix[3].xyz;
        vec3 toEye=cameraPosition-base;
        vec3 right=normalize(vec3(toEye.z,0.,-toEye.x));
        float radius=length(modelMatrix[0].xyz);
        vec3 pos=base+right*position.x*radius+vec3(0.,position.y,0.);
        v=position.xy;
        range=length(toEye.xz);
        phase=base.x*.37;
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader: `
      uniform float gold,clock;
      varying vec2 v;
      varying float range;
      varying float phase;
      void main(){
        float x=abs(v.x),t=clock*1.35+phase;
        float offset=v.x+.009*sin(v.y*1.4+t+v.x*19.)+.006*sin(v.y*3.2-t+12.*v.x);
        float strands=pow(.5+.5*sin(offset*97.+sin(43.*offset+v.y*.74+t)*2.),6.);
        float pulse=.95+.045*sin(v.y*1.8-3.*t+sin(28.*offset+t));
        float core=(1.-smoothstep(.14,.66,abs(offset)))*pulse;
        float shell=1.-smoothstep(.985,1.,x);
        float rim=exp(-56.*abs(x-.978));
        float glow=exp(-1.85*x*x)*.48+.12*exp(-.38*x*x);
        vec3 tint=mix(vec3(.32,.44,1.),vec3(1.,.49,.12),gold);
        vec3 light=mix(vec3(1.,.83,1.),vec3(1.,.92,.68),gold);
        vec3 radiance=tint*(glow+shell*.13+rim*.27)
             +light*(core*.72+strands*(1.-smoothstep(.3,.72,x))*.31+rim*.07)
             +mix(vec3(.45,.16,.42),vec3(.8,.32,.03),gold)*exp(-9.*abs(x-.34));
        // Let the distant cores fall back into the haze instead of clipping
        // all the columns to the same white when they overlap in projection.
        float depth=smoothstep(19.,48.,range)*(1.-gold);
        radiance*=mix(vec3(.94,.96,1.),vec3(.41,.47,.68),depth);
        float fade=1.-smoothstep(28.,69.,abs(v.y));
        gl_FragColor=vec4(radiance,fade*(1.-smoothstep(14.,78.,range)*.55)*(1.-smoothstep(2.,3.,x)));
      }`,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(6, 140), material);
}
