import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { createKataPlayback, crossedKiai } from '../public/js/core/kata-playback.js';
import { KATA } from '../public/js/core/kata.js';
import { createPronunciationAudio } from '../public/js/pronunciation-audio.js';
import { pronunciationClips } from '../public/js/pronunciation-clips.js';
import { pronunciationKey } from '../public/js/pronunciation-audio.js';
import {
  openingBowAngle,
  applyOpeningBow,
  openingCuesBetween,
} from '../public/js/core/kata-opening.js';
import { evalSeq } from '../public/js/core/animation.js';
import { solve } from '../public/js/core/kinematics.js';

const phrases = JSON.parse(readFileSync(new URL('./pronunciation-phrases.json', import.meta.url)));
for (const phrase of phrases) {
  assert.equal(pronunciationClips[pronunciationKey(phrase.text)], phrase.file);
  const clip = new URL('../public/audio/ja/' + phrase.file, import.meta.url);
  assert.ok(statSync(clip).size > 512, 'bundled Japanese clip: ' + phrase.text);
}
assert.ok(statSync(new URL('../public/audio/ja/kiai-short.mp3', import.meta.url)).size > 512);

const controls = createKataPlayback(KATA.steps);
const { playback } = controls;
controls.play();
controls.update(0.2, 0.8);
const midMove = playback.time;
controls.pause();
controls.update(1, 1);
assert.equal(playback.time, midMove, 'pause must keep the current pose');
controls.step(1);
assert.equal(playback.time, midMove, 'next must not jump to the transition start');
assert.equal(playback.playing, false, 'step navigation stays paused');
while (playback.target !== null) controls.update(0.05, 1);
assert.equal(playback.time, KATA.steps[0].tA, 'the first step completes the opening ceremony');
controls.go(5);
while (playback.target !== null) controls.update(0.05, 1);
const beforeReverse = playback.time;
controls.step(-1);
assert.equal(playback.time, beforeReverse, 'previous must not jump');
controls.update(0.05, 1);
assert.ok(playback.time < beforeReverse && playback.time > KATA.steps[4].tA);
controls.pause();
const pausedReverse = playback.time;
controls.update(1, 1);
assert.equal(playback.time, pausedReverse, 'pause must also stop a reversing step');
controls.play();
controls.update(0.05, 1);
assert.ok(playback.time > pausedReverse, 'Play resumes forwards from the displayed pose');
controls.pause();
controls.go(3);
controls.step(1);
assert.equal(playback.target, KATA.steps[4].tA, 'rapid navigation uses the requested destination');
controls.restart();
controls.play();
controls.update(KATA.total * 2, 1);
assert.equal(playback.time, KATA.steps.at(-1).tA, 'continuous playback ends at Yame');
assert.equal(playback.playing, false);
controls.play();
assert.equal(playback.time, 0, 'Play at the end restarts the complete kata');
controls.restart();
controls.step(-1);
controls.update(1, 1);
assert.equal(playback.time, 0);

// Selecting a row jumps directly to its final position, then Play continues there.
controls.play();
controls.go(3);
assert.equal(controls.seek(9), 9);
assert.equal(playback.time, KATA.steps[9].tA);
assert.equal(playback.target, null);
assert.equal(playback.playing, false);
controls.play();
controls.update(0.1, 1);
assert.ok(playback.time > KATA.steps[9].tA);
controls.seek(0);
assert.equal(playback.time, 0, 'selecting the greeting returns to musubi-dachi');
controls.seek(999);
assert.equal(playback.time, KATA.steps.at(-1).tA, 'selection stays inside the kata');
controls.restart();

