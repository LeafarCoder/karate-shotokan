import { detailGeometry } from './detail-geometry.js';

// Small stone hearth outside the veranda. A single camera-facing patch carries
// turbulent flame, smoke and sparks. The warm pool on the snow is local too.
export function winterHearth(THREE, group, heightAt, noise, random) {
  const hearth = new THREE.Group();
  hearth.name = 'winter-hearth';
  hearth.position.set(-9.78, heightAt(-9.78, -26.83), -26.83);
  group.add(hearth);
  const pit = detailGeometry(THREE);
  pit.add(new THREE.CylinderGeometry(0.76, 0.802, 0.105, 18), 0x40393a, 0, 0.005);
  pit.add(new THREE.CylinderGeometry(0.514, 0.47, 0.12, 18), 0xe35417, 0, 0.094);
  for (let i = 0; i < 13; i++) {
    const a = (i * Math.PI * 2) / 13;
    const rock = new THREE.IcosahedronGeometry(1, 1)
      .scale(0.185 + random() * 0.043, 0.147 + random() * 0.069, 0.237)
      .rotateY(a)
      .rotateZ(random() * 0.46 - 0.23);
    pit.add(
      rock,
      [0x656163, 0x897a6b, 0x4c494a][i % 3],
      0.65 * Math.sin(a),
      0.148,
      0.65 * Math.cos(a),
    );
  }
  for (let i = 0; i < 6; i++) {
    const log = new THREE.CylinderGeometry(0.062, 0.092, 0.81, 8).rotateZ(1.11).rotateY(i * 2.4);
    pit.add(
      log,
      i % 2 ? 0x562b23 : 0x361d15,
      0.219 * Math.cos(i * 2.4),
      0.324,
      -0.219 * Math.sin(i * 2.4),
    );
  }
  const stones = new THREE.Mesh(
    pit.finish(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
  );
  stones.name = 'hearth-stones';
  hearth.add(stones);
  const clock = { value: 0 };
  const flames = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 3.1),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { clock, cloud: { value: noise } },
      vertexShader: `
    varying vec2 v;
    void main(){
      v=uv;
      vec4 centre=modelViewMatrix*vec4(0.,0.,0.,1.);
      gl_Position=projectionMatrix*(centre+vec4(position.xy,0.,0.));
    }`,
      fragmentShader: `
    varying vec2 v;
    uniform sampler2D cloud;
    uniform float clock;
    void main(){
      vec2 p=vec2((v.x-.5)*2.4,v.y*3.6);
      float t=clock;
      float plume=texture2D(cloud,p*vec2(.24,.112)-vec2(.025,.176)*t).r-.5;
      float curl=texture2D(cloud,p*vec2(.69,.255)-vec2(.032,.38)*t).r-.5;
      float x=p.x-.1*p.y-.32*plume*p.y-.048*sin(t*4.52+p.y*5.);
      float intensity=.96-p.y-1.65*abs(x)+plume*.998+curl*.87;
      float hot=smoothstep(-.1,.11,intensity);
      vec3 fire=mix(vec3(1.,.207,.008),vec3(1.,.83,.21),smoothstep(.0,.54,intensity));
      fire=mix(fire,vec3(1.,.983,.76),smoothstep(.46,.78,intensity));
      float smoke=smoothstep(.57,1.2,p.y)*(1.-smoothstep(1.5,3.54,p.y));
      smoke*=.65*(.5+plume)*(1.-smoothstep(.03,.42+.14*p.y,abs(x)));
      float halo=.42*exp(-5.*dot(p-vec2(0.,.39),p-vec2(0.,.39)));
      float sparks=0.;
      for(int i=0;i<7;i++){
        float f=float(i),life=fract(t*(.53+.053*f)+f*.371);
        vec2 d=p-vec2(.22*sin(f*42.+life*5.)+.16*life,.4+life*(1.12+.22*sin(f)));
        d.y*=.54;
        sparks+=max(0.,1.-dot(d,d)*4600.)*(1.-life);
      }
      vec3 color=mix(vec3(1.,.41,.039),vec3(.55,.54,.52),smoke/(smoke+halo+.0001));
      color=mix(color,fire,hot);
      float alpha=min(1.,hot+halo+smoke+sparks)*smoothstep(0.,.1,p.y)*(1.-smoothstep(.91,1.2,abs(p.x)));
      gl_FragColor=vec4(color+vec3(.35,.15,.01)*sparks,alpha);
    }`,
    }),
  );
  flames.position.y = 1.679;
  flames.name = 'hearth-fire';
  hearth.add(flames);
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.3, 5.3, 6, 6).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { clock },
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 v; void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v;uniform float clock;void main(){
    float flicker=.86+.08*sin(clock*6.)+.06*sin(clock*17.);
    float d=dot(v,v);
    gl_FragColor=vec4(vec3(1.,.49,.12),flicker*.84*exp(-21.*d)*(1.-smoothstep(.16,.25,d)));
  }`,
    }),
  );
  const p = glow.geometry.attributes.position;
  for (let i = 0; i < p.count; i++)
    p.setY(
      i,
      heightAt(hearth.position.x + p.getX(i), hearth.position.z + p.getZ(i)) -
        hearth.position.y +
        0.014,
    );
  glow.renderOrder = -1;
  hearth.add(glow);
  return (dt) => {
    clock.value += dt;
  };
}
