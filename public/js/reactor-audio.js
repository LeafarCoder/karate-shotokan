import { beamDuration, gateCharge, gateCount } from './scene/reactor-fields.js';

// A slow beating turbine chord beneath a brighter electrical hum. Only the
// moving fields excite the resonant sweeps. No independent timer to drift
// when scenery is frozen, the tab sleeps or the lesson is paused.
export function reactorAudio(ctx, output, sources) {
  const field = ctx.createGain(),
    pan = ctx.createStereoPanner();
  field.gain.value = 0;
  field.connect(pan).connect(output);
  for (const [hz, level, gate] of [
    [54.8, 0.097, false],
    [55.15, 0.048, false],
    [82.4, 0.046, false],
    [109.73, 0.039, false],
    [164.6, 0.017, false],
    [110.2, 0.044, true],
    [219.7, 0.025, true],
    [221.1, 0.018, true],
    [330.3, 0.014, true],
  ]) {
    const voice = ctx.createOscillator(),
      gain = ctx.createGain();
    voice.frequency.value = hz;
    gain.gain.value = level;
    voice.connect(gain).connect(gate ? field : output);
    voice.start();
    sources.push(voice);
  }
  // Two quiet, unequal returns from opposite sides of the chamber.
  const strike = ctx.createGain();
  strike.connect(pan);
  for (const [delay, side] of [
    [0.135, -0.64],
    [0.233, 0.56],
  ]) {
    const echo = ctx.createDelay(),
      gain = ctx.createGain(),
      position = ctx.createStereoPanner();
    echo.delayTime.value = delay;
    gain.gain.value = 0.24;
    position.pan.value = side;
    strike.connect(echo).connect(gain).connect(position).connect(output);
  }
  function sweep(closing, index) {
    const now = ctx.currentTime;
    const end = now + beamDuration;
    for (const [harmonic, level] of [
      [1, 0.132],
      [2.015, 0.057],
      [3.02, 0.022],
    ]) {
      const voice = ctx.createOscillator(),
        gain = ctx.createGain();
      const f = harmonic * (1 - 0.017 * index);
      voice.frequency.setValueAtTime((closing ? 84 : 360) * f, now);
      voice.frequency.exponentialRampToValueAtTime((closing ? 315 : 74) * f, end);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(level, now + 0.052);
      gain.gain.exponentialRampToValueAtTime(level * 0.28, end);
      gain.gain.exponentialRampToValueAtTime(0.0001, end + 0.16);
      voice.connect(gain).connect(strike);
      voice.start(now);
      voice.stop(end + 0.17);
    }
  }
  let previous, lastBearing, lastPower;
  return ({ time, power, bearing = 0 }) => {
    if (lastBearing !== bearing) {
      pan.pan.setTargetAtTime(bearing, ctx.currentTime, 0.065);
      lastBearing = bearing;
    }
    if (lastPower !== power) {
      field.gain.setTargetAtTime(power, ctx.currentTime, 0.05);
      lastPower = power;
    }
    if (previous === time) return;
    if (previous !== undefined && time >= previous && time - previous < 0.3) {
      for (let i = 0; i < gateCount; i++) {
        const was = gateCharge(previous, i),
          now = gateCharge(time, i);
        if (was === 1 && now < 1) sweep(false, i);
        if (was === 0 && now > 0) sweep(true, i);
      }
    }
    previous = time;
  };
}
