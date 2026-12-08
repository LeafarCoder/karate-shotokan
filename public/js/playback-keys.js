export function handlePlaybackKey(event, { mode, toggle, previous, next }) {
  const target = event.target;
  if (
    /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName) ||
    target?.isContentEditable ||
    target?.closest?.('[data-walkthrough]') ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.shiftKey
  )
    return;
  if (event.code === 'Space' || event.key === ' ') {
    // Prevent scrolling and the focused button's native Space activation.
    event.preventDefault();
    if (!event.repeat) toggle();
  } else if (mode === 'kata' && event.key === 'ArrowRight') {
    event.preventDefault();
    next();
  } else if (mode === 'kata' && event.key === 'ArrowLeft') {
    event.preventDefault();
    previous();
  }
}
