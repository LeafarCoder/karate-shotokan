import assert from 'node:assert/strict';
import { getSeq } from '../public/js/core/techniques.js';
import { KATA_CATALOG } from '../public/js/data/kata-catalog.js';
import { solve } from '../public/js/core/kinematics.js';
import { mirror } from '../public/js/core/poses.js';
import { constrainJoints, measureJoints } from '../public/js/core/joint-limits.js';
import { fitConstrainedMpfbArms } from '../public/js/scene/mpfb-arm-fit.js';
import { rotY, sub, len } from '../public/js/core/math.js';
const pairs = [
  ['gyaku', 0, 'heian-shodan', 1, 90],
  ['gyaku', 1, 'heian-nidan', 21, 180],
  ['oi', 2, 'heian-shodan', 2, 90],
  ['gedan_barai', 2, 'heian-shodan', 1, 90],
  ['age_uke', 2, 'heian-shodan', 8, 0],
];
let cases = 0;
for (const fit of [constrainJoints, fitConstrainedMpfbArms])
  for (const flipped of [false, true])
    for (const [id, index, kid, count, heading] of pairs) {
      const technique = getSeq(id, 'te', 'chudan')[index].p;
      const k = KATA_CATALOG.find((k) => k.id === kid).model,
        kata = k.frames[k.steps[count].last].p;
      const a = fit(solve(flipped ? mirror(technique) : technique)),
        b = fit(solve(flipped ? mirror(kata) : kata));
      const vector = (v) => rotY(v, flipped ? heading : -heading);
      for (const key of [
        'hipL',
        'hipR',
        'kneeL',
        'kneeR',
        'shL',
        'shR',
        'elL',
        'elR',
        'hL',
        'hR',
        'footL',
        'footR',
      ]) {
        const point = (j) =>
          key.startsWith('foot') ? j[key].p : /^h[LR]$/.test(key) ? j[key].w : j[key];
        const difference = len(sub(sub(point(a), a.pel), vector(sub(point(b), b.pel))));
        assert.ok(difference < 1e-5, `${id} vs ${kid} ${count}: ${key} differs by ${difference}m`);
      }
      for (const side of ['L', 'R'])
        for (const axis of ['f', 't'])
          assert.ok(
            len(sub(a['h' + side][axis], vector(b['h' + side][axis]))) < 1e-4,
            `${id}: matching fist orientation`,
          );
      cases++;
    }
for (const level of ['jodan', 'chudan', 'gedan'])
  for (const flipped of [false, true])
    for (const fit of [constrainJoints, fitConstrainedMpfbArms]) {
      const frames = getSeq('gyaku', 'te', level);
      for (const [index, pulling] of [
        [0, 'R'],
        [1, 'L'],
      ]) {
        const p = frames[index].p,
          j = fit(solve(flipped ? mirror(p) : p)),
          rear = flipped ? 'L' : 'R',
          pull = flipped ? (pulling === 'L' ? 'R' : 'L') : pulling;
        const knee = measureJoints(j).find(
          (x) => x.joint === 'knee' && x.side === rear && x.axis === 'flexion',
        );
        assert.ok(knee.value < 18, 'Gyaku rear leg stays extended at both hip headings');
        assert.ok(len(sub(j.footL.p, j.footR.p)) > 1.01, 'Gyaku keeps the corrected long stance');
        const hand = rotY(sub(j['h' + pull].w, j.pel), -j.T),
          elbow = rotY(sub(j['el' + pull], j.pel), -j.T);
        assert.ok(hand[1] > 0.19 && Math.abs(hand[0]) < 0.24, 'rib-level hikite stays close');
        assert.ok(elbow[2] < -0.2 && Math.abs(elbow[0]) < 0.28, 'hikite elbow draws backward');
      }
    }
console.log(
  `Posture consistency passed: ${cases} technique/kata pairs, two renderers and mirrors; all Gyaku levels share the corrected stance and hikite.`,
);
