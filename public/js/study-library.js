import { STUDY_GLOSSARY, TERM_CATEGORIES, filterStudyTerms } from './data/study-library.js';
import { PRACTICE_CATEGORIES, PRACTICE_VIDEOS } from './data/practice-videos.js';
import { KATA_LIBRARY, studyKataById, kataStudyHref } from './data/kata-library.js';
import { renderKataChooser } from './kata-chooser.js';
import { renderVideos } from './data/videos.js';
import { phon } from './pronunciation.js';

const $ = (id) => document.getElementById(id);
const pageSize = 24;
let visible = pageSize;
function addOptions(select, categories) {
  for (const [value, label] of Object.entries(categories)) select.add(new Option(label, value));
}
addOptions($('termCategory'), TERM_CATEGORIES);
addOptions($('practiceCategory'), PRACTICE_CATEGORIES);
function renderTerms(append = false) {
  const results = filterStudyTerms($('termQuery').value, $('termCategory').value);
  const start = append ? $('termResults').childElementCount : 0;
  const rows = results.slice(start, visible).map((term) => {
    const row = document.createElement('div');
    row.className = 'study-term';
    const name = document.createElement('dt');
    name.textContent = term.rom;
    const japanese = document.createElement('small');
    const script = document.createElement('span');
    script.lang = 'ja';
    script.textContent = term.kanji + ' · ' + term.kana;
    japanese.append(script, ' · Lê-se: ' + phon(term.kana));
    name.append(japanese);
    const definition = document.createElement('dd');
    definition.textContent = term.meaning;
    const category = document.createElement('span');
    category.className = 'term-category';
    category.textContent = TERM_CATEGORIES[term.category];
    definition.append(category);
    row.append(name, definition);
    return row;
  });
  if (append) $('termResults').append(...rows);
  else $('termResults').replaceChildren(...rows);
  const shown = Math.min(visible, results.length);
  $('termCount').textContent = results.length
    ? `A mostrar ${shown} de ${results.length} termos (${STUDY_GLOSSARY.length} na biblioteca).`
    : 'Nenhum termo encontrado. Experimenta outra palavra ou escolhe todas as categorias.';
  $('moreTerms').hidden = shown >= results.length;
}
function resetTerms() {
  visible = pageSize;
  renderTerms();
}
$('termSearch').addEventListener('submit', (event) => event.preventDefault());
$('termQuery').addEventListener('input', resetTerms);
$('termCategory').addEventListener('change', resetTerms);
$('moreTerms').addEventListener('click', () => {
  visible += pageSize;
  renderTerms(true);
});
$('practiceCount').textContent = String(PRACTICE_VIDEOS.length);
function renderPractice() {
  $('practiceResults').replaceChildren();
  for (const [key, name] of Object.entries(PRACTICE_CATEGORIES)) {
    if ($('practiceCategory').value && $('practiceCategory').value !== key) continue;
    const heading = document.createElement('h3');
    heading.textContent = name;
    const list = document.createElement('div');
    list.className = 'video-links';
    for (const video of PRACTICE_VIDEOS.filter((video) => video.category === key)) {
      const item = document.createElement('div');
      renderVideos(item, [video]);
      if (video.durationSeconds || video.terms?.length) {
        const related = document.createElement('div');
        related.className = 'practice-related';
        if (video.durationSeconds) {
          const duration = document.createElement('span');
          duration.textContent = `${Math.floor(video.durationSeconds / 60)} min ${Math.round(video.durationSeconds % 60)} s`;
          related.append(duration);
        }
        if (video.level) {
          const level = document.createElement('span');
          level.textContent = video.level;
          related.append(level);
        }
        for (const term of video.terms || []) {
          const link = document.createElement('a');
          link.href = './library.html?term=' + encodeURIComponent(term) + '#termos';
          link.textContent = term;
          related.append(link);
        }
        item.append(related);
      }
      list.append(item);
    }
    $('practiceResults').append(heading, list);
  }
}
$('practiceCategory').addEventListener('change', renderPractice);
const query = new URLSearchParams(location.search);
if (query.get('term')) $('termQuery').value = query.get('term');
renderTerms();
renderPractice();

function renderStudyKata(id, { navigate = false } = {}) {
  const kata = studyKataById(id);
  $('studyKataTitle').textContent = kata?.name || 'Escolhe um kata';
  const content = $('studyKataContent');
  content.replaceChildren();
  if (kata) {
    const japanese = document.createElement('span');
    japanese.lang = 'ja';
    japanese.textContent = kata.kanji + ' · ' + kata.kana;
    const reading = document.createElement('p');
    reading.className = 'library-note';
    reading.textContent = 'Lê-se: ' + phon(kata.kana);
    const status = document.createElement('span');
    status.className = 'kata-capability';
    status.dataset.animated = String(kata.animated);
    status.textContent = kata.animated
      ? 'Animação 3D e referências'
      : 'Referências · sem animação 3D';
    content.append(japanese, reading, status);
    const description = document.createElement('p');
    description.textContent = kata.animated
      ? 'Estuda este kata na animação 3D ou consulta a demonstração em vídeo.'
      : 'Estuda este kata através da demonstração em vídeo. Ainda não existe uma animação 3D deste kata na Embusen.';
    content.append(description);
    if (kata.animated) {
      const animate = document.createElement('a');
      animate.href = './index.html?kata=' + encodeURIComponent(kata.id);
      animate.className = 'kata-study-action';
      animate.textContent = 'Abrir ' + kata.name + ' em 3D';
      content.append(animate);
    }
    const videos = document.createElement('div');
    videos.className = 'video-links';
    renderVideos(videos, kata.videos);
    content.append(videos);
    const choose = document.createElement('a');
    choose.href = '#studyKataCatalog';
    choose.className = 'kata-study-action';
    choose.textContent = 'Escolher outro kata';
    content.append(choose);
  } else {
    const message = document.createElement('p');
    message.textContent = 'Não foi encontrado esse kata. Escolhe um dos kata da lista.';
    content.append(message);
  }
  renderKataChooser($('studyKataCatalog'), {
    selectedId: kata?.id,
    onSelectStudy: (next) => renderStudyKata(next.id, { navigate: true }),
  });
  if (navigate) {
    const next = new URL(kataStudyHref(id), location.href);
    if (location.href !== next.href) history.pushState(null, '', next.href);
    $('studyKataTitle').focus({ preventScroll: true });
    $('studyKataDetail').scrollIntoView({ block: 'start' });
  }
}
renderStudyKata(query.has('kata') ? query.get('kata') : KATA_LIBRARY[0].id);
if (query.has('kata'))
  requestAnimationFrame(() => $('studyKataDetail').scrollIntoView({ block: 'start' }));
window.addEventListener('popstate', () => {
  const current = new URLSearchParams(location.search);
  renderStudyKata(current.has('kata') ? current.get('kata') : KATA_LIBRARY[0].id);
});
if ('serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
