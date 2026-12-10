import assert from 'node:assert/strict';
import { getSeq } from '../public/js/core/techniques.js';
import { KATA_CATALOG } from '../public/js/data/kata-catalog.js';
import { solve } from '../public/js/core/kinematics.js';
import { mirror, palmFrame } from '../public/js/core/poses.js';
import { constrainJoints, measureJoints } from '../public/js/core/joint-limits.js';
import { fitConstrainedMpfbArms } from '../public/js/scene/mpfb-arm-fit.js';
import { evalSeq, seqDuration } from '../public/js/core/animation.js';
import { rotY, sub, len, add, mul, dot, cross, nrm } from '../public/js/core/math.js';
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
// Compare front-view height and side-view separation after each renderer's fitting.
const empiClips = [[getSeq('empi', 'te', 'chudan'), 1]];
for (const kata of KATA_CATALOG) {
  for (const [i, step] of kata.model.steps.entries()) {
    if (kata.info[i].rom.includes('Mae-empi')) empiClips.push([kata.model.frames, step.last]);
  }
}
function fistClearance(j, closedSide, upperArm = false) {
  const fist = j['h' + closedSide],
    other = closedSide === 'L' ? 'R' : 'L';
  const elbow = j['el' + other];
  const end = upperArm ? j['sh' + other] : j['h' + other].w;
  const direction = nrm(sub(end, elbow));
  const center = add(add(fist.w, mul(fist.f, 0.05)), mul(fist.t, fist.gripInset || 0));
  const axes = [fist.f, fist.t, cross(fist.f, fist.t)];
  const halfSizes = [0.05, 0.044, 0.039];
  // Project the box and both circular ends of the tapered sleeve. A positive
  // gap on any axis separates the knuckles from the entire sleeve.
  const candidates = [...axes, direction, ...axes.map((axis) => cross(axis, direction))];
  return Math.max(
    ...candidates
      .filter((v) => len(v) > 1e-6)
      .map((v) => {
        const axis = nrm(v);
        const halfBox = axes.reduce((sum, a, i) => sum + halfSizes[i] * Math.abs(dot(axis, a)), 0);
        const radius = (upperArm ? 0.052 : 0.043) * len(cross(direction, axis));
        const a = dot(sub(elbow, center), axis),
          b = dot(sub(end, center), axis);
        const rA = upperArm ? radius * 0.82 : radius,
          rB = upperArm ? radius : radius * 0.82;
        return Math.max(Math.min(a - rA, b - rB), -Math.max(a + rA, b + rB)) - halfBox;
      }),
  );
}
assert.equal(empiClips.length, 4, 'standalone, both Yondan sides and Godan');
for (const [frames, index] of empiClips) {
  const pose = frames[index].p,
    start = seqDuration(frames.slice(0, index));
  for (const flipped of [false, true]) {
    for (const fit of [constrainJoints, fitConstrainedMpfbArms]) {
      const render = (p) => fit(solve(flipped ? mirror(p) : p));
      const j = render(pose);
      const closedSide = j.hL.open ? 'R' : 'L';
      assert.ok(
        Math.abs(fistClearance(j, closedSide, true)) < 0.002,
        'knuckles rest against the upper arm',
      );
      const end = start + frames[index].t + frames[index].h + frames[index + 1].t;
      for (let time = start; time < end; time += 1 / 120) {
        const sample = render(evalSeq(frames, time).pose);
        assert.ok(
          fistClearance(sample, closedSide) > -0.001 &&
            fistClearance(sample, closedSide, true) > -0.001,
          'the fist clears the opposite arm on entry and exit',
        );
      }
      const hands = [j.hL, j.hR];
      assert.equal(hands.filter((h) => h.open).length, 1, 'one open palm');
      for (const side of ['L', 'R']) {
        for (const point of [j['el' + side], j['h' + side].w]) {
          assert.ok(Math.abs(point[1] - j['sh' + side][1]) < 0.01, 'level with shoulder');
        }
        assert.ok(Math.abs(rotY(j['h' + side].f, -j.T)[0]) > 0.9, 'forearm runs across chest');
      }
      const open = hands.find((h) => h.open),
        closed = hands.find((h) => !h.open);
      assert.ok(dot(open.f, closed.f) < -0.99999, 'forearm axes are parallel');
      for (const side of ['L', 'R']) {
        const upper = nrm(rotY(sub(j['el' + side], j['sh' + side]), -j.T));
        assert.ok(upper[2] > 0.993, 'upper arm points forward from the shoulder');
      }
      const toElbow = sub(j['el' + closedSide], open.w);
      const alongPalm = dot(toElbow, open.f);
      assert.ok(alongPalm > 0 && alongPalm < 0.18, 'elbow is alongside the receiving hand');
      const sleeveSpacing = len(cross(toElbow, open.f));
      assert.ok(
        sleeveSpacing > 0.074 && sleeveSpacing < 0.075,
        'tapered sleeves meet side by side',
      );
      assert.ok(rotY(sub(open.w, closed.w), -j.T)[2] > 0, 'receiving forearm is in front');
      const palm = palmFrame(open, j.hL.open ? 'L' : 'R');
      assert.ok(palm.t[1] > 0.999999, 'receiving palm has its thumb edge vertical');
      const palmNormal = mul(cross(palm.f, palm.t), j.hL.open ? 1 : -1);
      assert.ok(Math.abs(palmNormal[1]) < 0.00001, 'receiving palm face is vertical');
      const depth = dot(toElbow, palmNormal);
      const edge = Math.max(0, Math.abs(dot(toElbow, palm.t)) - 0.0425);
      assert.ok(
        depth > 0 && Math.abs(Math.hypot(edge, depth - 0.014) - 0.045) < 0.002,
        'the palm surface meets the rounded elbow',
      );
    }
  }
}
console.log(
  `Posture consistency passed: ${cases} technique/kata pairs, two renderers and mirrors; all Gyaku levels share the corrected stance and hikite.`,
);
