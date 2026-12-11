import { GLOSS, glossaryKey } from './data/techniques.js';

export function glossaryMatches(text) {
  const words = [...text.matchAll(/[\p{L}\p{M}]+(?:[-‑–][\p{L}\p{M}]+)*/gu)];
  const matches = [];
  for (let i = 0; i < words.length; i++) {
    for (let last = Math.min(words.length - 1, i + 2); last >= i; last--) {
      if (
        words
          .slice(i, last)
          .some(
            (word, n) =>
              !/^\s+$/.test(text.slice(word.index + word[0].length, words[i + n + 1].index)),
          )
      )
        continue;
      const start = words[i].index;
      const end = words[last].index + words[last][0].length;
      const word = text.slice(start, end);
      const key = glossaryKey(word);
      if (!Object.hasOwn(GLOSS, key)) continue;
      matches.push({ word, key, index: start });
      i = last;
      break;
    }
  }
  return matches;
}

// Keep the original spelling, case, and punctuation in the running text.
export function setGlossaryText(element, text) {
  const content = document.createDocumentFragment();
  let end = 0;
  for (const match of glossaryMatches(text)) {
    const { word, key } = match;
    const tag = document.createElement('button');
    tag.type = 'button';
    tag.className = 'term';
    tag.dataset.term = key;
    tag.setAttribute('aria-expanded', 'false');
    tag.textContent = word;
    content.append(text.slice(end, match.index), tag);
    end = match.index + word.length;
  }
  content.append(text.slice(end));
  element.replaceChildren(content);
}

export function setKeyPoints(list, points) {
  list.replaceChildren(
    ...points.map((text) => {
      const item = document.createElement('li');
      setGlossaryText(item, text);
      return item;
    }),
  );
}

export function initPanelTooltips(panel, pronounce) {
  const tip = document.createElement('div');
  tip.id = panel.id === 'detailPanel' ? 'panelTooltip' : panel.id + 'Tooltip';
  tip.className = 'panel-tooltip';
  tip.setAttribute('role', 'tooltip');
  tip.hidden = true;
  document.body.append(tip);
  let anchor, pinned;

  function close() {
    if (!anchor) return;
    anchor.removeAttribute('aria-describedby');
    anchor.setAttribute('aria-expanded', 'false');
    tip.hidden = true;
    anchor = null;
    pinned = false;
  }
  function position() {
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const bounds = panel.getBoundingClientRect();
    if (
      !rect.width ||
      rect.bottom < Math.max(0, bounds.top) ||
      rect.top > Math.min(innerHeight, bounds.bottom)
    )
      return close();
    const { width, height } = tip.getBoundingClientRect();
    const left = Math.max(
      8,
      Math.min(innerWidth - width - 8, rect.left + (rect.width - width) / 2),
    );
    const top =
      rect.top >= height + 10
        ? rect.top - height - 6
        : Math.min(innerHeight - height - 8, rect.bottom + 6);
    tip.style.left = left + 'px';
    tip.style.top = Math.max(8, top) + 'px';
  }
  function open(button) {
    close();
    anchor = button;
    if (button.dataset.term) {
      const [kanji, , meaning] = GLOSS[button.dataset.term];
      const japanese = document.createElement('b');
      japanese.lang = 'ja';
      japanese.textContent = kanji;
      tip.replaceChildren(japanese, ' ' + meaning);
    } else {
      tip.textContent = button.dataset.hint ?? 'Lê-se: ' + button.dataset.reading;
    }
    button.setAttribute('aria-expanded', 'true');
    button.setAttribute('aria-describedby', tip.id);
    tip.hidden = false;
    position();
  }
  panel.addEventListener('click', (event) => {
    const button = event.target.closest('[data-hint], [data-reading], [data-term]');
    if (!button) return;
    if (button.dataset.term) pronounce(GLOSS[button.dataset.term][1]);
    if (pinned && button === anchor) return close();
    open(button);
    pinned = true;
  });
  // Reading hints are also available without activating the button.
  function preview(event) {
    const button = event.target.closest('[data-hint], [data-reading]');
    if (button && button !== anchor) open(button);
  }
  panel.addEventListener('focusin', preview);
  panel.addEventListener('pointerover', (event) => {
    if (event.pointerType === 'mouse') preview(event);
  });
  document.addEventListener('pointermove', (event) => {
    if (
      anchor &&
      !pinned &&
      event.pointerType === 'mouse' &&
      !anchor.contains(event.target) &&
      !tip.contains(event.target) &&
      document.activeElement !== anchor
    )
      close();
  });
  document.addEventListener('focusin', (event) => {
    if (anchor && !anchor.contains(event.target)) close();
  });
  document.addEventListener('pointerdown', (event) => {
    if (anchor && !anchor.contains(event.target) && !tip.contains(event.target)) close();
  });
  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && anchor) {
      event.stopPropagation();
      close();
    }
    if (event.key === ' ' && event.target.closest('[data-hint], [data-term], [data-reading]'))
      event.stopPropagation();
  });
  window.addEventListener('resize', position);
  document.addEventListener('scroll', position, true);
  return close;
}
