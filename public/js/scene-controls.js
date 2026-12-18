import { icon } from './icons.js';
import { initControlShortcuts } from './control-shortcuts.js';
import { initMobileView } from './mobile-view.js';

export function paintPlayButton(playing) {
  const button = document.getElementById('playBtn');
  const label = playing ? 'Pausar' : 'Reproduzir';
  button.innerHTML = icon(playing ? 'pause' : 'play');
  button.setAttribute('aria-label', label);
  button.removeAttribute('title');
}

export function initSceneControls() {
  initMobileView();
  initPlaybackHint();
  initControlShortcuts();
  document.querySelectorAll('[data-lucide]').forEach((element) => {
    element.outerHTML = icon(element.dataset.lucide);
  });
  document.querySelectorAll('[data-icon]').forEach((b) => {
    b.innerHTML = icon(b.dataset.icon);
    if (b.dataset.commandLabel) {
      const label = document.createElement('span');
      label.textContent = b.dataset.commandLabel;
      b.append(label);
    }
  });
  document.querySelectorAll('#envSeg button').forEach((button) => {
    const preview = document.createElement('img');
    preview.alt = '';
    preview.src = './images/scenes/' + button.dataset.env + '.webp';
    const name = document.createElement('span');
    name.textContent = button.textContent;
    button.replaceChildren(preview, name);
  });
  const cameraIcons = [
    'panel-top',
    'panel-left',
    'panel-bottom',
    'panel-right',
    'scan-eye',
    'orbit',
  ];
  document.querySelectorAll('.vbtn').forEach((b, i) => {
    b.innerHTML = `${icon(cameraIcons[i])}<span>${b.id === 'autoRot' ? 'Orbitar' : b.textContent}</span>`;
  });
  const panel = document.getElementById('detailPanel');
  const panelToggle = document.getElementById('panelToggle');
  panelToggle.addEventListener('click', () => {
    const closing = panelToggle.getAttribute('aria-expanded') === 'true';
    panel.inert = closing;
    panelToggle.setAttribute('aria-expanded', String(!closing));
    panelToggle.title = closing ? 'Mostrar explicação' : 'Recolher explicação';
    panelToggle.setAttribute('aria-label', panelToggle.title);
    if (closing) closeTrays();
  });
  panelToggle.addEventListener('keydown', (event) => {
    if (event.key === ' ') event.stopPropagation();
  });
  const triggers = [...document.querySelectorAll('[data-tray]')];
  function closeTrays() {
    document.getElementById('kataSubmenu')?.dispatchEvent(new Event('close'));
    triggers.forEach((b) => {
      b.setAttribute('aria-expanded', 'false');
      document.getElementById(b.dataset.tray).hidden = true;
    });
  }
  triggers.forEach((b) =>
    b.addEventListener('click', () => {
      const panelSettings = b.closest('.panel-settings');
      const open = b.getAttribute('aria-expanded') === 'true' && (!panelSettings || !panel.inert);
      if (panelSettings) {
        if (panel.matches('.show-dojo-detail, .show-kata-detail')) return;
        if (panel.inert) panelToggle.click();
      }
      closeTrays();
      if (!open) {
        b.setAttribute('aria-expanded', 'true');
        const tray = document.getElementById(b.dataset.tray);
        tray.hidden = false;
        if (b.closest('.panel-settings')) {
          requestAnimationFrame(() =>
            tray.scrollIntoView({ block: 'nearest', behavior: 'instant' }),
          );
        }
      }
    }),
  );
  document.addEventListener('pointerdown', (event) => {
    if (event.target.closest('[data-walkthrough]')) return;
    if (event.target.closest('.tool-tray')) return;
    if (!event.target.closest('.tool-group')) closeTrays();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const active = triggers.find((b) => b.getAttribute('aria-expanded') === 'true');
    closeTrays();
    active?.focus();
  });
}

function initPlaybackHint() {
  const key = 'kihon3d.spaceHint.seen';
  let seen = false;
  try {
    seen = localStorage.getItem(key) === 'true';
  } catch {}
  const button = document.getElementById('playBtn');
  const hint = document.createElement('div');
  hint.className = 'playback-hint';
  hint.hidden = true;
  hint.setAttribute('role', 'status');
  document.body.append(hint);
  let dismissTimer;
  function dismiss() {
    if (hint.contains(document.activeElement)) button.focus();
    hint.hidden = true;
    clearTimeout(dismissTimer);
    window.removeEventListener('resize', position);
    window.removeEventListener('scroll', position, true);
  }
  function position() {
    const bounds = button.getBoundingClientRect();
    const width = hint.getBoundingClientRect().width;
    hint.style.left =
      Math.max(
        12,
        Math.min(window.innerWidth - width - 12, bounds.left + bounds.width / 2 - width / 2),
      ) + 'px';
    hint.style.bottom = Math.max(12, window.innerHeight - bounds.top + 12) + 'px';
  }
  button.addEventListener('click', (event) => {
    // A Space shortcut calls click() itself; people who use it already know it.
    if (
      seen ||
      !event.isTrusted ||
      !event.detail ||
      document.body.classList.contains('tour-active') ||
      !window.matchMedia('(hover: hover) and (pointer: fine)').matches
    )
      return;
    seen = true;
    try {
      localStorage.setItem(key, 'true');
    } catch {}
    hint.hidden = false;
    hint.innerHTML = `<strong>Sabias que...</strong><button type="button" class="playback-hint-close" aria-label="Fechar dica" title="Fechar dica">${icon('x')}</button><p>Podes premir a tecla Espaço para reproduzir ou pausar os movimentos e os kata.</p>`;
    const close = hint.querySelector('button');
    close.addEventListener('click', dismiss);
    close.addEventListener('keydown', (event) => {
      if (event.key === ' ') event.stopPropagation();
    });
    position();
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    dismissTimer = setTimeout(dismiss, 100);
  });
}
