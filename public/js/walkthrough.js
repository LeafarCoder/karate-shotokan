import { icon } from './icons.js';
import { MOBILE_VIEW } from './mobile-view.js';

const STORAGE_KEY = 'kihon3d.walkthrough.v1';
const STEPS = [
  {
    target: '.brand',
    title: 'Explora o karaté em 3D',
    copy: 'Escolhe uma técnica ou um kata e observa o movimento em 3D. Vamos mostrar-te onde está cada controlo. Podes sair da visita quando quiseres.',
  },
  {
    target: '[data-tray="techniqueTray"]',
    title: 'Escolhe uma técnica',
    copy: 'Escolhe o grupo e depois a técnica. Em baixo, ajusta a altura e o lado. O dado junto ao título escolhe uma técnica ao acaso.',
  },
  {
    target: '[data-tray="kataTray"]',
    title: 'Pratica um kata',
    copy: 'Escolhe um kata e toca num movimento para começar nesse ponto.',
  },
  {
    target: '.animation-controls',
    title: 'Treina ao teu ritmo',
    copy: 'Usa o botão de reprodução ou o botão Espaço para pausar e continuar. Toca no botão com a velocidade atual para escolher um ritmo ou ajustar o movimento ao pormenor.',
  },
  {
    target: '[data-tray="cameraTray"]',
    title: 'Observa de todos os lados',
    touchCopy:
      'Arrasta com um dedo para rodar a vista. Com dois dedos, desloca a cena ou faz zoom. Também podes escolher uma vista ou ativar a órbita automática.',
    copy: 'Escolhe de onde queres ver o movimento. Também podes arrastar a cena e usar a roda do rato para aproximar. Orbitar faz a câmara rodar automaticamente.',
  },
  {
    target: '[data-tray="environmentTray"]',
    title: 'Escolhe onde praticar',
    copy: 'Escolhe onde queres treinar: dojo, Dojo Barreiro, natureza, praia, vulcão ou santuário nevado.',
  },
  {
    target: '[data-tray="settingsTray"]',
    title: 'Ajusta as definições',
    copy: 'A roda dentada no painel ajusta os nomes das técnicas: podes incluir o lado e a altura. No treino de técnicas individuais, também permite mostrar ou ocultar o alvo vermelho.',
  },
  {
    target: '#panelToggle',
    title: 'Aprende para além do movimento',
    copy: 'Este painel explica a técnica, os pontos-chave e o vocabulário japonês. Também tem vídeos de demonstração. Para rever este guia, toca no botão com o ponto de interrogação.',
  },
];

