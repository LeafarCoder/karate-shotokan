export function handleKataMenuKey(event, { trigger, tray, buttons, active, enabled, blocked }) {
  const target = event.target;
  if (
    !enabled ||
    blocked ||
    event.defaultPrevented ||
    event.isComposing ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.shiftKey ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName) ||
    target?.isContentEditable ||
    target?.closest?.('[data-walkthrough], [role="textbox"]')
  )
    return;
  if (event.key.toLowerCase() === 'k') {
    event.preventDefault();
    if (event.repeat) return;
    trigger.click();
    if (!tray.hidden)
      (
        buttons.find((button) => button.getAttribute('aria-pressed') === 'true') || buttons[0]
      )?.focus();
    else trigger.focus();
    return;
  }
  if (tray.hidden || !buttons.length) return;
  const index = buttons.indexOf(active);
  let next;
  if (event.key === 'ArrowDown') next = index < 0 ? 0 : (index + 1) % buttons.length;
  else if (event.key === 'ArrowUp')
    next = index < 0 ? buttons.length - 1 : (index - 1 + buttons.length) % buttons.length;
  else if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = buttons.length - 1;
  else return; // Enter keeps the focused button's native activation.
  event.preventDefault();
  buttons[next].focus();
}

export function initKataMenuKeyboard() {
  const trigger = document.querySelector('[data-tray="kataTray"]');
  const tray = document.getElementById('kataTray');
  document.addEventListener('keydown', (event) => {
    handleKataMenuKey(event, {
      trigger,
      tray,
      buttons: [...tray.querySelectorAll('[data-kata]')].filter((button) => !button.disabled),
      active: document.activeElement,
      enabled: document.getElementById('keyboardShortcuts')?.checked !== false,
      blocked: document.body.classList.contains('tour-active'),
    });
  });
}
