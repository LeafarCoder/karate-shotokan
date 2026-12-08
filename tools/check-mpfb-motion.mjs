import assert from 'node:assert/strict';
import { TECHS } from '../public/js/data/techniques.js';
import { getSeq } from '../public/js/core/techniques.js';
import { evalSeq, seqDuration } from '../public/js/core/animation.js';
import { solve } from '../public/js/core/kinematics.js';
import { mirror } from '../public/js/core/poses.js';
import { len, sub } from '../public/js/core/math.js';
import { KATA } from '../public/js/core/kata.js';
import { fitMpfbArms, armTorsoPenetration } from '../public/js/scene/mpfb-arm-fit.js';

const sequences = TECHS.flatMap((tech) =>
  (tech.levels.length ? tech.levels : ['chudan']).flatMap((level) => {
    const frames = getSeq(tech.id, tech.cat, level);
    return [false, true].map((flipped) => ({
      name: `${tech.id}:${level}:${flipped ? 'mirrored' : 'normal'}`,
      frames,
      flipped,
    }));
  }),
);
sequences.push({ name: 'heian-shodan', frames: KATA.frames, flipped: false });
let samples = 0,
  maximumOverlap = 0,
  maximumJump = 0;
for (const { name, frames, flipped } of sequences) {
  let previous;
  for (let time = 0; time < seqDuration(frames); time += 0.004) {
    const authored = evalSeq(frames, time).pose;
    const pose = fitMpfbArms(solve(flipped ? mirror(authored) : authored));
    for (const side of ['L', 'R']) {
      const overlap = armTorsoPenetration(pose, side);
      maximumOverlap = Math.max(maximumOverlap, overlap);
      assert.ok(overlap < 0.003, `${name} ${time} ${side} torso penetration: ${overlap}`);
      assert.ok(
        Math.abs(len(sub(pose['el' + side], pose['sh' + side])) - 0.3) < 0.00001,
        'upper arm length',
      );
      assert.ok(
        Math.abs(len(sub(pose['h' + side].w, pose['el' + side])) - 0.28) < 0.00001,
        'forearm length',
      );
      if (previous) {
        const excess =
          len(sub(pose['el' + side], previous['el' + side])) -
          1.5 * len(sub(pose['h' + side].w, previous['h' + side].w)) -
          1.5 * len(sub(pose['sh' + side], previous['sh' + side]));
        maximumJump = Math.max(maximumJump, excess);
        assert.ok(excess < 0.04, `${name} ${time} ${side} elbow jump: ${excess}`);
      }
    }
    previous = pose;
    samples++;
  }
}
console.log(
  `MPFB motion checks passed: ${sequences.length} sequences / ${samples} samples; arm clearance, fixed limb lengths, and elbow continuity (max excess ${(maximumJump * 1000).toFixed(1)} mm).`,
);
