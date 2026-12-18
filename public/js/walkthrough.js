import { icon } from './icons.js';
import { MOBILE_VIEW } from './mobile-view.js';

// Completing the old guided tour doesn't mean the new start screen was seen.
const STORAGE_KEY = 'kihon3d.opening.v1';
const byId = (id) => document.getElementById(id);

export function needsOpening(read = (key) => localStorage.getItem(key)) {
  try {
    return read(STORAGE_KEY) !== 'seen';
  } catch {
    return true;
  }
}

function showOpening(kata) {
  const opening = byId('opening');
  const guide = byId('openingGuide');
  const play = byId('playBtn');
  const sound = document.querySelector('[data-tray="soundTray"]');
  // Reuse the live controls so changes made before starting survive rotation and playback.
  const group = sound.closest('.tool-group');
  const slot = document.createComment('sound controls');
  group.before(slot);
  opening.querySelector('.opening-actions').append(group);
  const label = document.createElement('span');
  label.textContent = 'Som';
  sound.append(label);
  byId('openingTitle').textContent = kata.name;
  byId('openingCount').textContent = kata.info.length - 2 + ' movimentos';
  document.body.classList.add('welcoming');
  opening.hidden = guide.hidden = false;

  function finish() {
    document.removeEventListener('click', onAction, true);
    if (!byId('soundTray').hidden) sound.click();
    slot.replaceWith(group);
    label.remove();
    opening.hidden = guide.hidden = true;
    document.body.classList.remove('welcoming');
    try {
      localStorage.setItem(STORAGE_KEY, 'seen');
    } catch {}
  }
  // Browsing either chooser and backing out leaves the introduction in place.
  // Shortcuts that open other tools must reveal their normal anchors first.
  function onAction(event) {
    if (
      event.target.closest(
        '#playBtn, #tourHelp, #panelToggle, #rndBtn, .tech, .kata-choice, [data-tray]:not([data-tray="soundTray"], [data-tray="kataTray"], [data-tray="techniqueTray"])',
      )
    )
      finish();
  }
  document.addEventListener('click', onAction, true);
  guide.onclick = () => byId('tourHelp').click();
  byId('beginPractice').onclick = (event) => {
    play.click();
    if (event.detail === 0) play.focus({ preventScroll: true });
  };
}

export function initWalkthrough(kata, restartKata) {
  const trigger = byId('tourHelp');
  const guide = document.createElement('aside');
  guide.className = 'walkthrough';
  guide.dataset.walkthrough = '';
  guide.hidden = true;
  guide.id = 'guide';
  guide.setAttribute('aria-labelledby', 'tourTitle');
  guide.innerHTML = `
    <div class="walkthrough-top">
      <span></span><h2 id="tourTitle"></h2>
      <button class="tour-close" aria-label="Fechar guia">${icon('x')}</button>
    </div>
    <p aria-live="polite"></p>
    <div class="walkthrough-actions">
      <button class="tour-home">Ecrã inicial</button>
      <button class="tour-back">${icon('chevron-left')}Anterior</button>
      <button class="tour-next">Seguinte</button>
    </div>`;
  byId('stage').append(guide);
  trigger.setAttribute('aria-controls', guide.id);
  trigger.setAttribute('aria-expanded', 'false');
  const back = guide.querySelector('.tour-back');
  const home = guide.querySelector('.tour-home');
  const next = guide.querySelector('.tour-next');
  const mobile = matchMedia(MOBILE_VIEW);
  const touch = matchMedia('(pointer: coarse)');
  const steps = [
    [
      '#playBtn',
      'Reprodução',
      () =>
        touch.matches || mobile.matches
          ? 'Toca no botão vermelho para iniciar ou pausar. Toca na velocidade para a ajustar.'
          : 'Usa o botão vermelho ou a tecla Espaço para iniciar ou pausar. Podes também ajustar a velocidade.',
    ],
    [
      '[data-tray="techniqueTray"]',
      'Técnicas',
      () => 'Escolhe um grupo e uma técnica. Volta a Técnicas para ajustar o lado e a altura.',
    ],
    [
      '[data-tray="kataTray"]',
      'Kata',
      () =>
        mobile.matches
          ? 'Escolhe um kata Heian e toca no contador para saltar para um movimento.'
          : 'Escolhe um kata da família Heian. Seleciona um movimento na lista para saltar até ele.',
    ],
    [
      '[data-tray="cameraTray"]',
      'Ângulo de visão',
      () =>
        touch.matches || mobile.matches
          ? 'Arrasta para rodar. Afasta dois dedos para aproximar. Repõe a vista no menu da câmara.'
          : 'Arrasta para rodar e usa a roda do rato para aproximar. A câmara permite repor a vista.',
    ],
    [
      '[data-tray="environmentTray"]',
      'Cenários',
      () => 'Escolhe onde queres treinar. Podes ajustar o som ambiente no menu de som.',
    ],
    [
      '#panelToggle',
      'Explicação',
      () => 'Abre a explicação para estudar o movimento. O botão de ajuda reabre o guia.',
    ],
  ];
  let index = 0;
  let target;
  function show(i) {
    index = i;
    target?.classList.remove('tour-target');
    const [selector, title, copy] = steps[i];
    target = document.querySelector(selector);
    target.classList.add('tour-target');
    guide.querySelector('span').textContent = `${i + 1} / ${steps.length}`;
    byId('tourTitle').textContent = title;
    guide.querySelector('p').textContent = copy();
    back.hidden = i === 0;
    home.hidden = i !== 0;
    next.textContent = i === steps.length - 1 ? 'Concluir' : 'Seguinte';
    if (back.hidden) next.focus({ preventScroll: true });
  }
  function close(restoreFocus = true) {
    guide.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    target?.classList.remove('tour-target');
    if (restoreFocus) trigger.focus({ preventScroll: true });
  }
  trigger.onclick = () => {
    if (!guide.hidden) return close();
    document.querySelector('[data-tray][aria-expanded="true"]')?.click();
    guide.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    show(0);
  };
  back.onclick = () => show(index - 1);
  home.onclick = () => {
    close(false);
    showOpening(restartKata());
    byId('beginPractice').focus({ preventScroll: true });
  };
  next.onclick = () => (index === steps.length - 1 ? close() : show(index + 1));
  guide.querySelector('.tour-close').onclick = () => close();
  document.addEventListener('keydown', (event) => {
    if (guide.hidden) return;
    if (event.key === 'Escape') close();
    else if (guide.contains(event.target)) {
      if (event.key === 'ArrowRight') next.click();
      if (event.key === 'ArrowLeft' && index > 0) back.click();
    }
  });
  // Leave the user in control. Trying a tool ends the hint without resetting playback or view.
  document.addEventListener(
    'click',
    (event) => {
      if (
        !guide.hidden &&
        event.target.closest(
          '[data-tray], #movementPicker, #panelToggle, #stepList, #kPrev, #kNext, #playBtn',
        )
      )
        close(false);
    },
    true,
  );
  mobile.addEventListener('change', () => {
    if (!guide.hidden) show(index);
  });
  if (!kata || !needsOpening()) return false;
  showOpening(kata);
  return true;
}
