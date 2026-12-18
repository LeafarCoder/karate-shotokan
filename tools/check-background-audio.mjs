import assert from 'node:assert/strict';
import { createPlaybackDriver } from '../public/js/playback-driver.js';
import { createKataAudio } from '../public/js/kata-audio.js';
import { kataAudioCues } from '../public/js/kata-audio-cues.js';
import { KATA_CATALOG } from '../public/js/data/kata-catalog.js';

let milliseconds = 0,
  raf,
  interval,
  listener,
  total = 0,
  rendered = 0;
const page = {
  hidden: false,
  addEventListener(type, handler) {
    listener = handler;
  },
  removeEventListener() {},
};
let resting = false;
const driver = createPlaybackDriver({
  idle: () => resting,
  tick: (dt) => {
    total += dt;
  },
  render: () => {
    rendered++;
  },
  page,
  host: {
    performance: { now: () => milliseconds },
    requestAnimationFrame(fn) {
      raf = fn;
      return 1;
    },
    cancelAnimationFrame() {},
    setInterval(fn) {
      interval = fn;
      return 1;
    },
    clearInterval() {
      interval = null;
    },
  },
});
driver.start();
milliseconds = 100;
raf(milliseconds);
assert.equal(total, 0.1);
page.hidden = true;
listener();
const count = rendered;
milliseconds = 5100;
interval();
assert.equal(total, 5.1, 'hidden playback advances by elapsed time without animation frames');
assert.equal(rendered, count, 'background playback does no 3D rendering');
page.hidden = false;
listener();
milliseconds = 5200;
raf(milliseconds);
assert(
  Math.abs(total - 5.2) < 1e-8,
  'returning to the tab neither freezes nor doubles playback time',
);
resting = true;
const startCount = rendered;
for (let i = 0; i < 120; i++) raf(5200 + ((i + 1) * 1000) / 120);
assert.equal(rendered - startCount, 30, 'paused scenery draws 30 frames on a 120 Hz screen');
assert(Math.abs(total - 6.2) < 1e-8, 'the full wall clock still advances');
resting = false;
for (let i = 1; i <= 12; i++) raf(6200 + (i * 1000) / 120);
assert.equal(rendered - startCount, 42, 'active playback immediately resumes full-rate rendering');
driver.stop();
assert.equal(interval, null);

const started = [],
  contexts = [];
let resumes = 0;
class AudioContext {
  constructor() {
    this.currentTime = 0;
    this.state = 'running';
    this.destination = {};
    contexts.push(this);
  }
  addEventListener() {}
  resume() {
    resumes++;
    this.state = 'running';
    return Promise.resolve();
  }
  createGain() {
    return {
      gain: { value: 1, setValueAtTime() {}, cancelScheduledValues() {} },
      connect() {},
      disconnect() {},
    };
  }
  decodeAudioData(file) {
    return Promise.resolve({ file, duration: file.includes('announcements') ? 1.2 : 0.4 });
  }
  createBufferSource() {
    const source = {
      playbackRate: { value: 1 },
      connect() {},
      disconnect() {},
      stop() {
        this.stopped = true;
      },
      start(when, offset) {
        started.push({ source: this, when, offset, buffer: this.buffer });
      },
    };
    return source;
  }
}
const host = {
  AudioContext,
  performance: { now: () => milliseconds },
  fetch: async (url) => ({ ok: true, arrayBuffer: async () => String(url) }),
};
const player = createKataAudio({ host });
let options = {
  kata: KATA_CATALOG[0],
  voice: 'female',
  position: 0,
  speed: 0.8,
  playing: true,
  enabled: true,
  count: true,
  kiai: true,
  voiceVolume: 0.7,
  kiaiVolume: 0.3,
};
milliseconds = 0;
player.update(options);
await new Promise((resolve) => setImmediate(resolve));
assert(player.active, 'ready soundtrack owns automatic kata speech');
const cues = kataAudioCues(options.kata);
assert.equal(
  started.length,
  cues.length,
  'all remaining voice and kiai events are queued on the audio clock at once',
);
assert.equal(started.filter((item) => item.buffer.file.includes('kiai-short')).length, 2);
assert(
  started.some((item) => item.buffer.file.includes('/announcements/')),
  'dedicated kata announcement is preserved',
);
assert(started.every((item) => !item.buffer.file.includes('/male/')));
assert(Math.abs(started[0].when - cues[0].time / 0.8) < 1e-8, 'opening audio uses playback speed');
const scheduled = started.length;
contexts[0].currentTime = 20;
milliseconds = 20000;
options = { ...options, position: 16 };
player.update(options);
assert.equal(
  started.length,
  scheduled,
  'background audio needs no further timer or animation callback to start each sound',
);
const beforeSpeed = started.map((item) => item.source);
options = { ...options, speed: 0.6 };
player.update(options);
assert(
  beforeSpeed.every((source) => source.stopped),
  'speed changes cancel the old schedule',
);
assert(
  started.slice(scheduled).every((item) => item.when >= 20),
  'rescheduling never replays old counts from their beginnings',
);
options = { ...options, voice: 'male' };
player.update(options);
await new Promise((resolve) => setImmediate(resolve));
assert(
  started.some((item) => item.buffer.file.includes('/male/')),
  'voice changes prepare the selected recorded voice',
);
options = { ...options, playing: false };
player.update(options);
assert(!player.active);
assert(
  started.every((item) => item.source.stopped),
  'pause immediately stops every scheduled sound',
);
player.update({ ...options, playing: true, enabled: false });
assert(!player.active, 'blocked autoplay does not start Web Audio');
const countBefore = started.length;
player.cancel();
contexts[0].state = 'suspended';
player.unlock();
await new Promise((resolve) => setImmediate(resolve));
assert.equal(resumes, 1);
assert.equal(
  started.length,
  countBefore,
  'a pending unlock cannot restart a cancelled or paused kata',
);
for (const kata of KATA_CATALOG) {
  const events = kataAudioCues(kata);
  assert(events.every((event) => event.time >= 0 && event.time <= kata.model.steps.at(-1).tA));
  assert.equal(
    events.filter((event) => event.channel === 'kiai').length,
    kata.model.frames.filter((frame) => frame.kiai).length,
  );
}
console.log(
  'Background audio passed: hidden wall-clock playback, no background rendering, complete scheduled soundtracks, speed/voice changes, pause/cancel and autoplay gating.',
);
