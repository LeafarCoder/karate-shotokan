// Playback has a wall clock; rendering may stop while the tab is hidden.
export function createPlaybackDriver({ tick, render, host = window, page = document }) {
  let last = 0,
    frame = null,
    timer = null,
    running = false;
  function advance(now) {
    const current = Math.max(last, now);
    const dt = (current - last) / 1000;
    last = current;
    tick(dt);
    return Math.min(0.05, dt);
  }
  function draw(now) {
    if (!running) return;
    const dt = advance(now);
    if (!page.hidden) render(dt);
    frame = host.requestAnimationFrame(draw);
  }
  function visibility() {
    if (!running) return;
    advance(host.performance.now());
    if (timer !== null) host.clearInterval(timer);
    timer = page.hidden ? host.setInterval(() => advance(host.performance.now()), 100) : null;
  }
  return {
    start() {
      if (running) return;
      running = true;
      last = host.performance.now();
      page.addEventListener('visibilitychange', visibility);
      visibility();
      frame = host.requestAnimationFrame(draw);
    },
    stop() {
      running = false;
      host.cancelAnimationFrame(frame);
      if (timer !== null) host.clearInterval(timer);
      page.removeEventListener('visibilitychange', visibility);
    },
  };
}
