import { kataAudioCues } from './kata-audio-cues.js';

// Queue the entire remaining soundtrack on the audio clock. No animation frame
// or background timer is needed to start a count or kiai at its scheduled time.
export function createKataAudio({ host = window, onError = () => {}, onSchedule = () => {} } = {}) {
  let ctx,
    gains,
    state,
    prepared,
    preparing = '',
    generation = 0;
  let anchor = null,
    active = false,
    resumePending = false,
    retryAfter = 0,
    failedKey = '';
  const buffers = new Map(),
    sources = new Map();
  const now = () => host.performance.now();
  function context() {
    const Audio = host.AudioContext || host.webkitAudioContext;
    if (!Audio) return null;
    if (!ctx) {
      ctx = new Audio();
      gains = Object.fromEntries(
        ['voice', 'kiai'].map((channel) => {
          const gain = ctx.createGain();
          gain.connect(ctx.destination);
          return [channel, gain];
        }),
      );
      ctx.addEventListener?.('statechange', () => {
        if (ctx.state === 'running') schedule();
        else active = false;
      });
    }
    return ctx;
  }
  function stop() {
    for (const [source, gain] of sources) {
      source.onended = null;
      try {
        source.stop();
      } catch {}
      source.disconnect();
      gain.disconnect();
    }
    sources.clear();
    anchor = null;
    active = false;
  }
  function position() {
    return (
      state.position +
      (state.playing ? Math.max(0, (now() - state.updated) / 1000) * state.speed : 0)
    );
  }
  async function load(file) {
    if (!buffers.has(file))
      buffers.set(
        file,
        (async () => {
          const response = await host.fetch(new URL('../audio/ja/' + file, import.meta.url));
          if (!response.ok) throw Error('Kata audio unavailable');
          return ctx.decodeAudioData(await response.arrayBuffer());
        })().catch((error) => {
          buffers.delete(file);
          throw error;
        }),
      );
    return buffers.get(file);
  }
  function prepare() {
    if (!context() || !state) return;
    const key = state.kata.id + ':' + state.voice;
    if (prepared?.key === key || preparing === key || (failedKey === key && now() < retryAfter))
      return;
    const request = ++generation;
    preparing = key;
    const cues = kataAudioCues(state.kata, state.voice);
    Promise.all(cues.map(async (cue) => ({ ...cue, buffer: await load(cue.file) })))
      .then((loaded) => {
        if (request !== generation) return;
        prepared = { key, cues: loaded };
        preparing = '';
        schedule();
      })
      .catch((error) => {
        if (request === generation) {
          preparing = '';
          failedKey = key;
          retryAfter = now() + 30000;
          onError(error);
        }
      });
  }
  function schedule() {
    stop();
    if (
      !state?.playing ||
      !state.enabled ||
      ctx?.state !== 'running' ||
      prepared?.key !== state.kata.id + ':' + state.voice
    )
      return;
    const offset = position(),
      start = ctx.currentTime;
    const planned = prepared.cues
      .map((cue, index, cues) => {
        const next = cues.slice(index + 1).find((item) => item.channel === cue.channel);
        const available = next
          ? Math.max(0.05, (next.time - cue.time) / state.speed - 0.04)
          : Infinity;
        const rate = cue.channel === 'voice' ? Math.max(1, cue.buffer.duration / available) : 1;
        return { ...cue, rate, start: start + (cue.time - offset) / state.speed };
      })
      .filter((cue) => cue.rate <= 2 && cue.start + cue.buffer.duration / cue.rate > start);
    gains.voice.gain.value = state.count ? state.voiceVolume : 0;
    gains.kiai.gain.value = state.kiai ? state.kiaiVolume : 0;
    onSchedule();
    for (const cue of planned) {
      const source = ctx.createBufferSource(),
        gain = ctx.createGain();
      source.buffer = cue.buffer;
      source.playbackRate.value = cue.rate;
      source.connect(gain);
      gain.connect(gains[cue.channel]);
      const begins = Math.max(start, cue.start),
        bufferOffset = Math.max(0, start - cue.start) * cue.rate;
      gain.gain.setValueAtTime(1, begins);
      if (cue.channel === 'voice' && state.kiai && state.kiaiVolume > 0) {
        for (const shout of planned.filter((item) => item.channel === 'kiai')) {
          const end = shout.start + shout.buffer.duration;
          if (end > begins && shout.start < cue.start + cue.buffer.duration / cue.rate) {
            gain.gain.setValueAtTime(0.3, Math.max(begins, shout.start));
            gain.gain.setValueAtTime(1, end);
          }
        }
      }
      sources.set(source, gain);
      source.onended = () => {
        sources.delete(source);
        source.disconnect();
        gain.disconnect();
      };
      source.start(begins, bufferOffset);
    }
    anchor = { position: offset, time: start, speed: state.speed };
    active = true;
  }
  function unlock(force = false) {
    const audio = context();
    if (!audio || audio.state === 'running' || (resumePending && !force)) return;
    resumePending = true;
    audio
      .resume()
      .then(() => {
        resumePending = false;
        schedule();
      })
      .catch(() => {
        resumePending = false;
      });
  }
  return {
    get active() {
      return active;
    },
    unlock,
    update(options) {
      const previous = state;
      state = { ...options, updated: now() };
      prepare();
      if (!state.playing || !state.enabled) {
        stop();
        return;
      }
      unlock();
      if (ctx?.state !== 'running') return;
      const changed =
        !previous ||
        ['voice', 'speed', 'count', 'kiai', 'voiceVolume', 'kiaiVolume'].some(
          (key) => previous[key] !== state[key],
        ) ||
        previous.kata.id !== state.kata.id;
      const drift = anchor
        ? Math.abs(
            anchor.position + (ctx.currentTime - anchor.time) * anchor.speed - state.position,
          )
        : Infinity;
      if (changed || !active || drift > 0.2) schedule();
    },
    cancel() {
      if (state) state = { ...state, playing: false };
      stop();
    },
    interruptVoice() {
      if (!active) return;
      const current = position();
      const next = prepared.cues.find(
        (cue) => cue.channel === 'voice' && cue.time > current + 0.01,
      );
      gains.voice.gain.cancelScheduledValues(ctx.currentTime);
      gains.voice.gain.setValueAtTime(0, ctx.currentTime);
      if (next)
        gains.voice.gain.setValueAtTime(
          state.count ? state.voiceVolume : 0,
          ctx.currentTime + (next.time - current) / state.speed,
        );
    },
  };
}
