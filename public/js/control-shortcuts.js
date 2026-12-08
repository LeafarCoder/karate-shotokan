export const CONTROL_SHORTCUTS = [
  { key: '1', selector: '.vbtn[data-az="0"]', label: 'Vista de frente' },
  { key: '2', selector: '.vbtn[data-az="90"]', label: 'Vista da esquerda' },
  { key: '3', selector: '.vbtn[data-az="180"]', label: 'Vista de costas' },
  { key: '4', selector: '.vbtn[data-az="270"]', label: 'Vista da direita' },
  { key: '5', selector: '.vbtn[data-az="20"]', label: 'Vista de cima' },
  { key: 'o', selector: '#autoRot', label: 'Orbitar' },
  { key: 't', selector: '[data-tray="techniqueTray"]', label: 'Técnicas', tooltip: false },
  {
    key: 'p',
    selector: '#tabs [data-category="dachi"]',
    label: 'Posições (Dachi)',
    menu: 'techniqueTray',
  },
  { key: 'k', selector: '[data-tray="kataTray"]', label: 'Kata', tooltip: false },
  { key: 'c', selector: '[data-tray="cameraTray"]', label: 'Câmara' },
  { key: 'd', selector: '[data-tray="settingsTray"]', label: 'Definições' },
  { key: 'b', selector: '[data-tray="speedTray"]', label: 'Velocidade' },
  { key: 'h', selector: '[data-tray="shortcutsTray"]', label: 'Lista de atalhos' },
  { key: 's', selector: '[data-tray="soundTray"]', label: 'Som' },
  { key: 'e', selector: '[data-tray="environmentTray"]', label: 'Cenário' },
  {
    key: 'a',
    selector: '#soundTray label:has(#ambienceSound)',
    label: 'Som ambiente',
    sound: true,
  },
  {
    key: 'v',
    selector: '#soundTray label:has(#techniqueVoice)',
    label: 'Pronúncia das técnicas',
    sound: true,
  },
  {
    key: 'n',
    selector: '#soundTray label:has(#kataCount)',
    label: 'Contagem do kata',
    sound: true,
  },
  { key: 'i', selector: '#soundTray label:has(#kiaiSound)', label: 'Kiai', sound: true },
  { key: 'r', selector: '#rndBtn', label: 'Técnica ao acaso', menu: 'techniqueTray' },
  { key: 'g', selector: '#tourHelp', label: 'Visita guiada' },
  { key: 'x', selector: '#panelToggle', label: 'Explicação' },
  {
    key: ' ',
    selector: '#playBtn',
    display: 'Espaço',
    badge: '␣',
    label: 'Reproduzir / pausar',
    native: true,
  },
  { key: 'ArrowLeft', selector: '#kPrev', display: '←', label: 'Movimento anterior', native: true },
  {
    key: 'ArrowRight',
    selector: '#kNext',
    display: '→',
    label: 'Movimento seguinte',
    native: true,
  },
];

export function handleControlShortcut(event, { blocked, activate }) {
  const target = event.target;
  if (
    blocked ||
    event.defaultPrevented ||
    event.isComposing ||
    event.repeat ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.shiftKey ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName) ||
    target?.isContentEditable ||
    target?.closest?.('[data-walkthrough], [role="textbox"]')
  )
    return;
  const binding = CONTROL_SHORTCUTS.find(
    (item) => !item.native && item.key === event.key.toLowerCase(),
  );
  if (!binding) return;
  event.preventDefault();
  activate(binding);
}

