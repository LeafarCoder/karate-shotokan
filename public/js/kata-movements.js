export function displayedKataStep(steps, t, playing) {
  t = Math.max(0, Math.min(steps.at(-1).tA, t));
  // Two consecutive movements can share a boundary. A paused selection
  // describes the completed pose, even when the next movement starts here.
  if (!playing) {
    const held = steps.findIndex((step) => step.tA === t);
    if (held !== -1) return held;
  }
  return Math.max(
    0,
    steps.findLastIndex((step) => step.tB <= t + 1e-6),
  );
}

// Share the desktop list and its seek handlers with the phone's movement picker.
export function initMovementPicker(media, onOpen) {
  const button = document.getElementById('movementPicker');
  const panel = document.getElementById('kataMovements');
  const list = document.getElementById('stepList');
  function close() {
    panel.classList.remove('picker-open');
    if (media.matches) button.setAttribute('aria-expanded', 'false');
    else button.removeAttribute('aria-expanded');
  }
  close();
  media.addEventListener('change', close);
  button.onclick = () => {
    onOpen();
    if (panel.classList.contains('picker-open')) return close();
    if (media.matches) {
      panel.classList.add('picker-open');
      button.setAttribute('aria-expanded', 'true');
    }
    const selected = list.querySelector('[aria-current="step"]') || list.querySelector('button');
    selected.focus({ preventScroll: true });
    list.scrollTop = selected.offsetTop - (list.clientHeight - selected.offsetHeight) / 2;
  };
  document.addEventListener(
    'click',
    (event) => {
      if (!panel.classList.contains('picker-open') || button.contains(event.target)) return;
      close();
      if (list.contains(event.target)) button.focus({ preventScroll: true });
    },
    true,
  );
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape' && panel.classList.contains('picker-open')) {
        close();
        button.focus({ preventScroll: true });
      }
    },
    true,
  );
}
