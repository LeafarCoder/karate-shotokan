import { renderVideos } from './data/videos.js';
import { phon } from './pronunciation.js';

export function initKataDetail({ closeTooltip, onClose }) {
  const panel = document.getElementById('detailPanel');
  const content = document.getElementById('kataDetail');
  const title = document.getElementById('kataDetailTitle');
  const toggle = document.getElementById('panelToggle');
  let selectedId = null;

  function close(restoreFocus = false) {
    if (content.hidden) return;
    const focusedInside = content.contains(document.activeElement);
    content.hidden = true;
    selectedId = null;
    panel.classList.remove('show-kata-detail');
    panel.setAttribute('aria-label', 'Explicação da técnica');
    onClose();
    if (restoreFocus || focusedInside)
      document.querySelector('[data-tray="kataTray"]').focus({ preventScroll: true });
  }

  function show(kata) {
    closeTooltip();
    selectedId = kata.id;
    title.textContent = kata.name;
    document.getElementById('kataDetailJapanese').textContent = kata.kanji;
    document.getElementById('kataDetailReading').textContent = 'Lê-se: ' + phon(kata.kana);
    renderVideos(document.getElementById('kataDetailVideos'), kata.videos);
    content.hidden = false;
    panel.classList.add('show-kata-detail');
    panel.setAttribute('aria-label', 'Referências de ' + kata.name);
    const opening = toggle.getAttribute('aria-expanded') === 'false';
    if (opening) toggle.click();
    title.focus({ preventScroll: true });
    panel.scrollTop = 0;
    if (window.matchMedia('(max-width: 980px)').matches) {
      const reveal = () => {
        if (!content.hidden) content.scrollIntoView({ block: 'start', behavior: 'instant' });
      };
      requestAnimationFrame(reveal);
      if (opening) panel.parentElement.addEventListener('transitionend', reveal, { once: true });
    }
  }

  document.getElementById('kataDetailBack').addEventListener('click', () => close(true));
  content.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    close(true);
  });
  return {
    show,
    close,
    get selectedId() {
      return selectedId;
    },
  };
}
