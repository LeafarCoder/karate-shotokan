import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { createKataPlayback, crossedKiai } from '../public/js/core/kata-playback.js';
import { KATA } from '../public/js/core/kata.js';
import { createPronunciationAudio } from '../public/js/pronunciation-audio.js';
import { pronunciationClips } from '../public/js/pronunciation-clips.js';
import { pronunciationKey } from '../public/js/pronunciation-audio.js';

const phrases = JSON.parse(readFileSync(new URL('./pronunciation-phrases.json', import.meta.url)));
for (const phrase of phrases) {
  assert.equal(pronunciationClips[pronunciationKey(phrase.text)], phrase.file);
  const clip = new URL('../public/audio/ja/' + phrase.file, import.meta.url);
  assert.ok(statSync(clip).size > 512, 'bundled Japanese clip: ' + phrase.text);
}
assert.ok(statSync(new URL('../public/audio/ja/kiai.mp3', import.meta.url)).size > 512);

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
assert.equal(playback.time, KATA.steps[1].tA);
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
assert.match(media[0].src, /kiai\.mp3$/);
rejectPlayback = true;
audio.speak('ようい');
await new Promise((resolve) => setImmediate(resolve));
assert.match(messages.at(-1), /Brave.*Som/);
console.log(
  'Playback checks passed: animated navigation, continuous playback, MP3 pronunciation, Brave permission errors, and kiai impact timing.',
);
