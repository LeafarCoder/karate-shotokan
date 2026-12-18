// Playback has a wall clock; rendering may stop while the tab is hidden.
export function createPlaybackDriver({
  tick,
  render,
  idle = () => false,
  host = window,
  page = document,
}) {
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
  // Ambient animation can run at 30 Hz when the lesson and camera are still.
  // Keep the audio and lesson clock independent of the drawing cadence.
  let pending = 0,
    nextDraw = 0;
  function draw(now) {
    if (!running) return;
    pending += advance(now);
    const resting = idle();
    if (!page.hidden && (!resting || now >= nextDraw - 0.5)) {
      render(Math.min(0.05, pending));
      pending = 0;
      const interval = 1000 / 30;
      nextDraw = resting ? (now - nextDraw < interval ? nextDraw : now) + interval : 0;
    }
    frame = host.requestAnimationFrame(draw);
  }
  function visibility() {
    if (!running) return;
    advance(host.performance.now());
    nextDraw = pending = 0;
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
