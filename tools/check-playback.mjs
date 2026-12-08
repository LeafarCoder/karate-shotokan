import assert from 'node:assert/strict';
import { createKataPlayback } from '../public/js/core/kata-playback.js';
import { KATA } from '../public/js/core/kata.js';
import { createPronunciationAudio } from '../public/js/pronunciation-audio.js';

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

const utterances = [],
  messages = [],
  speaking = [];
let voices = [{ lang: 'ja-JP', name: 'Japanese' }];
let resumes = 0;
const host = {
  speechSynthesis: {
    getVoices: () => voices,
    cancel() {},
    resume() {
      resumes++;
    },
    speak(utterance) {
      utterances.push(utterance);
    },
  },
  SpeechSynthesisUtterance: class {
    constructor(text) {
      this.text = text;
    }
  },
};
const audio = createPronunciationAudio({
  host,
  onStatus: (message) => messages.push(message),
  onSpeaking: (value) => speaking.push(value),
});
audio.speak('げだんばらい');
assert.equal(utterances[0].lang, 'ja-JP');
assert.equal(utterances[0].volume, 1);
assert.equal(utterances[0].text, 'げだんばらい');
assert.ok(resumes >= 1, 'speech must resume a paused browser queue');
utterances[0].onstart();
assert.equal(speaking.at(-1), true);
audio.cancel();
utterances[0].onstart();
assert.equal(speaking.at(-1), false, 'canceled speech must not restore the speaking indicator');
voices = [{ lang: 'pt-PT', default: true }];
audio.speak('げだんばらい');
assert.equal(utterances[1].lang, 'pt-PT');
assert.ok(!/[ぁ-ん]/.test(utterances[1].text), 'fallback voices receive pronounceable text');
utterances[1].onstart();
assert.match(messages.at(-1), /aproximação/);
voices = [{ lang: 'ja-JP' }];
audio.speak('ようい');
assert.equal(utterances[2].lang, 'ja-JP', 'late-loading Japanese voices are picked up');
utterances[2].onerror({ error: 'synthesis-unavailable' });
assert.match(messages.at(-1), /Não foi possível/);
createPronunciationAudio({ host: {}, onStatus: (m) => messages.push(m), onSpeaking() {} }).speak(
  'ようい',
);
assert.match(messages.at(-1), /não disponibiliza áudio/);
console.log(
  'Playback checks passed: animated reverse/next, pause/resume, continuous ending, and pronunciation voice/error handling.',
);
