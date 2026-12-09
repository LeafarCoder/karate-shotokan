// A warm, irregular lava bed: slow gas bubbles, short crust fractures, and rumble.
// Generated locally so the volcano works without downloading a long recording.
export function volcanicBuffer(ctx, random = Math.random) {
  const buffer = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 12), ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let brown = 0,
      low = 0;
    for (let i = 0; i < data.length; i++) {
      brown = (brown + (random() * 2 - 1) * 0.025) / 1.025;
      low += 0.012 * (brown - low);
      data[i] = low * 0.55 * (0.8 + 0.2 * Math.sin((i / ctx.sampleRate) * 1.3));
    }
    function burst(start, duration, render) {
      const count = Math.floor(duration * ctx.sampleRate);
      for (let i = 0; i < count; i++) {
        const index = (Math.floor(start * ctx.sampleRate) + i) % data.length;
        data[index] += render(i / ctx.sampleRate, i / count);
      }
    }
    for (let t = 0; t < 12; t += 0.13 + random() * 0.54) {
      const frequency = 45 + random() * 95,
        duration = 0.16 + random() * 0.4;
      const amplitude = 0.055 + random() * 0.09;
      burst(t, duration, (seconds, u) => {
        const phase = 2 * Math.PI * frequency * duration * (u - 0.34 * u * u);
        return amplitude * Math.sin(phase) * Math.sin(Math.PI * u) ** 2 * Math.exp(-3 * u);
      });
    }
    for (let t = 0; t < 12; t += 0.025 + random() * 0.25) {
      const duration = 0.009 + random() * 0.055,
        amplitude = 0.018 + random() * 0.055;
      burst(
        t,
        duration,
        (_, u) => (random() * 2 - 1) * amplitude * Math.sin(Math.PI * u) * Math.exp(-5 * u),
      );
    }
    // Match the endpoints, avoiding an audible seam on repeat.
    const fade = Math.floor(ctx.sampleRate * 0.025);
    for (let i = 0; i < fade; i++) {
      data[i] *= i / fade;
      data[data.length - 1 - i] *= i / fade;
    }
  }
  return buffer;
}

export function startVolcanicTexture(ctx, output) {
  const source = ctx.createBufferSource();
  source.buffer = volcanicBuffer(ctx);
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 2100;
  const gain = ctx.createGain();
  gain.gain.value = 1.6;
  source.connect(filter).connect(gain).connect(output);
  source.onended = () => {
    source.disconnect();
    filter.disconnect();
    gain.disconnect();
  };
  source.start();
  return [source];
}