export function initControlShortcuts() {
  const toggle = document.getElementById('keyboardShortcuts');
  toggle.checked = !window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  try {
    const saved = localStorage.getItem('kihon3d.shortcuts');
    if (saved !== null) toggle.checked = saved === 'true';
  } catch {}
  toggle.addEventListener('change', () => {
    try {
      localStorage.setItem('kihon3d.shortcuts', toggle.checked);
    } catch {}
    hide();
    syncKeyLabels();
  });
  const tip = document.createElement('div');
  tip.id = 'controlTooltip';
  tip.className = 'control-tooltip';
  tip.setAttribute('role', 'tooltip');
  tip.hidden = true;
  document.body.append(tip);
  let anchor, timer, feedbackTimer;
  function hide() {
    clearTimeout(timer);
    clearTimeout(feedbackTimer);
    anchor?.removeAttribute('aria-describedby');
    anchor = null;
    tip.hidden = true;
  }
  function show(element, binding, text) {
    hide();
    if (binding.tooltip === false) return;
    if (!element || !element.getClientRects().length || element.closest('[inert]')) return;
    if (element.matches('[data-tray][aria-expanded="true"]')) return;
    anchor = element;
    const title = document.createElement('span');
    title.textContent = text || binding.label || element.getAttribute('aria-label');
    tip.replaceChildren(title);
    if (toggle.checked) {
      const key = document.createElement('kbd');
      key.textContent = binding.display || binding.key.toUpperCase();
      tip.append(key);
    }
    element.removeAttribute('title');
    element.setAttribute('aria-describedby', tip.id);
    tip.hidden = false;
    const rect = element.getBoundingClientRect();
    const { width, height } = tip.getBoundingClientRect();
    tip.style.left =
      Math.max(8, Math.min(innerWidth - width - 8, rect.left + (rect.width - width) / 2)) + 'px';
    tip.style.top =
      Math.max(8, rect.top > height + 12 ? rect.top - height - 8 : rect.bottom + 8) + 'px';
  }
  function find(target) {
    for (const binding of CONTROL_SHORTCUTS) {
      const element = target.closest?.(binding.selector);
      if (element) return { binding, element };
    }
  }
  function preview(event) {
    const match = find(event.target);
    if (!match || match.element === anchor) return;
    hide();
    match.element.removeAttribute('title');
    timer = setTimeout(
      () => show(match.element, match.binding),
      event.type === 'focusin' ? 0 : 300,
    );
  }
  document.addEventListener('pointerover', (event) => {
    if (event.pointerType === 'mouse') preview(event);
  });
  document.addEventListener('pointerout', (event) => {
    const match = find(event.target);
    if (match && !match.element.contains(event.relatedTarget) && !tip.contains(event.relatedTarget))
      hide();
  });
  tip.addEventListener('pointerleave', hide);
  document.addEventListener('focusin', preview);
  document.addEventListener('focusout', hide);
  document.addEventListener('pointerdown', hide);
  document.addEventListener('scroll', hide, true);
  window.addEventListener('resize', hide);
  function syncKeyLabels() {
    for (const binding of CONTROL_SHORTCUTS) {
      const element = document.querySelector(binding.selector);
      const control = binding.sound ? element?.querySelector('input') : element;
      control?.setAttribute('aria-keyshortcuts', binding.key === ' ' ? 'Space' : binding.key);
      if (toggle.checked) {
        if (element)
          element.dataset.shortcut = binding.badge || binding.display || binding.key.toUpperCase();
      } else {
        if (element) delete element.dataset.shortcut;
      }
    }
    document.getElementById('shortcutsStatus').textContent = toggle.checked
      ? 'As teclas também aparecem no canto de cada controlo.'
      : 'Etiquetas ocultas. Os atalhos continuam disponíveis.';
  }
  const groups = new Map();
  for (const binding of CONTROL_SHORTCUTS) {
    const group = binding.native
      ? 'Reprodução'
      : binding.sound
        ? 'Som'
        : binding.selector.includes('.vbtn') || binding.selector === '#autoRot'
          ? 'Câmara'
          : 'Menus e ações';
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(binding);
  }
  const list = document.getElementById('shortcutsList');
  for (const [name, bindings] of groups) {
    const heading = document.createElement('h3');
    heading.textContent = name;
    const rows = document.createElement('ul');
    rows.className = 'shortcut-list';
    for (const binding of bindings) {
      const row = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = binding.label;
      const key = document.createElement('kbd');
      key.textContent = binding.display || binding.key.toUpperCase();
      row.append(label, key);
      rows.append(row);
    }
    list.append(heading, rows);
  }
  syncKeyLabels();
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') hide();
    handleControlShortcut(event, {
      blocked: document.body.classList.contains('tour-active'),
      activate: (binding) => {
        hide();
        if (binding.menu) {
          const trigger = document.querySelector(`[data-tray="${binding.menu}"]`);
          if (trigger.getAttribute('aria-expanded') !== 'true') trigger.click();
        }
        const element = document.querySelector(binding.selector);
        if (!element || element.disabled || element.closest('[inert]')) return;
        const control = binding.sound ? element.querySelector('input') : element;
        control.click();
        if (binding.sound) {
          show(
            document.querySelector('[data-tray="soundTray"]'),
            binding,
            `${binding.label}: ${control.checked ? 'ligado' : 'desligado'}`,
          );
          feedbackTimer = setTimeout(hide, 1800);
        }
      },
    });
  });
}
