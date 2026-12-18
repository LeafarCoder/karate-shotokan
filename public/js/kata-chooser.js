import { KATA_FAMILIES, KATA_LIBRARY, kataStudyHref } from './data/kata-library.js';
import { createIcon } from './icons.js';

function animationIndicator() {
  const icon = document.createElement('span');
  icon.className = 'kata-animation-icon';
  icon.title = 'Inclui animação 3D';
  const image = document.createElement('img');
  image.src = './icons/app-192.png';
  image.width = image.height = 20;
  image.alt = icon.title;
  icon.append(image);
  return icon;
}

export function renderKataChooser(
  container,
  { selectedId, animatedKata = [], onSelectAnimated, onSelectStudy, onOpenReference } = {},
) {
  const animations = new Map(animatedKata.map((kata) => [kata.id, kata]));
  container.replaceChildren();
  container.classList.add('kata-chooser');
  for (const family of KATA_FAMILIES) {
    const entries = KATA_LIBRARY.filter((kata) => kata.family === family.id);
    const group = document.createElement('details');
    group.className = 'kata-family';
    group.dataset.kataFamily = family.id;
    group.open = entries.some((kata) => kata.id === selectedId);
    const summary = document.createElement('summary');
    const title = document.createElement('span');
    title.textContent = family.name;
    const count = document.createElement('small');
    count.textContent = String(entries.length);
    count.setAttribute('aria-label', `${entries.length} kata`);
    summary.append(title, count, createIcon('chevron-right'));
    const choices = document.createElement('div');
    choices.className = 'kata-family-choices';
    for (const kata of entries) {
      const choice = createKataChoice(kata, animations, {
        selectedId,
        onSelectAnimated,
        onSelectStudy,
        onOpenReference,
      });
      choices.append(choice);
    }
    group.append(summary, choices);
    container.append(group);
  }
}

function createKataChoice(
  kata,
  animations,
  { selectedId, onSelectAnimated, onSelectStudy, onOpenReference },
) {
  const animation = animations.get(kata.id);
  const isButton = Boolean(onSelectStudy || animation || onOpenReference);
  const choice = document.createElement(isButton ? 'button' : 'a');
  choice.className = 'kata-choice';
  if (isButton) {
    choice.type = 'button';
    choice.dataset.kata = kata.id;
    choice.setAttribute('aria-pressed', String(kata.id === selectedId));
    choice.addEventListener('click', () =>
      (onSelectStudy || (animation ? onSelectAnimated : onOpenReference))?.(kata),
    );
  } else {
    choice.href = kataStudyHref(kata.id);
    choice.target = '_blank';
    choice.rel = 'noopener';
    choice.dataset.kataReference = kata.id;
    choice.setAttribute(
      'aria-label',
      `${kata.name} — referências, sem animação 3D; abre noutro separador`,
    );
    choice.addEventListener('click', () => onOpenReference?.(kata));
  }
  const name = document.createElement('span');
  name.className = 'kata-choice-name';
  name.textContent = kata.name;
  const japanese = document.createElement('span');
  japanese.className = 'kata-choice-kanji';
  japanese.lang = 'ja';
  japanese.textContent = kata.kanji;
  const status = kata.animated ? animationIndicator() : document.createElement('span');
  if (!kata.animated) {
    status.className = 'kata-capability';
    status.textContent = 'Referências';
  }
  choice.append(name, status, japanese);
  if (animation) {
    const detail = document.createElement('small');
    detail.textContent = `${animation.info.length - 2} movimentos · ${animation.kiai.length} kiai`;
    choice.append(detail);
  }
  return choice;
}

// Use adjacent panes only when both lists have room for a full row.
// The document library retains its independent inline browsing layout above.
export function renderKataFlyout(container, submenu, options = {}) {
  const { animatedKata = [] } = options;
  const animations = new Map(animatedKata.map((kata) => [kata.id, kata]));
  const tray = container.closest('.tool-tray');
  const stage = container.closest('.stage');
  container.replaceChildren();
  container.classList.add('kata-chooser', 'kata-families');
  const buttons = new Map();

  function place() {
    if (tray.hidden) return;
    const stageBounds = stage.getBoundingClientRect();
    // Use layout coordinates: the tray's entrance animation temporarily shifts its rect.
    const parent = tray.offsetParent.getBoundingClientRect();
    const available = stageBounds.right - (parent.left + tray.offsetLeft) - 12;
    const stacked = available < 520;
    const familyWidth = stacked ? Math.min(380, available) : Math.min(290, (available - 10) / 2);
    tray.classList.toggle('drilldown', stacked);
    submenu.classList.toggle('drilldown', stacked);
    tray.style.width = familyWidth + 'px';
    if (submenu.hidden) return;
    submenu.style.left = tray.offsetLeft + (stacked ? 0 : familyWidth + 10) + 'px';
    submenu.style.top = tray.offsetTop + 'px';
    submenu.style.width = familyWidth + 'px';
  }
  function close() {
    submenu.hidden = true;
    for (const button of buttons.values()) button.setAttribute('aria-expanded', 'false');
  }
  submenu.addEventListener('close', close);
  for (const family of KATA_FAMILIES) {
    const entries = KATA_LIBRARY.filter((kata) => kata.family === family.id);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'kata-family-button';
    button.dataset.kataFamily = family.id;
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', submenu.id);
    const label = document.createElement('span');
    label.textContent = family.name;
    const count = document.createElement('small');
    count.textContent = String(entries.length);
    count.setAttribute('aria-label', entries.length + ' kata');
    const tally = document.createElement('span');
    tally.className = 'kata-family-count';
    if (entries.some((kata) => kata.animated)) tally.append(animationIndicator());
    tally.append(count);
    button.append(label, tally, createIcon('chevron-right'));
    button.addEventListener('click', (event) => {
      for (const other of buttons.values())
        other.setAttribute('aria-expanded', String(other === button));
      submenu.replaceChildren();
      const heading = document.createElement('h2');
      heading.textContent = family.name;
      const choices = document.createElement('div');
      choices.className = 'kata-family-choices';
      const currentOptions = {
        ...options,
        selectedId: options.getSelectedId?.() ?? options.selectedId,
      };
      for (const kata of entries)
        choices.append(createKataChoice(kata, animations, currentOptions));
      submenu.setAttribute('aria-label', family.name + ' — kata');
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'family-back';
      back.append(createIcon('chevron-left'), 'Famílias');
      back.onclick = () => {
        close();
        button.focus({ preventScroll: true });
      };
      submenu.append(back, heading, choices);
      submenu.scrollTop = 0;
      submenu.hidden = false;
      place();
      if (event.detail === 0 || submenu.classList.contains('drilldown'))
        choices.querySelector('button, a')?.focus({ preventScroll: true });
    });
    buttons.set(family.id, button);
    container.append(button);
  }
  new ResizeObserver(place).observe(stage);
  // Fit the family panel before its first paint, even before a family is selected.
  new MutationObserver(place).observe(tray, { attributes: true, attributeFilter: ['hidden'] });
  // Reposition when mobile controls or the explanation panel change stage size.
  window.addEventListener('resize', place);
  close();
}
