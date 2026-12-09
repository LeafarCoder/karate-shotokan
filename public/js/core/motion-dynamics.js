// A brief acceleration/settling profile, not a force or energy simulation.
const clamp = (t) => Math.max(0, Math.min(1, t));
export const smoothProgress = (t) => {
  t = clamp(t);
  return t * t * t * (10 + t * (-15 + 6 * t));
};
// Integrate a smooth velocity pulse: build speed over most of the action,
// then brake over the final portion. Velocity is zero at both endpoints.
export function impactProgress(t, peak = 0.84) {
  t = clamp(t);
  if (t <= peak) {
    const u = t / peak;
    return 2 * peak * (u * u * u - 0.5 * u * u * u * u);
  }
  const u = (t - peak) / (1 - peak);
  return peak + (1 - peak) * (u + Math.sin(Math.PI * u) / Math.PI);
}
export function armProgress(raw, dynamics) {
  const start = dynamics?.armStart || 0;
  const t = clamp((raw - start) / (1 - start));
  return ['slow', 'flow'].includes(dynamics?.kind) ? smoothProgress(t) : impactProgress(t);
}
export function forearmProgress(raw, start, end, dynamics) {
  if (!dynamics || dynamics.kind === 'slow') return smoothProgress(raw);
  const local = clamp((raw - (dynamics.armStart || 0)) / (1 - (dynamics.armStart || 0)));
  if (dynamics.kind === 'punch') {
    // The pulling fist turns palm-up earlier; the extending fist completes
    // pronation later. Both positions still arrive together at the finish.
    return end.hikite && !start.hikite
      ? smoothProgress(clamp((raw - 0.04) / 0.66))
      : smoothProgress(clamp((local - 0.2) / 0.8));
  }
  return armProgress(raw, dynamics);
}
