import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { createKataPlayback, crossedKiai } from '../public/js/core/kata-playback.js';
import { KATA } from '../public/js/core/kata.js';
import { createPronunciationAudio } from '../public/js/pronunciation-audio.js';
import { pronunciationClips } from '../public/js/pronunciation-clips.js';
import { pronunciationKey } from '../public/js/pronunciation-audio.js';
import { GLOSS } from '../public/js/data/techniques.js';
import {
  openingBowAngle,
  applyOpeningBow,
  openingCuesBetween,
} from '../public/js/core/kata-opening.js';
import { evalSeq } from '../public/js/core/animation.js';
import { solve } from '../public/js/core/kinematics.js';
import { kihonName, kataName } from '../public/js/technique-names.js';
import { TECHS } from '../public/js/data/techniques.js';
import { KATA_CATALOG } from '../public/js/data/kata-catalog.js';

const ageUke = TECHS.find((technique) => technique.id === 'age_uke');
const example = {
  rom: 'Hidari Jōdan age-uke',
  kj: '左上段上げ受け',
  kana: 'ひだり じょうだん あげうけ',
};
for (const [side, height, rom, kana] of [
  [true, true, 'Hidari Jōdan age-uke', 'ひだり じょうだん あげうけ'],
  [false, true, 'Jōdan age-uke', 'じょうだん あげうけ'],
  [true, false, 'Hidari age-uke', 'ひだり あげうけ'],
  [false, false, 'Age-uke', 'あげうけ'],
]) {
  const options = { side, height };
  assert.equal(kataName(example, options).nm, rom);
  assert.equal(kataName(example, options).kana, kana);
  assert.equal(kihonName(ageUke, { side: 'hidari', lv: 'jodan' }, options).kana, kana);
  for (const technique of TECHS) {
    for (const side of ['hidari', 'migi']) {
      for (const lv of technique.levels.length ? technique.levels : ['chudan']) {
        const name = kihonName(technique, { side, lv }, options);
        assert.ok(
          pronunciationClips[pronunciationKey(name.kana)],
          `missing pronunciation: ${name.nm}`,
        );
      }
    }
  }
  for (const kata of KATA_CATALOG) {
    for (const info of kata.info) {
      const name = kataName(info, options);
      assert.ok(
        pronunciationClips[pronunciationKey(name.kana)],
        `missing kata pronunciation: ${name.nm}`,
      );
    }
  }
}
const gedanBarai = TECHS.find((technique) => technique.id === 'gedan_barai');
assert.equal(
  kihonName(gedanBarai, { side: 'hidari' }, { side: false, height: false }).nm,
  'Gedan-barai',
);
assert.equal(
  kataName(
    { rom: 'Hidari Gedan-barai', kj: '左下段払い', kana: 'ひだり げだんばらい' },
    { side: false, height: false },
  ).nm,
  'Gedan-barai',
);

