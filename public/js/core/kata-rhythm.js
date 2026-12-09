import { heianTempo } from '../data/heian-tempo.js';

// Contact-to-contact intervals include preparation/recovery and the preceding
// pause. A short delivery is authored separately from that whole interval.
export function applyKataRhythm(frames, steps, id) {
  const counts = heianTempo[id];
  if (!counts) return;
  for (let n = 1; n < steps.length - 1; n++) {
    const entry = counts[n - 1],
      step = steps[n];
    const first = steps[n - 1].last + 1,
      last = step.last;
    const moving = frames.slice(first, last + 1);
    const original = moving.map((f) => f.t),
      total = original.reduce((a, b) => a + b, 0);
    const duration = Math.max(0.12, entry.active);
    const delivery =
      entry.kind === 'slow'
        ? duration
        : Math.min(entry.delivery, duration * (moving.length > 1 ? 0.6 : 1));
    for (let i = 0; i < moving.length; i++) {
      const f = moving[i],
        finish = first + i === last;
      f.h = finish ? entry.hold : 0;
      f.t =
        entry.kind === 'slow'
          ? (duration * original[i]) / total
          : moving.length === 1
            ? duration
            : finish
              ? delivery
              : (duration - delivery) * (original[i] / Math.max(0.001, total - original.at(-1)));
      f.t = Math.max(0.08, f.t);
      f.dynamics = {
        kind: finish ? entry.kind : entry.slowPreparation ? 'slow' : 'flow',
        armStart:
          finish && moving.length === 1 && entry.kind === 'punch'
            ? Math.min(0.2, Math.max(0, 1 - delivery / f.t))
            : 0,
      };
    }
  }
}
