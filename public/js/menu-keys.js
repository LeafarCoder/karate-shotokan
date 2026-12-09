const MENU_KEYS = {
  k: 'kataTray',
  t: 'techniqueTray',
  c: 'cameraTray',
  d: 'settingsTray',
  s: 'soundTray',
  e: 'environmentTray',
  b: 'speedTray',
  h: 'shortcutsTray',
};
function isEditing(target) {
  return (
    target?.isContentEditable ||
    target?.closest?.('[role="textbox"]') ||
    /^(TEXTAREA|SELECT)$/.test(target?.tagName) ||
    (target?.tagName === 'INPUT' && !['checkbox', 'radio', 'range', 'button'].includes(target.type))
  );
}
function guarded(event, blocked) {
  return (
    blocked ||
    event.defaultPrevented ||
    event.isComposing ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.shiftKey ||
    isEditing(event.target)
  );
}
export function handleMenuKey(event, { items, active, blocked = false }) {
  if (guarded(event, blocked) || !items.length) return;
  const index = items.indexOf(active);
  let next;
  if (event.key === 'ArrowDown') next = index < 0 ? 0 : (index + 1) % items.length;
  else if (event.key === 'ArrowUp')
    next = index < 0 ? items.length - 1 : (index - 1 + items.length) % items.length;
  else if (event.key === 'Home' && active?.type !== 'range') next = 0;
  else if (event.key === 'End' && active?.type !== 'range') next = items.length - 1;
  else if (event.key === 'Enter' && index >= 0 && active.type !== 'range') {
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) active.click();
    return;
  } else {
    // Keep native Space activation and range adjustment inside the menu,
    // rather than also dispatching global playback/step shortcuts.
    if (index >= 0 && [' ', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key))
      event.stopPropagation();
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  items[next].focus();
}
export function initMenuKeyboard() {
  const triggers = [...document.querySelectorAll('[data-tray]')];
  const visible = (element) =>
    !element.disabled && !element.closest('[inert]') && element.getClientRects().length > 0;
  const itemsIn = (scope) =>
    [
      ...scope.querySelectorAll('button, input:not([type="hidden"]), select, a[href], summary'),
    ].filter(visible);
  function focusMenu(tray) {
    const items = itemsIn(tray);
    const selected =
      items.find((item) => item.matches('.tech[aria-pressed="true"]')) ||
      items.find((item) => item.matches('[aria-pressed="true"], [aria-selected="true"], :checked'));
    if (!items.length) tray.tabIndex = -1;
    (selected || items[0] || tray).focus();
  }
  for (const trigger of triggers) {
    trigger.addEventListener('click', () => {
      // Run after all existing menu toggle and category handlers.
      queueMicrotask(() => {
        const tray = document.getElementById(trigger.dataset.tray);
        if (tray && !tray.hidden && !document.body.classList.contains('tour-active'))
          focusMenu(tray);
      });
    });
  }
  document.addEventListener(
    'keydown',
    (event) => {
      const blocked = document.body.classList.contains('tour-active');
      if (guarded(event, blocked)) return;
      const id = MENU_KEYS[event.key.toLowerCase()];
      const trigger = id && triggers.find((button) => button.dataset.tray === id);
      if (trigger) {
        event.preventDefault();
        event.stopPropagation();
        if (event.repeat) return;
        trigger.click();
        const tray = document.getElementById(id);
        if (!tray.hidden) focusMenu(tray);
        else trigger.focus();
        return;
      }
      const tray = [...document.querySelectorAll('.tool-tray')].find(
        (element) => !element.hidden && visible(element),
      );
      const movements = document.getElementById('kataMovements');
      const scope =
        tray ||
        (!movements?.hidden && movements?.contains(document.activeElement) ? movements : null);
      if (!scope) return;
      if (event.key === 'Escape') {
        if (event.target.closest?.('[data-hint][aria-expanded="true"]')) return;
        event.preventDefault();
        event.stopPropagation();
        if (tray) {
          const opener = triggers.find((button) => button.dataset.tray === tray.id);
          opener?.click();
          opener?.focus();
        } else triggers.find((button) => button.dataset.tray === 'kataTray')?.focus();
        return;
      }
      const active = document.activeElement;
      const items = itemsIn(scope);
      const index = items.indexOf(active);
      handleMenuKey(event, { items, active });
      // Technique/category selection rebuilds its buttons. Keep keyboard focus
      // in the menu so the next arrow continues from the chosen option.
      if (event.key === 'Enter' && index >= 0 && !active.isConnected && !scope.hidden) {
        const replacement = itemsIn(scope)[index];
        replacement?.focus();
      }
    },
    true,
  );
}
