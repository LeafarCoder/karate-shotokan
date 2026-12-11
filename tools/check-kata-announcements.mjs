import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { createStageCallout } from '../public/js/stage-callout.js';
import { createPronunciationAudio, pronunciationKey } from '../public/js/pronunciation-audio.js';
import { announcementClips } from '../public/js/announcement-clips.js';
import { KATA_CATALOG } from '../public/js/data/kata-catalog.js';

assert.equal(Object.keys(announcementClips).length, 5);
for (const kata of KATA_CATALOG) {
  const file = announcementClips[pronunciationKey(kata.kana)];
  assert.ok(file, kata.name + ' has a declaration recording');
  assert.equal(kata.model.opening.cues[1].text, kata.kana);
  for (const voice of ['', 'male/']) {
    assert.ok(
      statSync(new URL('../public/audio/ja/' + voice + 'announcements/' + file, import.meta.url))
        .size > 512,
    );
  }
}
const classes = new Set(),
  timers = new Map();
let lastTimer = 0;
const element = {
  textContent: '',
  classList: {
    add: (value) => classes.add(value),
    remove: (value) => classes.delete(value),
    toggle: (value, enabled) => (enabled ? classes.add(value) : classes.delete(value)),
  },
};
const callout = createStageCallout(element, {
  setTimer: (fn, delay) => {
    timers.set(++lastTimer, { fn, delay });
    return lastTimer;
  },
  clearTimer: (id) => timers.delete(id),
});
callout.kata('平安初段');
assert.equal(element.textContent, '平安初段');
assert.ok(classes.has('on') && classes.has('kata-announcement'));
assert.equal(timers.get(lastTimer).delay, 1900);
callout.kata('平安二段');
assert.equal(timers.size, 1, 'a repeated announcement replaces the previous timer');
callout.kiai();
assert.equal(element.textContent, '気合', 'kiai never retains the preceding kata title');
assert.ok(!classes.has('kata-announcement'));
assert.equal(timers.size, 1);
assert.equal(timers.get(lastTimer).delay, 1000);
timers.get(lastTimer).fn();
assert.ok(!classes.has('on'));
callout.kata('平安五段');
callout.clear();
assert.equal(timers.size, 0);
assert.ok(!classes.has('on'), 'changing kata/mode removes the effect');

const media = [];
const player = createPronunciationAudio({
  host: {
    Audio: class {
      constructor() {
        media.push(this);
      }
      load() {}
      pause() {
        this.paused = true;
      }
      play() {
        this.paused = false;
        this.onplaying?.();
        return Promise.resolve();
      }
    },
  },
  onStatus: () => {},
  onSpeaking: () => {},
});
player.setVoiceVolume(0.4);
player.preload(['へいあん しょだん'], true);
player.announce('へいあん しょだん');
assert.match(media.at(-1).src, /audio\/ja\/announcements\/.*\.mp3$/);
assert.equal(media.at(-1).volume, 0.4, 'announcement respects the voice volume');
assert.equal(
  media.at(-1).playbackRate,
  1,
  'authored delivery plays without runtime pitch distortion',
);
player.setVoice('male');
player.announce('へいあん しょだん');
assert.match(media[0].src, /audio\/ja\/male\/announcements\/.*\.mp3$/);
player.speak('へいあん しょだん');
assert.match(
  media[0].src,
  /audio\/ja\/male\/[a-f0-9]+\.mp3$/,
  'normal study speech retains its ordinary recording',
);
player.setKiaiVolume(0.25);
player.playKiai();
assert.match(media[1].src, /audio\/ja\/kiai-short\.mp3$/, 'masculine voice uses the male kiai');
assert.equal(media[1].volume, 0.25, 'kiai retains its independent volume');
assert.equal(media[0].paused, false, 'kiai does not stop pronunciation');
player.announce('へいあん しょだん');
assert.equal(media[1].paused, false, 'an announcement does not interrupt kiai');
console.log(
  'Kata announcements passed: five names, two voices, dedicated delivery, transient Japanese text, interruption and independent volume controls.',
);
