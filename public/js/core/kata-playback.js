// Playback time runs forwards continuously, or towards a paused navigation target.
export const crossedKiai = (frames, from, to) =>
  frames.some((frame) => frame.kiai && from < frame.ta && to >= frame.ta);

export function createKataPlayback(steps) {
  const end = steps.at(-1).tA;
  const playback = { time: 0, playing: false, target: null };
  const epsilon = 1e-5;
  function pause() {
    playback.playing = false;
    playback.target = null;
  }
  function play() {
    if (playback.time >= end - epsilon) playback.time = 0;
    playback.target = null;
    playback.playing = true;
  }
  function go(index) {
    pause();
    const step = Math.max(0, Math.min(steps.length - 1, index));
    playback.target = steps[step].tA;
    return step;
  }
  function seek(index) {
    pause();
    const step = Math.max(0, Math.min(steps.length - 1, index));
    playback.time = step === 0 ? 0 : steps[step].tA;
    return step;
  }
  function step(direction) {
    const from = playback.target ?? playback.time;
    let index;
    if (direction > 0) {
      index = steps.findIndex((step) => step.tA > from + epsilon);
      if (index < 0) index = steps.length - 1;
    } else {
      index = steps.findLastIndex((step) => step.tA < from - epsilon);
      if (index < 0) {
        pause();
        playback.target = 0;
        return 0;
      }
    }
    return go(index);
  }
  function update(dt, speed) {
    const distance = Math.max(0, dt * speed);
    if (playback.playing) {
      playback.time = Math.min(end, playback.time + distance);
      if (playback.time >= end) pause();
    } else if (playback.target !== null) {
      const remaining = playback.target - playback.time;
      playback.time += Math.sign(remaining) * Math.min(Math.abs(remaining), distance);
      if (Math.abs(playback.target - playback.time) < epsilon) {
        playback.time = playback.target;
        playback.target = null;
      }
    }
    return playback.time;
  }
  function restart() {
    pause();
    playback.time = 0;
  }
  return { playback, play, pause, go, seek, step, update, restart };
}
