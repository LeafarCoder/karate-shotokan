import { DOJO_KUN, DOJO_SOURCES, FUNAKOSHI, KARATE_DO } from './data/dojo-philosophy.js';

export function initDojoPanel({ closeTooltip }) {
  const panel = document.getElementById('detailPanel');
  const content = document.getElementById('dojoDetail');
  const title = document.getElementById('dojoTitle');
  const list = document.getElementById('dojoPrinciples');
  const toggle = document.getElementById('panelToggle');
  const topics = [FUNAKOSHI, KARATE_DO, ...DOJO_KUN];
  let returnFocus = toggle;

  function show(id = 'funakoshi') {
    const topic = topics.find((item) => item.id === id);
    if (!topic) return;
    closeTooltip();
    if (!panel.classList.contains('show-dojo-detail')) {
      returnFocus = document.activeElement?.closest('button, a') || toggle;
    }
    title.textContent = topic.title;
    document.getElementById('dojoJapanese').textContent = topic.japanese;
    document.getElementById('dojoReading').textContent = topic.reading;
    const paragraphs = topic.paragraphs || [topic.description];
    document.getElementById('dojoText').replaceChildren(
      ...paragraphs.map((text) => {
        const paragraph = document.createElement('p');
        paragraph.textContent = text;
        return paragraph;
      }),
    );
    for (const button of list.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.topic === id));
    }
    content.hidden = false;
    panel.classList.add('show-dojo-detail');
    panel.setAttribute('aria-label', 'História e princípios do karaté');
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

  function close(restoreFocus = false) {
    if (content.hidden) return;
    const focusedInside = content.contains(document.activeElement);
    content.hidden = true;
    panel.classList.remove('show-dojo-detail');
    panel.setAttribute('aria-label', 'Explicação da técnica');
    if (restoreFocus || focusedInside) {
      (returnFocus?.isConnected ? returnFocus : toggle).focus({ preventScroll: true });
    }
  }

  for (const topic of DOJO_KUN) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.topic = topic.id;
    button.textContent = topic.title;
    button.addEventListener('click', () => show(topic.id));
    item.append(button);
    list.append(item);
  }
  const sources = document.getElementById('dojoSources');
  for (const source of DOJO_SOURCES) {
    const link = document.createElement('a');
    link.href = source.url;
    link.textContent = source.title;
    link.target = '_blank';
    link.rel = 'noopener';
    sources.append(link);
  }
  document.getElementById('dojoBack').addEventListener('click', () => close(true));
  content.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    close(true);
  });
  return { show, close };
}