assert.equal(KATA.opening.cues[0].text, 'おす');
assert.equal(KATA.opening.cues[1].text, 'へいあん しょだん');
assert.equal(KATA.opening.cues[2].text, 'ようい');
assert.ok(KATA.opening.cues[1].time > KATA.opening.upright, 'announce after standing upright');
assert.equal(openingBowAngle(KATA.opening, 0), 0);
assert.equal(openingBowAngle(KATA.opening, KATA.opening.bowed), 28);
assert.equal(openingBowAngle(KATA.opening, KATA.opening.upright), 0);
const startPose = KATA.frames[0].p;
const readyPose = KATA.frames[KATA.steps[0].last].p;
assert.ok(Math.abs(startPose.L.p[0] - startPose.R.p[0]) < 0.09, 'musubi heels start together');
assert.ok(Math.abs(readyPose.L.p[0] - readyPose.R.p[0]) > 0.25, 'hachiji opens the feet');
for (const cue of KATA.opening.cues) {
  assert.equal(openingCuesBetween(KATA.opening, cue.time - 0.01, cue.time).length, 1);
  assert.equal(openingCuesBetween(KATA.opening, cue.time, cue.time).length, 0);
  assert.equal(openingCuesBetween(KATA.opening, cue.time, cue.time - 0.01).length, 0);
}
const distance = (a, b) => Math.hypot(...a.map((value, index) => value - b[index]));
for (let time = 0; time <= KATA.opening.end; time += 0.025) {
  const joints = solve(evalSeq(KATA.frames, time).pose);
  const before = JSON.stringify(joints);
  const bowed = applyOpeningBow(joints, openingBowAngle(KATA.opening, time));
  for (const side of ['L', 'R']) {
    assert.deepEqual(bowed['foot' + side], joints['foot' + side], 'bow keeps feet planted');
    assert.ok(
      Math.abs(
        distance(bowed['sh' + side], bowed['el' + side]) -
          distance(joints['sh' + side], joints['el' + side]),
      ) < 1e-10,
    );
    assert.ok(
      Math.abs(
        distance(bowed['el' + side], bowed['h' + side].w) -
          distance(joints['el' + side], joints['h' + side].w),
      ) < 1e-10,
    );
  }
  assert.equal(JSON.stringify(joints), before, 'bow does not mutate solved choreography');
}

// A kiai fires at impact even though the frame index changed during preparation.
for (const frame of KATA.frames.filter((frame) => frame.kiai)) {
  assert.ok(crossedKiai(KATA.frames, frame.ta - 0.01, frame.ta));
  assert.ok(!crossedKiai(KATA.frames, frame.ta, frame.ta + 0.01), 'one shout per strike');
  assert.ok(
    !crossedKiai(KATA.frames, frame.ta + 0.01, frame.ta - 0.01),
    'reverse navigation is silent',
  );
  assert.ok(!crossedKiai(KATA.frames, frame.ta, frame.ta), 'pause must not repeat the shout');
}
const media = [],
  messages = [],
  speaking = [];
let rejectPlayback = false;
const host = {
  Audio: class {
    constructor() {
      media.push(this);
    }
    pause() {
      this.paused = true;
    }
    play() {
      this.paused = false;
      if (rejectPlayback)
        return Promise.reject(Object.assign(new Error(), { name: 'NotAllowedError' }));
      this.onplaying?.();
      return Promise.resolve();
    }
  },
};
const audio = createPronunciationAudio({
  host,
  onStatus: (message) => messages.push(message),
  onSpeaking: (value) => speaking.push(value),
});
audio.speak('ひだり げだんばらい');
assert.match(media[0].src, /audio\/ja\/[a-f0-9]+\.mp3$/);
assert.equal(media[0].volume, 1);
assert.equal(media[0].muted, false);
assert.equal(speaking.at(-1), true);
const stale = media[0].onplaying;
audio.cancel();
stale();
assert.equal(speaking.at(-1), false);
audio.speak('ひだり げだんばらい', 0.5);
assert.ok(media[0].playbackRate < 1, 'slow pronunciation keeps pitch');
audio.playKiai();
assert.match(media[0].src, /kiai-short\.mp3$/);
rejectPlayback = true;
audio.speak('ようい');
await new Promise((resolve) => setImmediate(resolve));
assert.match(messages.at(-1), /Brave.*Som/);
console.log(
  'Playback checks passed: animated navigation, continuous playback, MP3 pronunciation, Brave permission errors, and kiai impact timing.',
);
