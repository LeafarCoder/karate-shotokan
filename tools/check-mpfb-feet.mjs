import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadTestModel } from './load-test-model.mjs';
import { createMpfbCharacter } from '../public/js/scene/character-mpfb.js';
import { fitSupportFoot } from '../public/js/scene/mpfb-feet.js';
import { getSeq } from '../public/js/core/techniques.js';
import { TECHS } from '../public/js/data/techniques.js';
import { solve, strikePoint } from '../public/js/core/kinematics.js';
import { mirror } from '../public/js/core/poses.js';
import { constrainJoints, jointViolations } from '../public/js/core/joint-limits.js';

const [{ scene: root }, metadata] = await loadTestModel('sensei');
const model = createMpfbCharacter({ THREE, scene: new THREE.Scene(), root, metadata });
const skin = root.getObjectByName('MPFB_Human'),
  geo = skin.geometry;
const bind = Array.from({ length: geo.attributes.position.count }, (_, i) =>
  new THREE.Vector3().fromBufferAttribute(geo.attributes.position, i).applyMatrix4(skin.bindMatrix),
);
for (const name of ['mae', 'keage']) {
  const tech = TECHS.find((t) => t.id === name);
  const pose = getSeq(name, tech.cat, 'jodan').find((f) => f.kime).p;
  for (const flip of [true, false]) {
    const j = constrainJoints(solve(flip ? mirror(pose) : pose));
    const side = flip ? 'R' : 'L';
    const foot = fitSupportFoot(j, side);
    assert.deepEqual(jointViolations({ ...j, ['foot' + side]: foot }), []);
    assert.equal(foot.p, j['foot' + side].p);
    model.draw(j, 1);
    skin.skeleton.update();
    const pos = bind.map((p, i) =>
      p.y < 0.1 ? skin.boneTransform(i, new THREE.Vector3()).applyMatrix4(skin.matrixWorld) : null,
    );
    const min = Math.min(...pos.filter(Boolean).map((p) => p.y));
    assert.ok(Math.abs(min) < 0.003, name + ' planted sole within 3 mm of floor');
    if (name === 'mae') {
      const lifted = flip ? 'L' : 'R';
      assert.equal(fitSupportFoot(j, lifted), j['foot' + lifted], 'preserve airborne foot');
      const pad = new THREE.Vector3(...strikePoint(j, lifted + 'F', 'koshi'));
      const tip = bind.reduce(
        (best, p, i) =>
          p.y < 0.06 && p.x * (flip ? 1 : -1) > 0 && (best < 0 || p.z > bind[best].z) ? i : best,
        -1,
      );
      assert.ok(pos[tip].y > pad.y + 0.03 && pos[tip].z < pad.z, 'lift toes behind striking pad');
      // Compare nondegenerate skin edges to their lengths in the bind pose.

      let lo = 1,
        hi = 1;
      for (let i = 0; i < geo.index.count; i++) {
        const a = geo.index.getX(i),
          b = geo.index.getX(i % 3 === 2 ? i - 2 : i + 1);
        if (!pos[a] || !pos[b] || bind[a].z < 0.1 || bind[a].x * (flip ? 1 : -1) < 0) continue;
        const len = bind[a].distanceTo(bind[b]);
        if (len < 0.0005) continue;
        const ratio = pos[a].distanceTo(pos[b]) / len;
        lo = Math.min(ratio, lo);
        hi = Math.max(ratio, hi);
      }
      assert.ok(lo > 0.3 && hi < 1.6, 'no forefoot collapse or spikes during toe lift');
    }
  }
}
console.log(
  'Sensei feet passed on both sides: support sole height, planted ankle, joint bounds and forefoot skin strain.',
);
