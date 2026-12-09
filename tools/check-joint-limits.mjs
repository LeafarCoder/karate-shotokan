import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { TECHS } from '../public/js/data/techniques.js';
import { KATA_CATALOG } from '../public/js/data/kata-catalog.js';
import { getSeq } from '../public/js/core/techniques.js';
import { evalSeq, seqDuration } from '../public/js/core/animation.js';
import { solve } from '../public/js/core/kinematics.js';
import { mirror } from '../public/js/core/poses.js';
import { applyOpeningBow, openingBowAngle } from '../public/js/core/kata-opening.js';
import { constrainJoints, jointViolations, measureJoints } from '../public/js/core/joint-limits.js';
import {
  fitMpfbArms,
  fitConstrainedMpfbArms,
  armTorsoPenetration,
} from '../public/js/scene/mpfb-arm-fit.js';
import { len, sub, dot } from '../public/js/core/math.js';

const sequences = TECHS.flatMap((tech) =>
  (tech.levels.length ? tech.levels : ['chudan']).map((level) => ({
    name: `${tech.id}:${level}`,
    frames: getSeq(tech.id, tech.cat, level),
  })),
).concat(KATA_CATALOG.map((k) => ({ name: k.id, frames: k.model.frames, model: k.model })));
const round = (value) => Math.round(value * 1000) / 1000;
const excess = ({ value, range }) => Math.max(0, range[0] - value, value - range[1]);
function reflectJoints(j) {
  const reflect = ([x, y, z]) => [-x, y, z];
  const result = {
    ...j,
    pel: reflect(j.pel),
    S: reflect(j.S),
    lean: reflect(j.lean),
    ...(j.pelvicTilt && { pelvicTilt: reflect(j.pelvicTilt) }),
    yaw: -j.yaw,
    T: -j.T,
    head: -j.head,
  };
  for (const [side, other] of [
    ['L', 'R'],
    ['R', 'L'],
  ]) {
    for (const part of ['sh', 'el', 'hip', 'knee']) result[part + side] = reflect(j[part + other]);
    const h = j['h' + other],
      f = j['foot' + other];
    result['h' + side] = { ...h, w: reflect(h.w), f: reflect(h.f), t: reflect(h.t) };
    result['foot' + side] = { ...f, p: reflect(f.p), d: reflect(f.d), u: reflect(f.u) };
  }
  return result;
}
let samples = 0;
const report = {
  sampleRate: 120,
  models: ['legacy', 'human'],
  mirrors: [false, true],
  sequences: [],
};

