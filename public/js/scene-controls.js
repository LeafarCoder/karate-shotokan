import { icon } from './icons.js';

export function paintPlayButton(playing) {
  const button = document.getElementById('playBtn');
  const label = playing ? 'Pausar' : 'Reproduzir';
  button.innerHTML = icon(playing ? 'pause' : 'play');
  button.setAttribute('aria-label', label);
  button.title = label;
}

export function initSceneControls() {
  document.querySelectorAll('[data-lucide]').forEach((element) => {
    element.outerHTML = icon(element.dataset.lucide);
  });
  document.querySelectorAll('[data-icon]').forEach((b) => {
    b.innerHTML = icon(b.dataset.icon);
  });
  const environmentIcons = { vazio: 'square', dojo: 'house', natureza: 'trees', praia: 'umbrella' };
  document.querySelectorAll('#envSeg button').forEach((b) => {
    b.innerHTML = `${icon(environmentIcons[b.dataset.env])}<span>${b.textContent}</span>`;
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
  const toolbar = document.querySelector('.scene-tools');
  const triggers = [...toolbar.querySelectorAll('[data-tray]')];
  function closeTrays() {
    triggers.forEach((b) => {
      b.setAttribute('aria-expanded', 'false');
      document.getElementById(b.dataset.tray).hidden = true;
    });
  }
  triggers.forEach((b) =>
    b.addEventListener('click', () => {
      const open = b.getAttribute('aria-expanded') === 'true';
      closeTrays();
      if (!open) {
        b.setAttribute('aria-expanded', 'true');
        document.getElementById(b.dataset.tray).hidden = false;
      }
    }),
  );
  document.addEventListener('pointerdown', (event) => {
    if (!toolbar.contains(event.target)) closeTrays();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const active = triggers.find((b) => b.getAttribute('aria-expanded') === 'true');
    closeTrays();
    active?.focus();
  });
}
