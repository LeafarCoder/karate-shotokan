import { detailGeometry } from './detail-geometry.js';

// Fields travel along the corridor in sequence. Hold fully open for a patrol
// interval, then re-energise starting at the far end.
export const gateCount = 6;
export const gateZ = (index) => -20.3 - 4 * index;
export const gateCycle = 30;
const step = 1.625;
const turnDuration = 1.25;
export const beamDuration = turnDuration / 2;
const travelAngle = (75 * Math.PI) / 180;

// Linear travel, zero at the open stop and one at the closed stop.
function gateTravel(time, index) {
  const phase = time % gateCycle;
  const opening = 3.25 + index * step;
  const closing = 25.75 - index * step;
  return 0.5 + Math.max(opening - phase, phase - closing) / turnDuration;
}

function ease(value) {
  const x = Math.min(1, Math.max(0, value));
  return x * x * (3 - 2 * x);
}

export function gateTurn(time, index) {
  return ease(gateTravel(time, index));
}

// The field retracts over the first half of opening. On the way back,
// the lenses rotate halfway into position before ignition.
export function gateCharge(time, index) {
  return ease(2 * gateTravel(time, index) - 1);
}

const pivot = 1.165;
const lensDepth = 0.255;
const ports = [1.32, 1.72, 3.06, 3.46];

// One paired set of vertical rotors per doorway. Both the metalwork and the
// illuminated faces share the axle transform, including in the deck mirror.
export function gateRotors(THREE, group) {
  const hardware = detailGeometry(THREE);
  const bulbs = detailGeometry(THREE);
  const barrel = (target, color, radius, length, y, z) => {
    target.add(
      new THREE.CylinderGeometry(radius, radius, length, 24).rotateX(Math.PI / 2),
      color,
      0,
      y,
      z,
    );
  };
  hardware.add(new THREE.CylinderGeometry(0.098, 0.098, 5.25, 16), 0x363548, 0, 2.625, 0);
  hardware.box(0x58596b, 0.17, 5.19, 0.084, 0, 2.62, 0.077);
  hardware.box(0x363548, 0.064, 5.19, 0.13, 0, 2.62, 0.18);
  bulbs.box(0xff6844, 0.034, 5.16, 0.014, 0, 2.62, 0.248);
  for (const h of ports) {
    for (const dy of [-0.17, 0.17]) {
      hardware.add(new THREE.CylinderGeometry(0.139, 0.139, 0.032, 20), 0x858391, 0, h + dy, 0);
    }
    hardware.box(0x171822, 0.267, 0.3, 0.228, 0, h, 0.046);
    barrel(hardware, 0x646373, 0.141, 0.07, h, 0.164);
    barrel(hardware, 0x241e29, 0.121, 0.046, h, 0.214);
    barrel(bulbs, 0xff963b, 0.105, 0.038, h, lensDepth - 0.019);
    barrel(bulbs, 0xffeb9b, 0.091, 0.012, h, lensDepth - 0.005);
  }
  function batch(name, geometry, material) {
    const mesh = new THREE.InstancedMesh(geometry.finish(), material, gateCount * 2);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(mesh);
    return mesh;
  }
  const rails = batch(
    'gate-hinges',
    hardware,
    new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.36, roughness: 0.36 }),
  );
  const lenses = batch('gate-lenses', bulbs, new THREE.MeshBasicMaterial({ vertexColors: true }));
  const matrix = new THREE.Matrix4();
  const turns = new Array(gateCount);
  return (curtain, index, turn, charge) => {
    const uniforms = curtain.material.uniforms;
    if (turns[index] === turn && uniforms.charge.value === charge) return;
    turns[index] = turn;
    const angle = Math.PI / 2 - (1 - turn) * travelAngle;
    const inward = Math.sin(angle),
      forward = Math.cos(angle);
    const z = gateZ(index);
    for (let i = 0; i < 2; i++) {
      const side = i * 2 - 1;
      matrix.makeRotationY(-side * angle).setPosition(side * pivot, 0, z);
      rails.setMatrixAt(2 * index + i, matrix);
      lenses.setMatrixAt(2 * index + i, matrix);
    }
    rails.instanceMatrix.needsUpdate = true;
    lenses.instanceMatrix.needsUpdate = true;
    // The light leaves the moving lens along its own normal. The two
    // tips reach the centreline only when both rotors face inward.
    const gap = pivot - lensDepth * inward;
    curtain.position.z = z + lensDepth * forward;
    curtain.scale.x = gap;
    const position = curtain.geometry.attributes.position;
    for (const i of [1, 3, 4, 6]) {
      position.setX(i, (i < 4 ? -1 : 1) * (1 - charge * inward));
      position.setZ(i, charge * gap * forward);
    }
    position.needsUpdate = true;
    uniforms.charge.value = charge;
    curtain.visible = charge > 0;
  };
}

export function gateCurtain(THREE, clock, index) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { clock, charge: { value: -1 }, ports: { value: ports } },
    vertexShader: `
      varying vec2 v;
      void main(){
        v=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 v;
      uniform float clock,charge,ports[4];
      void main(){
        float x=abs(v.x*2.-1.);
        float fringe=exp(-x*31.)*sin(charge*3.14159);
        float line=exp(-abs(x-.975)*58.);
        float ripple=.035*sin(455.*v.y+clock*3.+1.9*sin(40.*v.y-clock*2.));
        float hot=.5*pow(x,4.)+1.4*line+.69*fringe+.26*exp(-v.y*7.);
        float beams=0.;
        for(int i=0;i<4;i++){
          float d=abs(5.3*v.y-ports[i]);
          beams+=exp(-d*44.)+.28*exp(-d*11.);
        }
        float core=beams*(.14+.62*sin(charge*3.14159)+.55*pow(x,6.));
        gl_FragColor=vec4(vec3(1.,.33,.32)+vec3(0.,.78,.86)*hot+vec3(0.,.73,.45)*core,
            smoothstep(0.,.075,charge)*(.28+hot+ripple+.48*fringe+core));
      }`,
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [
        -1, -2.65, 0, 0, -2.65, 0, -1, 2.65, 0, 0, 2.65, 0, 0, -2.65, 0, 1, -2.65, 0, 0, 2.65, 0, 1,
        2.65, 0,
      ],
      3,
    ),
  );
  geometry.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute([0, 0, 0.5, 0, 0, 1, 0.5, 1, 0.5, 0, 1, 0, 0.5, 1, 1, 1], 2),
  );
  geometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
  geometry.setIndex([0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7]);
  const mesh = new THREE.Mesh(geometry, material);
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
