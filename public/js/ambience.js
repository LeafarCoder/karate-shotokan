import { reactorAudio } from './reactor-audio.js';
import { startVolcanicTexture } from './volcanic-audio.js';

// Each layer filters stereo noise into a different frequency band. Independent
// swells keep the larger sounds moving without replaying a fixed recording.
const environments = {
  reator: {
    layers: [
      [185, 0.29, 7.3],
      [840, 0.086, 11.6],
    ],
  },
  dojo: {
    layers: [
      [520, 0.13, 16],
      [150, 0.08, 23],
    ],
    detail: 'wood',
    interval: [9, 20],
  },
  natureza: {
    layers: [],
    detail: 'bird',
    interval: [3, 10],
  },
  praia: {
    layers: [
      [470, 0.58, 8.7],
      [2300, 0.31, 9.1],
      [4100, 0.09, 6.3],
    ],
    detail: 'gull',
    interval: [14, 30],
  },
  vulcao: {
    layers: [
      [90, 0.52, 5.2],
      [460, 0.16, 8.7],
    ],
  },
  neve: {
    layers: [
      [1100, 0.12, 14],
      [240, 0.09, 19],
    ],
  },
};
const between = (min, max) => min + Math.random() * (max - min);

function stereoNoise(ctx) {
  const noise = ctx.createBuffer(2, ctx.sampleRate * 3, ctx.sampleRate);
  for (let channel = 0; channel < noise.numberOfChannels; channel++) {
    const data = noise.getChannelData(channel);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noise;
}

// A narrow, steady trickle sits on one side of the listener. Short rising
// resonances give individual bubbles a voice over the running water.
function streamBuffer(ctx) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 9, ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let time = 0; time < buffer.duration; time += between(0.018, 0.115)) {
    const start = Math.floor(time * ctx.sampleRate);
    const duration = Math.floor(between(0.025, 0.1) * ctx.sampleRate);
    const pitch = between(580, 2300);
    const rise = between(0.12, 0.7);
    const amplitude = between(0.014, 0.07);
    let phase = 0;
    for (let i = 0; i < duration; i++) {
      const t = i / duration;
      phase += (2 * Math.PI * pitch * (1 + t * rise)) / ctx.sampleRate;
      const envelope = Math.min(1, t * 16) * Math.exp(-5 * t) * (1 - t);
      samples[(start + i) % samples.length] += amplitude * envelope * Math.sin(phase);
    }
  }
  return buffer;
}

function startForest(ctx, noise, output) {
  // Diffuse foliage and the stream's brighter hiss occupy different bands.
  const texture = ctx.createBufferSource();
  texture.buffer = noise;
  texture.loop = true;
  for (const [frequency, level, pan] of [
    [3100, 0.042, -0.5],
    [1650, 0.095, 0.38],
  ]) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 0.85;
    const gain = ctx.createGain();
    gain.gain.value = level;
    const position = ctx.createStereoPanner();
    position.pan.value = pan;
    texture.connect(filter).connect(gain).connect(position).connect(output);
  }
  const water = ctx.createBufferSource();
  water.buffer = streamBuffer(ctx);
  water.loop = true;
  const bank = ctx.createStereoPanner();
  bank.pan.value = 0.38;
  water.connect(bank).connect(output);
  texture.start();
  water.start();
  return [texture, water];
}

