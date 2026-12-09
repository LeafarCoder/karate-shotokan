import { icon } from './icons.js';

// A downward-opening list in normal flow keeps it inside the scrolling panel.
export function referencePicker(id, onChange) {
  const trigger = document.getElementById(id);
  const root = trigger.parentElement;
  const label = document.createElement('span');
  const menu = document.createElement('div');
  menu.id = id + 'Options';
  menu.className = 'reference-options';
  menu.setAttribute('role', 'listbox');
  menu.setAttribute('aria-label', trigger.getAttribute('aria-label'));
  menu.hidden = true;
  trigger.className = 'reference-select';
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-controls', menu.id);
  trigger.setAttribute('aria-expanded', 'false');
  trigger.append(label);
  trigger.insertAdjacentHTML('beforeend', icon('chevron-right'));
  root.append(menu);
  let value,
    options = [];
  function close(focus = false) {
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (focus) trigger.focus();
  }
  function setValue(next) {
    value = next;
    const selected = options.find((option) => option.dataset.value === value);
    label.textContent = selected?.textContent || 'A carregar…';
    if (selected?.dataset.referenceTip)
      trigger.dataset.referenceTip = selected.dataset.referenceTip;
    else delete trigger.dataset.referenceTip;
    for (const option of options) option.setAttribute('aria-selected', String(option === selected));
  }
  function open(last = false) {
    if (trigger.disabled) return;
    menu.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    const selected = options.find((option) => option.dataset.value === value);
    (last ? options.at(-1) : selected || options[0])?.focus();
  }
  trigger.onclick = () => (menu.hidden ? open() : close());
  root.addEventListener('keydown', (event) => {
    const key = event.key;
    if (key === 'Tab') return close();
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End', 'Escape', ' ', 'Enter'].includes(key)) return;
    event.stopPropagation();
    if (key === 'Escape') {
      event.preventDefault();
      close(true);
      return;
    }
    if (event.target === trigger) {
      if (key === 'ArrowDown' || key === 'ArrowUp') {
        event.preventDefault();
        open(key === 'ArrowUp');
      }
      return;
    }
    if ([' ', 'Enter'].includes(key)) {
      event.preventDefault();
      event.target.click();
      return;
    }
    event.preventDefault();
    let index = options.indexOf(document.activeElement);
    index =
      key === 'Home'
        ? 0
        : key === 'End'
          ? options.length - 1
          : (index + (key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
    options[index]?.focus();
  });
  document.addEventListener('pointerdown', (event) => {
    if (!root.contains(event.target)) close();
  });
  root.addEventListener('focusout', (event) => {
    if (!root.contains(event.relatedTarget)) close();
  });
  return {
    set disabled(disabled) {
      trigger.disabled = disabled;
      if (disabled) close();
    },
    set value(next) {
      setValue(next);
    },
    populate(entries, selected) {
      close();
      options = entries.map(({ key, name, title }) => {
        const option = document.createElement('button');
        option.type = 'button';
        option.className = 'reference-option';
        option.setAttribute('role', 'option');
        option.tabIndex = -1;
        option.dataset.value = key;
        option.textContent = name;
        if (title) option.dataset.referenceTip = title;
        option.onclick = () => {
          setValue(key);
          close(true);
          onChange(key);
        };
        return option;
      });
      menu.replaceChildren(...options);
      setValue(selected);
    },
  };
}

export function referenceTooltips() {
  const tip = document.createElement('div');
  tip.id = 'referenceTooltip';
  tip.className = 'reference-tooltip';
  tip.setAttribute('role', 'tooltip');
  tip.hidden = true;
  document.body.append(tip);
  let anchor;
  function close() {
    anchor?.removeAttribute('aria-describedby');
    anchor = null;
    tip.hidden = true;
  }
  function show(event) {
    const target = event.target.closest('[data-reference-tip]');
    if (!target) return;
    close();
    anchor = target;
    tip.textContent = target.dataset.referenceTip;
    tip.hidden = false;
    target.setAttribute('aria-describedby', tip.id);
    const r = target.getBoundingClientRect();
    const bounds = tip.getBoundingClientRect();
    tip.style.left = Math.max(8, Math.min(innerWidth - bounds.width - 8, r.left)) + 'px';
    tip.style.top =
      Math.max(
        8,
        r.top > bounds.height + 12
          ? r.top - bounds.height - 8
          : Math.min(innerHeight - bounds.height - 8, r.bottom + 8),
      ) + 'px';
  }
  document.addEventListener('pointerover', (event) => {
    if (event.pointerType === 'mouse') show(event);
  });
  document.addEventListener('pointerout', (event) => {
    if (anchor && !anchor.contains(event.relatedTarget)) close();
  });
  document.addEventListener('focusin', show);
  document.addEventListener('focusout', close);
  document.addEventListener('click', close);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close();
  });
  document.addEventListener('scroll', close, true);
  window.addEventListener('resize', close);
}