const phrases = JSON.parse(readFileSync(new URL('./pronunciation-phrases.json', import.meta.url)));
for (const [term, [, kana]] of Object.entries(GLOSS)) {
  assert.ok(pronunciationClips[pronunciationKey(kana)], `glossary audio is bundled: ${term}`);
}
for (const phrase of phrases) {
  assert.equal(pronunciationClips[pronunciationKey(phrase.text)], phrase.file);
  for (const folder of ['', 'male/']) {
    const clip = new URL('../public/audio/ja/' + folder + phrase.file, import.meta.url);
    assert.ok(statSync(clip).size > 512, 'bundled Japanese clip: ' + folder + phrase.text);
  }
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
assert.equal(openingBowAngle(KATA.opening, KATA.opening.bowed), 30);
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
let rejectPlayback = false,
  autoplayBlocked = 0;
const host = {
  Audio: class {
    constructor() {
      media.push(this);
    }
    pause() {
      this.paused = true;
    }
    load() {
      this.loads = (this.loads || 0) + 1;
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
  onAutoplayBlocked: () => autoplayBlocked++,
});
audio.speak('ひだり げだんばらい');
assert.match(media[0].src, /audio\/ja\/[a-f0-9]+\.mp3$/);
assert.equal(media[0].volume, 1);
assert.equal(media[0].muted, false);
assert.equal(speaking.at(-1), true);
audio.setVoiceVolume(0.35);
assert.equal(media[0].volume, 0.35, 'adjust the active pronunciation');
audio.setKiaiVolume(0.2);
assert.equal(media[0].volume, 0.35, 'kiai level is independent of speech');
const stale = media[0].onplaying;
audio.cancel();
stale();
assert.equal(speaking.at(-1), false);
audio.speak('ひだり げだんばらい', 0.5);
assert.ok(media[0].playbackRate < 1, 'slow pronunciation keeps pitch');
audio.playKiai();
assert.match(
  media[1].src,
  /audio\/ja\/kiai-short\.mp3$/,
  'feminine voice keeps the original male kiai',
);
assert.equal(media[1].volume, 0.2);
assert.equal(media[0].paused, false, 'kiai leaves the count playing');
assert.equal(media[0].volume, 0.35 * 0.3, 'counting is quieter while kiai sounds');
audio.setVoiceVolume(0);
assert.equal(media[1].volume, 0.2);
audio.speak('ようい');
assert.equal(media[0].volume, 0, 'zero volume persists for the next pronunciation');
assert.equal(media[1].paused, false, 'the next count cannot cut off the kiai');
const staleKiaiEnd = media[1].onended;
media[1].onended();
audio.setVoiceVolume(0.7);
audio.setVoice('male');
assert.equal(media[0].paused, true, 'changing voice stops the previous pronunciation');
audio.speak('ようい');
assert.match(media[0].src, /audio\/ja\/male\/[a-f0-9]+\.mp3$/);
assert.equal(media[0].volume, 0.7, 'voice selection preserves the pronunciation volume');
audio.playKiai();
assert.match(media[1].src, /audio\/ja\/kiai-short\.mp3$/, 'the kiai has its own recording');
staleKiaiEnd();
assert.equal(media[1].paused, false, 'an earlier kiai completion cannot stop the next shout');
audio.setVoice('female');
assert.equal(media[1].paused, false, 'voice selection does not interrupt a kiai');
audio.speak('ようい');
assert.match(media[0].src, /audio\/ja\/[a-f0-9]+\.mp3$/);
audio.setVoice('invalid');
audio.speak('ようい');
assert.match(media[0].src, /audio\/ja\/[a-f0-9]+\.mp3$/, 'unknown voices fall back to feminine');
audio.cancelKiai();
assert.equal(media[0].paused, false, 'toggling kiai preserves speech');
audio.playKiai();
assert.match(
  media[1].src,
  /audio\/ja\/kiai-short\.mp3$/,
  'changing speech voice keeps the original male kiai',
);
audio.cancelKiai();
assert.equal(media[1].paused, true, 'switching off an active kiai silences it immediately');
assert.equal(media[0].paused, false, 'switching off kiai leaves speech playing');
assert.equal(media[0].volume, 0.7, 'speech returns to its selected volume');
let timeLeft = 0.6;
media[0].duration = 0.8;
audio.speak('いち', 0.85, () => timeLeft);
assert.ok(media[0].playbackRate > 1 && media[0].playbackRate < 2, 'fit count to movement');
audio.playKiai();
timeLeft = 0.1;
audio.fitCue();
assert.ok(media[0].paused, 'skip a late count instead of carrying it into the next move');
assert.equal(media[1].paused, false, 'dropping a late count preserves kiai');
rejectPlayback = true;
audio.speak('ようい');
await new Promise((resolve) => setImmediate(resolve));
assert.equal(autoplayBlocked, 1, 'detect browser autoplay rejection for page-wide activation');
assert.equal(messages.at(-1), '', 'autoplay rejection does not ask for a sound activation button');
assert.equal(media[1].paused, false, 'a count playback failure preserves kiai');
rejectPlayback = false;
audio.cancelKiai();
const firstPrepared = media.length;
const wasPaused = media[0].paused;
audio.preload(['いち', 'に', 'いち']);
assert.equal(media.length, firstPrepared + 2, 'prepare each count once');
assert.equal(media[0].paused, wasPaused, 'preloading does not interrupt playback');
assert.equal(media[firstPrepared].loads, 1);
audio.speak('いち');
assert.equal(media[firstPrepared].paused, false, 'play the already buffered count');
assert.equal(media[firstPrepared].currentTime, 0);
audio.playKiai();
assert.equal(media[firstPrepared].paused, false, 'a kiai preserves the buffered count');
assert.match(media[1].src, /kiai-short\.mp3$/);
audio.cancelVoice();
assert.equal(media[firstPrepared].paused, true, 'voice mute stops the count');
assert.equal(media[1].paused, false, 'voice mute preserves kiai');
audio.speak('に');
assert.equal(media[firstPrepared + 1].volume, 0.7 * 0.3, 'the next buffered count stays quieter');
media[1].onended();
assert.equal(media[firstPrepared + 1].volume, 0.7, 'kiai completion restores the count volume');
assert.equal(media[firstPrepared + 1].paused, false, 'the count continues through kiai completion');
assert.equal(speaking.at(-1), true, 'kiai completion does not clear the speaking indicator');
audio.setVoice('male');
audio.preload(['いち']);
assert.equal(media.length, firstPrepared + 3, 'prepare the selected voice separately');
audio.speak('いち');
assert.match(media.at(-1).src, /audio\/ja\/male\//);
assert.equal(media.at(-1).paused, false);
audio.setVoice('female');
audio.preload(['いち']);
assert.equal(media.length, firstPrepared + 3, 'reuse the previously prepared voice');
media[firstPrepared].currentTime = 0.3;
audio.speak('いち');
assert.equal(media[firstPrepared].currentTime, 0, 'restart a repeated count from the beginning');
audio.playKiai();
audio.cancel();
assert.equal(media[firstPrepared].paused, true, 'navigation stops speech');
assert.equal(media[1].paused, true, 'navigation also stops kiai');
console.log(
  'Playback checks passed: animated navigation, continuous playback, MP3 pronunciation, autoplay activation, and kiai impact timing.',
);
