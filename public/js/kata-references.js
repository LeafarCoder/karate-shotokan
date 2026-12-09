import { icon } from './icons.js';
import { referencePicker, referenceTooltips } from './reference-picker.js';

const PHASES = {
  reference: 'Execução',
  preparation: 'Preparação',
  chamber: 'Armar a técnica',
  extension: 'Extensão',
  retraction: 'Recolha',
  transition: 'Transição',
  'transition candidate': 'Transição · seleção automática',
  turn: 'Rotação',
  landing: 'Aterragem',
  'raised knee': 'Elevar o joelho',
  'backfist delivery': 'Golpe de costas do punho',
  'extension approach': 'Antes da extensão',
  'jump sequence': 'Salto',
  'kick sequence': 'Pontapé',
};
export const referencePhase = (phase) => PHASES[phase] || 'Execução';
export function movementReferences(data, movement, source) {
  return data.frames
    .filter((frame) => frame.movement === movement && frame.source === source)
    .sort((a, b) => a.time - b.time);
}
export function referenceAtProgress(frames, progress) {
  if (!frames.length) return null;
  if (progress <= 0) return frames[0];
  if (progress >= 1) return frames.at(-1);
  const first = frames[0].time,
    last = frames.at(-1).time;
  const time = first + Math.max(0, Math.min(1, progress)) * (last - first);
  return frames.reduce(
    (best, frame) => (Math.abs(frame.time - time) < Math.abs(best.time - time) ? frame : best),
    frames[0],
  );
}
const node = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};
function picture(frame, kataId, label) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('reference-picture');
  svg.setAttribute('viewBox', frame.crop.join(' '));
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', label);
  const image = document.createElementNS(svg.namespaceURI, 'image');
  image.setAttribute('href', `./references/${kataId}/${frame.image}`);
  image.setAttribute('width', frame.width);
  image.setAttribute('height', frame.height);
  svg.append(image);
  return svg;
}
const stamp = (time) =>
  `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`;

// Prefer the demonstrator when the uploaded title identifies them.
function videoLabel({ channel, title }) {
  const name = title.match(/Enoeda|Ohta|Hirokazu Kanazawa|Nakamachi Miki/i);
  if (name) return name[0];
  return (
    {
      'Nicolas Le Berre | The Elastic Warrior': 'Nicolas Le Berre',
      'KARATE JSA | Jalil Sheikh Ahmadi': 'Jalil S. Ahmadi',
      'ULTIMATE KARATE': 'Ultimate Karate',
      'Global Karate Academy': 'Global Karate',
      'Sport Karate Coalition': 'Sport Karate',
    }[channel] ?? channel
  );
}

function enableReferenceDrag(popup) {
  const stage = popup.parentElement;
  const grip = popup.querySelector('.reference-grip');
  let drag;
  function place(x, y) {
    popup.style.left = Math.max(0, Math.min(x, stage.clientWidth - popup.offsetWidth)) + 'px';
    popup.style.top = Math.max(0, Math.min(y, stage.clientHeight - popup.offsetHeight)) + 'px';
    popup.style.right = 'auto';
  }
  popup.addEventListener('pointerdown', (event) => {
    if (
      !event.isPrimary ||
      event.button !== 0 ||
      !event.target.closest('.reference-grip, #floatingReferenceImage')
    )
      return;
    drag = {
      id: event.pointerId,
      x: event.clientX - popup.offsetLeft,
      y: event.clientY - popup.offsetTop,
    };
    popup.setPointerCapture(event.pointerId);
  });
  popup.addEventListener('pointermove', (event) => {
    if (drag?.id === event.pointerId) place(event.clientX - drag.x, event.clientY - drag.y);
  });
  popup.addEventListener('lostpointercapture', () => {
    drag = null;
  });
  grip.addEventListener('keydown', (event) => {
    const delta = {
      ArrowLeft: [-16, 0],
      ArrowRight: [16, 0],
      ArrowUp: [0, -16],
      ArrowDown: [0, 16],
    }[event.key];
    if (!delta) return;
    event.preventDefault();
    event.stopPropagation();
    place(popup.offsetLeft + delta[0], popup.offsetTop + delta[1]);
  });
  const observer = new ResizeObserver(() => {
    if (!popup.hidden && popup.style.left) place(popup.offsetLeft, popup.offsetTop);
  });
  observer.observe(stage);
  observer.observe(popup);
}

