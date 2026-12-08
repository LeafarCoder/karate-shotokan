import assert from 'node:assert/strict';
import { TECHS } from '../public/js/data/techniques.js';
import { getSeq } from '../public/js/core/techniques.js';
import { evalSeq, seqDuration } from '../public/js/core/animation.js';
import { solve } from '../public/js/core/kinematics.js';
import { mirror } from '../public/js/core/poses.js';
import { add, cross, dot, len, mul, nrm, rotY, sub } from '../public/js/core/math.js';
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

function checkGyakuReturn(name, frames) {
  function roll(joints, side) {
    const hand = joints['h' + side];
    const upper = sub(joints['el' + side], joints['sh' + side]);
    const neutral = cross(nrm(cross(upper, hand.f)), hand.f);
    return Math.atan2(dot(cross(neutral, hand.t), hand.f), dot(neutral, hand.t));
  }
  let startTime = frames[0].h;
  for (let i = 1; i < frames.length; i++) {
    const from = frames[i - 1].p,
      frame = frames[i];
    const side = frame.p.LH.hikite ? 'L' : 'R',
      key = side + 'H';
    const path = sub(frame.p[key].p, from[key].p);
    for (const fit of [(j) => j, fitMpfbArms]) {
      const start = roll(fit(solve(from)), side),
        end = roll(fit(solve(frame.p)), side);
      let previous = start;
      for (let n = 1; n <= 100; n++) {
        const { pose } = evalSeq(frames, startTime + (frame.t * n) / 100);
        const angle = roll(fit(solve(pose)), side);
        assert.ok(Math.abs(angle - previous) < Math.PI / 12, name + ' sudden palm rotation');
        const travel = dot(sub(pose[key].p, from[key].p), path) / dot(path, path);
        if (travel > 0.4 && travel < 0.9) {
          const progress = (angle - start) / (end - start);
          assert.ok(
            Math.abs(progress - travel) < 0.2,
            name + ' palm rotation out of sync with wrist',
          );
        }
        previous = angle;
      }
    }
    startTime += frame.t + frame.h;
  }
}
let samples = 0,
  maximumOverlap = 0,
  maximumJump = 0;
for (const { name, frames, flipped } of sequences) {
  if (name.startsWith('gyaku:')) {
    checkGyakuReturn(name, flipped ? frames.map((f) => ({ ...f, p: mirror(f.p) })) : frames);
  }
  const lowGuard = name.startsWith('mae:') || name.startsWith('gedan_barai:');
  let previous, previousClassic;
  const tracked =
    name.startsWith('age_uke:') || name.startsWith('choku:') || name.startsWith('shuto_uchi:');
  const playback = flipped && tracked ? frames.map((f) => ({ ...f, p: mirror(f.p) })) : frames;
  // Include the first rendered sample of the next cycle for tracked loops.
  const duration = seqDuration(frames);
  const end = tracked ? duration + 0.004 : duration;
  for (let time = 0; time < end; time += 0.004) {
    const sample = evalSeq(playback, time);
    const classic = solve(flipped && !tracked ? mirror(sample.pose) : sample.pose);
    const pose = fitMpfbArms(classic);
    if (lowGuard) {
      const side = flipped ? 'R' : 'L';
      for (const rig of [classic, pose]) {
        const hand = rig['h' + side],
          hip = rig['hip' + side];
        const thigh = sub(rig['knee' + side], hip);
        const knuckles = sub(add(hand.w, mul(hand.f, 0.09)), hip);
        const along = Math.max(0, Math.min(1, dot(knuckles, thigh) / dot(thigh, thigh)));
        // Reserve room for the fist, the trouser leg, and the visible gap.
        assert.ok(
          len(sub(knuckles, mul(thigh, along))) > 0.19,
          name + ' fist crowds front thigh at ' + time,
        );
      }
    }
    if (tracked && previous) {
      // A wrist can stay in place while the whole palm flips. Compare rendered
      // directions as well as positions, including entry into and out of holds.
      const limit =
        name.startsWith('choku:') || name.startsWith('shuto_uchi:')
          ? 5
          : sample.idx === frames.length - 1 || time >= duration
            ? 2
            : 8;
      for (const [current, last] of [
        [classic, previousClassic],
        [pose, previous],
      ]) {
        for (const side of ['L', 'R']) {
          const directions = (j) => [
            nrm(sub(j['el' + side], j['sh' + side])),
            j['h' + side].f,
            j['h' + side].t,
          ];
          if (name.startsWith('choku:')) {
            // Measure sideways travel in the torso frame, independent of facing
            // and camera angle. Include room for the clothed arm.
            const shoulder = current['sh' + side];
            const outward = side === 'L' ? 1 : -1;
            const beyondShoulder = (p) => outward * rotY(sub(p, shoulder), -current.T)[0];
            assert.ok(beyondShoulder(current['h' + side].w) < 0.045, name + ' wrist flares out');
            assert.ok(beyondShoulder(current['el' + side]) < 0.085, name + ' elbow flares out');
            // A reversed roll is smooth too. Check which side of the forearm
            // the thumb passes, measured against the inside of the elbow.
            const [upper, fore, thumb] = directions(current);
            const neutral = cross(nrm(cross(upper, fore)), fore);
            assert.ok(
              dot(thumb, neutral) > Math.cos((130 * Math.PI) / 180),
              name + ' reversed forearm roll at ' + time + ' on ' + side,
            );
          }
          const before = directions(last);
          directions(current).forEach((v, i) =>
            assert.ok(
              dot(v, before[i]) > Math.cos((limit * Math.PI) / 180),
              name + ' arm rotation at ' + time,
            ),
          );
        }
      }
    }
    previousClassic = classic;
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