function startScene(ctx, noise, environment, master, getGullRecording) {
  const { layers, detail, interval } = environments[environment];
  const output = ctx.createGain();
  const now = ctx.currentTime;
  output.gain.setValueAtTime(0, now);
  output.gain.linearRampToValueAtTime(0.52, now + 0.7);
  output.connect(master);
  const sources =
    environment === 'natureza'
      ? startForest(ctx, noise, output)
      : environment === 'vulcao'
        ? startVolcanicTexture(ctx, output)
        : [];
  const sync = environment === 'reator' ? reactorAudio(ctx, output, sources) : null;
  for (const [cutoff, level, period] of layers) {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    filter.Q.value = 0.35;
    const envelope = ctx.createGain();
    envelope.gain.value = level * 0.58;
    const swell = ctx.createOscillator();
    swell.frequency.value = 1 / period;
    const depth = ctx.createGain();
    depth.gain.value = level * 0.42;
    swell.connect(depth).connect(envelope.gain);
    source.connect(filter).connect(envelope).connect(output);
    source.start(now, between(0, noise.duration));
    swell.start();
    sources.push(source, swell);
  }

  function note(start, duration, frequencies, level, type, pan) {
    const voice = ctx.createOscillator();
    voice.type = type;
    const gain = ctx.createGain();
    const position = ctx.createStereoPanner();
    position.pan.value = pan;
    frequencies.forEach((hz, index) => {
      const t = start + (duration * index) / (frequencies.length - 1);
      if (index === 0) voice.frequency.setValueAtTime(hz, t);
      else voice.frequency.exponentialRampToValueAtTime(hz, t);
    });
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(level, start + duration * 0.19);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    voice.connect(gain).connect(position).connect(output);
    voice.start(start);
    voice.stop(start + duration);
    voice.onended = () => {
      voice.disconnect();
      gain.disconnect();
      position.disconnect();
    };
  }

  let timer;
  function scheduleDetail(delay) {
    timer = setTimeout(() => {
      const start = ctx.currentTime;
      const pan = between(-0.75, 0.75);
      const pitch = between(0.86, 1.14);
      if (detail === 'gull') {
        const buffer = getGullRecording();
        if (buffer) {
          const call = ctx.createBufferSource();
          call.buffer = buffer;
          const position = ctx.createStereoPanner();
          position.pan.value = pan;
          call.connect(position).connect(output);
          call.start(start);
          call.onended = () => {
            call.disconnect();
            position.disconnect();
          };
        }
      } else if (detail === 'bird') {
        const count = Math.floor(between(2, 5));
        const spacing = between(0.18, 0.31);
        for (let i = 0; i < count; i++) {
          const hz = between(2100, 2450) * pitch;
          note(
            start + i * spacing,
            between(0.11, 0.19),
            [hz, hz * (i % 2 ? 1.16 : 1.53), hz * 1.07],
            0.039,
            'sine',
            pan,
          );
        }
      } else {
        note(start, 0.14, [215 * pitch, 142 * pitch], 0.07, 'triangle', pan);
        note(start + 0.025, 0.11, [450 * pitch, 310 * pitch], 0.023, 'sine', pan);
      }
      scheduleDetail(between(...interval));
    }, delay * 1000);
  }
  if (detail) scheduleDetail(between(2, 6));
  return {
    sync,
    stop() {
      clearTimeout(timer);
      const time = ctx.currentTime;
      const end = time + 0.22;
      output.gain.cancelScheduledValues(time);
      output.gain.setValueAtTime(0.52 * Math.min(1, (time - now) / 0.7), time);
      output.gain.linearRampToValueAtTime(0, end);
      for (const source of sources) source.stop(end);
      const previousEnd = sources[0]?.onended;
      if (sources[0])
        sources[0].onended = () => {
          previousEnd?.();
          output.disconnect();
        };
      else output.disconnect();
    },
  };
}

export function createAmbience() {
  let ctx, noise, current, active, master;
  let volume = 0.3;
  let gullRecording;
  let loadingGull = false;
  function getGullRecording() {
    if (!gullRecording && !loadingGull) {
      loadingGull = true;
      fetch(new URL('../audio/ambience/herring-gull.mp3', import.meta.url))
        .then((response) => {
          if (!response.ok) throw new Error('Gull recording unavailable');
          return response.arrayBuffer();
        })
        .then((bytes) => ctx.decodeAudioData(bytes))
        .then((buffer) => {
          gullRecording = buffer;
        })
        .catch(() => {}) // The surf can still play while the recording is unavailable.
        .finally(() => {
          loadingGull = false;
        });
    }
    return gullRecording;
  }
  function setVolume(value) {
    volume = value;
    if (master) master.gain.setTargetAtTime(volume, ctx.currentTime, 0.015);
  }
  function update(environment, enabled, reactor) {
    const wanted = enabled ? environment : null;
    if (wanted !== current) {
      active?.stop();
      active = null;
      current = null;
    }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!wanted || !Audio || !Object.hasOwn(environments, wanted)) return;
    if (!ctx) {
      ctx = new Audio();
      noise = stereoNoise(ctx);
      master = ctx.createGain();
      master.gain.value = volume;
      master.connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (!active) {
      current = wanted;
      if (wanted === 'praia') getGullRecording();
      active = startScene(ctx, noise, wanted, master, getGullRecording);
    }
    if (reactor) active.sync?.(reactor);
  }
  return { update, setVolume };
}