export function initKataReferences({ getContext }) {
  const gallery = document.getElementById('kataReferences');
  const body = document.getElementById('referenceImages');
  let gallerySource = 'all';
  const select = referencePicker('referenceSource', (value) => {
    gallerySource = value;
    if (value !== 'all') changeSource(value);
    else renderGallery();
  });
  referenceTooltips();
  const floating = document.getElementById('referenceFloating');
  enableReferenceDrag(floating);
  const floatingSelect = referencePicker('floatingReferenceSource', changeSource);
  const floatingImage = document.getElementById('floatingReferenceImage');
  const floatingCaption = document.getElementById('floatingReferenceCaption');
  const setting = document.getElementById('showReferenceFloating');
  const cache = new Map(),
    selections = new Map();
  let context = null,
    data = null,
    source = null,
    sequence = [],
    progress = 0,
    token = 0,
    painted = '',
    expanded = null;
  try {
    setting.checked = localStorage.getItem('kihon3d.referenceFloating') === 'true';
  } catch {}
  function selectedSource(id, dataset) {
    let value = selections.get(id);
    if (!value)
      try {
        value = localStorage.getItem(`kihon3d.referenceSource.${id}`);
      } catch {}
    return dataset.sources[value]
      ? value
      : dataset.sources.C
        ? 'C'
        : Object.keys(dataset.sources)[0];
  }
  async function load(id) {
    if (!cache.has(id))
      cache.set(
        id,
        fetch(`./references/${id}/index.json`)
          .then((response) => {
            if (!response.ok) throw new Error('Reference dataset unavailable');
            return response.json();
          })
          .catch((error) => {
            cache.delete(id);
            throw error;
          }),
      );
    return cache.get(id);
  }
  function populateSelect(target, all = false) {
    const entries = Object.entries(data.sources).map(([key, value]) => ({
      key,
      name: videoLabel(value),
      title: value.title,
    }));
    if (all) entries.unshift({ key: 'all', name: 'Todos os vídeos' });
    target.populate(entries, all ? gallerySource : source);
  }
  function renderFloating() {
    floating.hidden =
      !setting.checked || !context?.active || context.step < 1 || context.step > context.count;
    if (floating.hidden) return;
    const frame = referenceAtProgress(sequence, progress);
    const key = frame ? `${context.kataId}/${frame.image}` : 'empty';
    if (key === painted) return;
    painted = key;
    floatingImage.replaceChildren();
    if (!frame) {
      floatingImage.append(
        node(
          'p',
          'reference-empty',
          data ? 'Sem imagem deste movimento neste vídeo.' : 'A carregar referência…',
        ),
      );
      floatingCaption.textContent = `Movimento ${context.step}`;
      return;
    }
    floatingImage.append(
      picture(
        frame,
        context.kataId,
        `${context.kataName}, movimento ${context.step}, ${referencePhase(frame.phase)}`,
      ),
    );
    floatingCaption.textContent = `${context.step} · ${referencePhase(frame.phase)}`;
  }
  function renderGallery() {
    const frames =
      gallerySource === 'all'
        ? Object.keys(data.sources).flatMap((key) => movementReferences(data, context.step, key))
        : movementReferences(data, context.step, gallerySource);
    body.replaceChildren();
    expanded = null;
    document.getElementById('referenceCount').textContent = String(frames.length);
    if (!frames.length) {
      body.append(
        node(
          'p',
          'reference-empty',
          'Este vídeo não tem imagens deste movimento. Escolhe outra fonte.',
        ),
      );
      return;
    }
    const grid = node('div', 'reference-grid');
    body.append(grid);
    for (const frame of frames) {
      const figure = node('figure', 'reference-item');
      const button = node('button', 'reference-image-button');
      button.type = 'button';
      button.setAttribute('aria-expanded', 'false');
      button.setAttribute(
        'aria-label',
        `Ampliar ${referencePhase(frame.phase)}, ${stamp(frame.time)}`,
      );
      button.append(
        picture(
          frame,
          context.kataId,
          `${context.kataName}, movimento ${frame.movement}, ${referencePhase(frame.phase)}`,
        ),
      );
      const hint = node('span', 'reference-zoom');
      hint.innerHTML = icon('scan-eye');
      button.append(hint);
      button.onclick = () => {
        const opening = !figure.classList.contains('is-expanded');
        if (expanded) {
          expanded.classList.remove('is-expanded');
          expanded.querySelector('button').setAttribute('aria-expanded', 'false');
        }
        figure.classList.toggle('is-expanded', opening);
        button.setAttribute('aria-expanded', String(opening));
        expanded = opening ? figure : null;
      };
      const imageWrap = node('div', 'reference-image-wrap');
      const caption = node('figcaption', 'reference-caption');
      caption.append(
        node('strong', '', videoLabel(data.sources[frame.source])),
        node('span', '', `${referencePhase(frame.phase)} · ${stamp(frame.time)}`),
      );
      const link = node('a', 'reference-external');
      link.innerHTML = icon('external-link');
      const video = data.sources[frame.source];
      const url = new URL(video.url);
      url.searchParams.set('t', `${Math.floor(frame.time)}s`);
      link.href = url.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.setAttribute('aria-label', `Ver no YouTube: ${videoLabel(video)}, ${stamp(frame.time)}`);
      link.dataset.referenceTip = 'Ver no YouTube';
      imageWrap.append(button, link);
      figure.append(imageWrap, caption);
      grid.append(figure);
    }
  }
  function changeSource(value) {
    source = value;
    selections.set(context.kataId, source);
    try {
      localStorage.setItem(`kihon3d.referenceSource.${context.kataId}`, source);
    } catch {}
    if (gallerySource !== 'all') gallerySource = source;
    select.value = gallerySource;
    floatingSelect.value = source;
    sequence = movementReferences(data, context.step, source);
    painted = '';
    if (gallery.open) renderGallery();
    renderFloating();
  }
  async function sync() {
    context = getContext();
    const request = ++token;
    data = null;
    sequence = [];
    painted = '';
    gallery.hidden = !context.active || context.step < 1 || context.step > context.count;
    floating.hidden = !setting.checked || gallery.hidden;
    floatingSelect.disabled = select.disabled = true;
    document.getElementById('referenceCount').textContent = '';
    if (gallery.hidden) {
      floating.hidden = true;
      return;
    }
    if (!gallery.open && !setting.checked) return;
    body.replaceChildren(node('p', 'reference-empty', 'A carregar imagens…'));
    renderFloating();
    try {
      const result = await load(context.kataId);
      if (request !== token) return;
      data = result;
      source = selectedSource(context.kataId, data);
      if (gallerySource !== 'all' && !data.sources[gallerySource]) gallerySource = 'all';
      populateSelect(select, true);
      populateSelect(floatingSelect);
      floatingSelect.disabled = select.disabled = false;
      sequence = movementReferences(data, context.step, source);
      painted = '';
      if (gallery.open) renderGallery();
      renderFloating();
    } catch {
      if (request !== token) return;
      const retry = node('button', 'btn', 'Tentar novamente');
      retry.type = 'button';
      retry.onclick = sync;
      body.replaceChildren(
        node('p', 'reference-empty', 'Não foi possível carregar as referências.'),
        retry,
      );
      floatingImage.replaceChildren(
        node('p', 'reference-empty', 'Referência indisponível. Tenta novamente na explicação.'),
      );
    }
  }
  gallery.addEventListener('toggle', () => {
    if (gallery.open) void sync();
  });
  function enabled() {
    try {
      localStorage.setItem('kihon3d.referenceFloating', String(setting.checked));
    } catch {}
    void sync();
  }
  setting.onchange = enabled;
  document.getElementById('closeReferenceFloating').onclick = () => {
    setting.checked = false;
    enabled();
  };
  // Image navigation must not advance the kata or toggle playback underneath it.
  for (const root of [gallery, floating])
    root.addEventListener('keydown', (event) => {
      if (
        [
          ' ',
          'ArrowLeft',
          'ArrowRight',
          'ArrowUp',
          'ArrowDown',
          'Home',
          'End',
          'Enter',
          'Escape',
        ].includes(event.key)
      )
        event.stopPropagation();
      if (event.key === 'Escape' && expanded) {
        expanded.classList.remove('is-expanded');
        expanded.querySelector('button').setAttribute('aria-expanded', 'false');
        expanded = null;
      }
    });
  return {
    sync,
    tick(value) {
      progress = value;
      renderFloating();
    },
  };
}