export function initWalkthrough() {
  const help = document.getElementById('tourHelp');
  const compact = window.matchMedia(MOBILE_VIEW);
  const card = document.createElement('section');
  card.className = 'walkthrough';
  card.id = 'walkthrough';
  card.dataset.walkthrough = '';
  card.hidden = true;
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'false');
  card.setAttribute('aria-labelledby', 'tourTitle');
  card.setAttribute('aria-describedby', 'tourCopy');
  card.innerHTML = `
    <div class="walkthrough-top">
      <span id="tourProgress" aria-live="polite"></span>
      <button class="tour-close" aria-label="Fechar visita guiada">${icon('x')}</button>
    </div>
    <div class="walkthrough-content" aria-live="polite" aria-atomic="true">
      <h2 id="tourTitle"></h2>
      <p id="tourCopy"></p>
    </div>
    <div class="walkthrough-actions">
      <button class="tour-skip">Saltar visita</button>
      <button class="tour-back" aria-label="Passo anterior">${icon('chevron-left')}<span>Voltar</span></button>
      <button class="tour-next">Seguinte</button>
    </div>`;
  document.body.append(card);
  help.setAttribute('aria-controls', card.id);
  help.setAttribute('aria-expanded', 'false');
  const title = card.querySelector('#tourTitle');
  const copy = card.querySelector('#tourCopy');
  const progress = card.querySelector('#tourProgress');
  const back = card.querySelector('.tour-back');
  const next = card.querySelector('.tour-next');
  let index = 0,
    active = false,
    previousFocus,
    frame,
    cameraDemoTimer;
  let cameraDemoDismissed = false;
  const cameraButton = document.querySelector('[data-tray="cameraTray"]');
  const cameraMenu = document.getElementById('cameraTray');

  function stopCameraDemo() {
    clearInterval(cameraDemoTimer);
    cameraDemoTimer = null;
  }
  function startCameraDemo() {
    if (cameraDemoDismissed) return;
    const speed = document.getElementById('orbitSpeed');
    speed.value = '0.8';
    speed.dispatchEvent(new Event('input', { bubbles: true }));
    const orbit = document.getElementById('autoRot');
    if (orbit.getAttribute('aria-pressed') !== 'true') orbit.click();
    const views = ['90', '180', '270', '0'].map((az) =>
      cameraMenu.querySelector(`[data-az="${az}"]`),
    );
    let view = 0;
    cameraDemoTimer = setInterval(() => {
      views[view].click();
      view = (view + 1) % views.length;
    }, 2000);
  }
  function takeOverCamera(event) {
    // Preset clicks from the demonstration must not count as user input.
    if (!cameraDemoTimer || !event.isTrusted) return;
    cameraDemoDismissed = true;
    stopCameraDemo();
  }
  for (const element of [cameraButton, cameraMenu, document.querySelector('#stage canvas')]) {
    for (const type of ['pointerdown', 'click', 'input', 'keydown', 'wheel']) {
      element?.addEventListener(type, takeOverCamera, { capture: true, passive: true });
    }
  }

  function anchorBounds() {
    // A movement list can remain mounted when switching back to kihon.
    // Only rendered controls occupy space, even when their hidden flag is false.
    const rects = allowedElements
      .filter(
        (element) =>
          element !== card &&
          !element.inert &&
          element.tagName !== 'CANVAS' &&
          element.getClientRects().length,
      )
      .map((element) => element.getBoundingClientRect());
    if (!rects.length) return null;
    return {
      left: Math.min(...rects.map((rect) => rect.left)),
      top: Math.min(...rects.map((rect) => rect.top)),
      right: Math.max(...rects.map((rect) => rect.right)),
      bottom: Math.max(...rects.map((rect) => rect.bottom)),
    };
  }
  function position() {
    if (!active) return;
    const viewport = window.visualViewport;
    const width = viewport?.width || window.innerWidth;
    const height = viewport?.height || window.innerHeight;
    const offsetX = viewport?.offsetLeft || 0,
      offsetY = viewport?.offsetTop || 0;
    const bounds = anchorBounds();
    const margin = 12,
      gap = 16;
    card.style.maxWidth = `${Math.max(0, width - 2 * margin)}px`;
    card.style.maxHeight = `${Math.max(0, height - 2 * margin)}px`;
    const demonstrationMenuOpen = allowedElements.some(
      (el) =>
        ['kataTray', 'kataMovements', 'cameraTray'].includes(el.id) && el.getClientRects().length,
    );
    if (bounds && demonstrationMenuOpen) {
      const beside = Math.max(offsetX + width - bounds.right, bounds.left - offsetX) - margin - gap;
      // Use a narrower readable column on tablets. On a phone reserve a
      // separate area above or below the menu and let long guide text scroll.
      if (beside >= 240) card.style.maxWidth = `${Math.min(width - 2 * margin, beside)}px`;
      else {
        const vertical =
          Math.max(offsetY + height - bounds.bottom, bounds.top - offsetY) - margin - gap;
        card.style.maxHeight = `${Math.max(0, Math.min(height - 2 * margin, vertical))}px`;
      }
    }
    const cardBounds = card.getBoundingClientRect();
    const clampX = (x) =>
      Math.max(offsetX + margin, Math.min(x, offsetX + width - cardBounds.width - margin));
    const clampY = (y) =>
      Math.max(offsetY + margin, Math.min(y, offsetY + height - cardBounds.height - margin));
    let x = offsetX + (width - cardBounds.width) / 2;
    let y = offsetY + (height - cardBounds.height) / 2;
    if (bounds) {
      if (bounds.right + gap + cardBounds.width <= offsetX + width - margin) {
        x = bounds.right + gap;
        y = clampY(bounds.top);
      } else if (bounds.left - gap - cardBounds.width >= offsetX + margin) {
        x = bounds.left - gap - cardBounds.width;
        y = clampY(bounds.top);
      } else {
        x = clampX(bounds.left);
        y =
          bounds.bottom + gap + cardBounds.height <= offsetY + height - margin
            ? bounds.bottom + gap
            : clampY(bounds.top - gap - cardBounds.height);
      }
    }
    card.style.left = `${clampX(x)}px`;
    card.style.top = `${clampY(y)}px`;
  }
  function schedulePosition() {
    if (!active || frame) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      position();
    });
  }
  const resizeObserver = new ResizeObserver(schedulePosition);
  const mutationObserver = new MutationObserver(schedulePosition);
  let allowedElements = [];
  const inertChanges = new Map();
  function unlockControls() {
    inertChanges.forEach((previous, element) => {
      element.inert = previous;
    });
    inertChanges.clear();
    allowedElements = [];
  }
  function lockControls(target, ...related) {
    allowedElements = [card, target, ...related].filter(Boolean);
    if (STEPS[index].target === '[data-tray="cameraTray"]') {
      const canvas = document.querySelector('#stage canvas');
      if (canvas) allowedElements.push(canvas);
    }
    function lockSiblings(parent) {
      for (const child of parent.children) {
        if (!(child instanceof HTMLElement)) continue;
        if (allowedElements.some((element) => element === child || element.contains(child)))
          continue;
        if (allowedElements.some((element) => child.contains(element))) lockSiblings(child);
        else {
          inertChanges.set(child, child.inert);
          child.inert = true;
        }
      }
    }
    lockSiblings(document.body);
  }
  function blockOutsideControls(event) {
    // On phones only the camera demonstration opens its menu during the tour.
    if (
      active &&
      compact.matches &&
      event.target.closest('[data-tray], #panelToggle') &&
      !event.target.closest('.panel-settings') &&
      !cameraButton.contains(event.target)
    ) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (
      !active ||
      !allowedElements.length ||
      allowedElements.some((element) => element.contains(event.target))
    )
      return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }
  document.addEventListener('pointerdown', blockOutsideControls, true);
  document.addEventListener('click', blockOutsideControls, true);

  function clearHighlights() {
    document.querySelectorAll('.tour-target, .tour-menu').forEach((element) => {
      element.classList.remove('tour-target', 'tour-menu');
    });
  }
  function closeTrays() {
    document.querySelectorAll('[data-tray]').forEach((button) => {
      button.setAttribute('aria-expanded', 'false');
      document.getElementById(button.dataset.tray).hidden = true;
    });
  }
  function showStep() {
    stopCameraDemo();
    unlockControls();
    clearHighlights();
    closeTrays();
    const stepTarget = document.querySelector(STEPS[index].target);
    const cameraStep = stepTarget === cameraButton;
    const panelStep = Boolean(stepTarget?.closest('.panel-settings'));
    const panelToggle = document.getElementById('panelToggle');
    if (panelStep) {
      document.getElementById('dojoBack').click();
      document.getElementById('kataDetailBack').click();
    }
    if (compact.matches) {
      // Panel settings now live with the explanation, including on phones.
      document.getElementById('detailPanel').inert = !panelStep;
      panelToggle.setAttribute('aria-expanded', String(panelStep));
      panelToggle.setAttribute(
        'aria-label',
        panelStep ? 'Recolher explicação' : 'Mostrar explicação',
      );
      panelToggle.title = panelToggle.getAttribute('aria-label');
      if (cameraStep || panelStep) stepTarget.click();
    } else {
      if (panelStep && panelToggle.getAttribute('aria-expanded') === 'false') panelToggle.click();
      if (stepTarget?.dataset.tray) stepTarget.click();
      if (
        stepTarget?.id === 'panelToggle' &&
        stepTarget.getAttribute('aria-expanded') === 'false'
      ) {
        stepTarget.click();
      }
    }
    stepTarget?.classList.add('tour-target');
    const menu =
      compact.matches && !cameraStep && !panelStep
        ? null
        : stepTarget?.dataset.tray
          ? document.getElementById(stepTarget.dataset.tray)
          : stepTarget?.id === 'panelToggle'
            ? document.getElementById('detailPanel')
            : null;
    menu?.classList.add('tour-menu');
    const movements =
      !compact.matches && stepTarget?.dataset.tray === 'kataTray'
        ? document.getElementById('kataMovements')
        : null;
    movements?.classList.add('tour-menu');
    lockControls(stepTarget, menu, movements);
    if (cameraStep) startCameraDemo();
    title.textContent = STEPS[index].title;
    const step = STEPS[index];
    copy.textContent =
      step.touchCopy && window.matchMedia('(pointer: coarse)').matches ? step.touchCopy : step.copy;
    progress.textContent = `${index + 1} de ${STEPS.length}`;
    back.hidden = index === 0;
    next.textContent = index === STEPS.length - 1 ? 'Começar a praticar' : 'Seguinte';
    resizeObserver.disconnect();
    resizeObserver.observe(card);
    for (const element of [stepTarget, menu, movements]) {
      if (element) resizeObserver.observe(element);
    }
    position();
    next.focus({ preventScroll: true });
  }
  function open() {
    if (active) return;
    previousFocus = document.activeElement;
    index = 0;
    cameraDemoDismissed = false;
    active = true;
    document.body.classList.add('tour-active');
    card.hidden = false;
    help.setAttribute('aria-expanded', 'true');
    window.addEventListener('resize', schedulePosition);
    document.addEventListener('scroll', schedulePosition, true);
    window.visualViewport?.addEventListener('resize', schedulePosition);
    window.visualViewport?.addEventListener('scroll', schedulePosition);
    mutationObserver.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-expanded', 'hidden', 'data-mode'],
    });
    showStep();
  }
  function close() {
    if (!active) return;
    stopCameraDemo();
    active = false;
    unlockControls();
    card.hidden = true;
    document.body.classList.remove('tour-active');
    clearHighlights();
    closeTrays();
    help.setAttribute('aria-expanded', 'false');
    resizeObserver.disconnect();
    mutationObserver.disconnect();
    window.removeEventListener('resize', schedulePosition);
    document.removeEventListener('scroll', schedulePosition, true);
    window.visualViewport?.removeEventListener('resize', schedulePosition);
    window.visualViewport?.removeEventListener('scroll', schedulePosition);
    cancelAnimationFrame(frame);
    frame = null;
    try {
      localStorage.setItem(STORAGE_KEY, 'seen');
    } catch {}
    const focusTarget =
      previousFocus instanceof HTMLElement &&
      previousFocus !== document.body &&
      previousFocus.isConnected
        ? previousFocus
        : help;
    focusTarget.focus({ preventScroll: true });
  }
  function advance() {
    if (index === STEPS.length - 1) close();
    else {
      index++;
      showStep();
    }
  }
  compact.addEventListener('change', () => {
    if (active) showStep();
  });
  help.addEventListener('click', () => (active ? close() : open()));
  next.addEventListener('click', advance);
  back.addEventListener('click', () => {
    if (index > 0) {
      index--;
      showStep();
    }
  });
  card.querySelector('.tour-close').addEventListener('click', close);
  card.querySelector('.tour-skip').addEventListener('click', close);
  card.addEventListener('keydown', (event) => {
    // Keep the guide's arrow keys separate from kata movement shortcuts.
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'ArrowRight') advance();
      else if (index > 0) {
        index--;
        showStep();
      }
    }
  });
  document.addEventListener(
    'keydown',
    (event) => {
      if (active && event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        close();
      }
    },
    true,
  );
  let seen = false;
  try {
    seen = localStorage.getItem(STORAGE_KEY) === 'seen';
  } catch {}
  if (!seen) requestAnimationFrame(open);
}