// Test a deliberately excessive bend independently of an authored animation.
{
  const j = solve(getSeq('choku', 'x', 'chudan')[0].p);
  j.head = j.T + 140;
  j.hR = { ...j.hR, w: [j.elR[0], j.elR[1] + 0.28, j.elR[2]], f: [0, 1, 0] };
  j.elR = [j.shR[0], j.shR[1] - 0.3, j.shR[2]];
  j.hR.w = [j.elR[0], j.elR[1] + 0.28, j.elR[2]];
  assert.ok(jointViolations(j).some((v) => v.joint === 'elbow'));
  const result = constrainJoints(j);
  const u = sub(result.elR, result.shR),
    f = sub(result.hR.w, result.elR);
  const flex =
    (Math.acos(Math.max(-1, Math.min(1, dot(u, f) / (len(u) * len(f))))) * 180) / Math.PI;
  assert.ok(flex <= 150.0001, 'elbow flexion must be capped at 150 degrees');
  assert.equal(result.head - result.T, 80, 'head rotation is relative to torso');
  assert.deepEqual(jointViolations(result), []);
}
for (const { name, frames, model } of sequences) {
  const entry = {
    name,
    samples: 0,
    rawViolations: {},
    rawHumanViolations: {},
    maxWristCorrectionMetres: 0,
    maxAnkleCorrectionMetres: 0,
    maxFinalTorsoPenetration: 0,
    finalViolations: 0,
  };
  const times = new Set([0, seqDuration(frames)]);
  for (let time = 0; time < seqDuration(frames); time += 1 / 120) times.add(time);
  let boundary = 0;
  for (const frame of frames) {
    for (const length of [frame.t, frame.h]) {
      boundary += length;
      for (const offset of [-1e-6, 0, 1e-6])
        if (boundary + offset >= 0) times.add(boundary + offset);
    }
  }
  for (const flipped of [false, true])
    for (const time of [...times].sort((a, b) => a - b)) {
      const pose = evalSeq(frames, time).pose;
      let raw = solve(pose);
      if (model)
        raw = applyOpeningBow(raw, openingBowAngle(model.opening, time % seqDuration(frames)));
      // Mirroring solved landmarks also covers bows and the final world frames.
      if (flipped) {
        raw = model
          ? reflectJoints(raw)
          : solve(
              evalSeq(
                frames.map((f) => ({ ...f, p: mirror(f.p) })),
                time,
              ).pose,
            );
      }
      const before = JSON.stringify(raw);
      const legacy = constrainJoints(raw),
        human = fitConstrainedMpfbArms(legacy);
      assert.equal(JSON.stringify(raw), before, 'projection must not mutate a shared pose');
      for (const [source, bucket] of [
        [raw, entry.rawViolations],
        [fitMpfbArms(raw), entry.rawHumanViolations],
      ]) {
        for (const v of jointViolations(source)) {
          const key = `${v.joint}.${v.axis}`;
          const previous = bucket[key];
          if (!previous || excess(v) > previous.excessDegrees)
            bucket[key] = {
              value: round(v.value),
              range: v.range,
              excessDegrees: round(excess(v)),
              time: round(time),
              side: v.side,
              mirrored: flipped,
              step: model ? (model.steps.findLast((s) => time >= s.tB)?.k ?? 0) : undefined,
            };
        }
      }
      for (const final of [legacy, human]) {
        const failures = jointViolations(final);
        entry.finalViolations += failures.length;
        assert.deepEqual(failures, [], `${name} ${time}: final joint limits`);
        assert.ok(measureJoints(final).every((v) => Number.isFinite(v.value)));
        for (const side of ['L', 'R']) {
          for (const [a, b, c] of [
            [`sh${side}`, `el${side}`, null],
            [`hip${side}`, `knee${side}`, `foot${side}`],
          ]) {
            assert.ok(
              Math.abs(len(sub(final[b], final[a])) - len(sub(raw[b], raw[a]))) < 1e-7,
              'upper segment length',
            );
            const end = c ? final[c].p : final[`h${side}`].w;
            const originalEnd = c ? raw[c].p : raw[`h${side}`].w;
            assert.ok(
              Math.abs(len(sub(end, final[b])) - len(sub(originalEnd, raw[b]))) < 1e-7,
              'lower segment length',
            );
          }
          assert.ok(
            Math.abs(dot(final[`h${side}`].f, final[`h${side}`].t)) < 1e-7,
            'orthogonal hand frame',
          );
          entry.maxWristCorrectionMetres = Math.max(
            entry.maxWristCorrectionMetres,
            len(sub(final[`h${side}`].w, raw[`h${side}`].w)),
          );
          entry.maxAnkleCorrectionMetres = Math.max(
            entry.maxAnkleCorrectionMetres,
            len(sub(final[`foot${side}`].p, raw[`foot${side}`].p)),
          );
        }
      }
      entry.maxFinalTorsoPenetration = Math.max(
        entry.maxFinalTorsoPenetration,
        armTorsoPenetration(human, 'L'),
        armTorsoPenetration(human, 'R'),
      );
      entry.samples++;
      samples++;
    }
  for (const key of [
    'maxWristCorrectionMetres',
    'maxAnkleCorrectionMetres',
    'maxFinalTorsoPenetration',
  ])
    entry[key] = round(entry[key]);
  report.sequences.push(entry);
}
report.totalSamples = samples;
report.flaggedSequences = report.sequences.filter(
  (s) => Object.keys(s.rawViolations).length || Object.keys(s.rawHumanViolations).length,
).length;
if (process.argv.includes('--report'))
  await writeFile(
    new URL('../docs/joint-audit.json', import.meta.url),
    JSON.stringify(report, null, 2) + '\n',
  );
console.log(
  `Joint ROM checks passed: ${report.sequences.length} sequences, ${samples} poses, both models and mirrors; ${report.flaggedSequences} original sequences require correction. See docs/joint-audit.json.`,
);
