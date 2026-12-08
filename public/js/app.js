import { handlePlaybackKey } from './playback-keys.js';
import { renderVideoLinks } from './data/videos.js';
import { initSceneControls, paintPlayButton } from './scene-controls.js';
import { add } from './core/math.js';
import { mirror } from './core/poses.js';
import { solve, strikePoint } from './core/kinematics.js';
import { LV, getSeq } from './core/techniques.js';
import { evalSeq } from './core/animation.js';
import { KATA_CATALOG, kataById } from './data/kata-catalog.js';
import { GLOSS, CATS, TECHS, SIDE } from './data/techniques.js';
import { COUNT_ROM } from './data/kata.js';
import { phon } from './pronunciation.js';

import { createScene } from './scene/index.js';
import { createKataPlayback, crossedKiai } from './core/kata-playback.js';
import { openingBowAngle, applyOpeningBow, openingCuesBetween } from './core/kata-opening.js';
import { createPronunciationAudio } from './pronunciation-audio.js';
let selectedKata = KATA_CATALOG[0];
let KATA = selectedKata.model,
  KATA_INFO = selectedKata.info;
let kataPlayback = createKataPlayback(KATA.steps);
const lastKataStep = () => KATA_INFO.length - 1;
/* ================= state ================= */
const $ = (id) => document.getElementById(id);
const state = {
  cat: 'te',
  id: 'gyaku',
  lv: 'chudan',
  side: 'migi',
  speed: 0.8,
  playing: false,
  term: null,
  mode: 'kihon',
  kVoice: false,
  env: 'dojo',
  character: 'legacy',
  orbitSpeed: 1,
};
let FR = [],
  STRIKE = null,
  HIKITE = null,
  TARGET = null,
  clock = 0;

function tech() {
  return TECHS.find((t) => t.id === state.id);
}
function build() {
  const t = tech();
  let fr = getSeq(t.id, t.cat, state.lv);
  let strike = t.strike || null,
    hik = t.hikite || null;
  if (t.cat === 'dachi') strike = null;
  if (t.base && state.side !== t.base) {
    fr = fr.map((f) => ({ ...f, p: mirror(f.p) }));
    const sw = (k) => (k ? k.replace(/^R/, 'x').replace(/^L/, 'R').replace(/^x/, 'L') : k);
    strike = sw(strike);
    hik = sw(hik);
  }
  FR = fr;
  STRIKE = strike;
  HIKITE = hik;
  const k = fr.find((f) => f.kime);
  TARGET = strike && k ? strikePoint(solve(k.p), strike, t.footSurface) : null;
  clock = 0;
  paintHighlights();
}

const {
  cam,
  draw,
  drawTarget,
  render,
  updateCamera,
  toggleAutoRotate,
  setKataMode,
  setKataPath,
  animateCamTo,
  syncRot,
  applyTheme,
  paintHighlights,
  paintMarkers,
  setEnv,
  setCharacterModel,
} = createScene({
  THREE: window.THREE,
  state,
  getRoles: () => ({ strike: STRIKE, hikite: HIKITE }),
});

/* ================= loop ================= */
let last = performance.now(),
  lastIdx = -1,
  pulse = 0;
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const previousClock = clock;
  if (state.mode === 'kata') {
    const wasPlaying = state.playing;
    clock = kataPlayback.update(dt, state.speed);
    state.playing = kataPlayback.playback.playing;
    if (wasPlaying !== state.playing) updKPlay();
    updateKataNavigation();
  } else if (state.playing) clock += dt * state.speed;
  updateCamera(dt);
  const r = evalSeq(FR, clock);
  const solved = solve(r.pose);
  const J =
    state.mode === 'kata' ? applyOpeningBow(solved, openingBowAngle(KATA.opening, clock)) : solved;
  draw(J, dt);
  const fx = state.mode === 'kata' ? J.pel[0] : 0,
    fz = state.mode === 'kata' ? J.pel[2] : 0,
    fk = Math.min(1, dt * 3);
  cam.tx += (fx - cam.tx) * fk;
  cam.tz += (fz - cam.tz) * fk;
  if (state.mode === 'kata') {
    const k = kAt(clock);
    if (k !== kStep) {
      kStep = k;
      onStep(true);
    }
    // The frame index changes at the START of a strike, before its kime.
    // Trigger once when forward playback crosses the actual impact timestamp.
    if (crossedKiai(KATA.frames, previousClock, clock)) showKiai();
    for (const cue of openingCuesBetween(KATA.opening, previousClock, clock)) {
      $('stageName').textContent = cue.label;
      speak(cue.text, 0.85, [$('stageSay'), $('kataSay')]);
    }
  }
  if (r.idx !== lastIdx) {
    lastIdx = r.idx;
    if (r.kime && !r.moving) pulse = 1;
  }
  pulse = Math.max(0, pulse - dt * 2.5);
  const ph = $('phase');
  ph.classList.toggle('kime', r.kime && !r.moving);
  $('phaseTxt').textContent =
    state.mode === 'kata' ? KATA_INFO[kStep].num + ' · ' + r.label : r.label;
  drawTarget(TARGET, pulse, reduce);
  render();
  requestAnimationFrame(loop);
}

/* ================= UI ================= */
function techName(t) {
  const parts = [],
    kj = [],
    kana = [];
  if (t.base) {
    parts.push(SIDE[state.side].rom);
    kj.push(SIDE[state.side].kj);
    kana.push(SIDE[state.side].kana);
  }
  if (t.levels.length > 1) {
    const l = LV[state.lv];
    parts.push(l.rom.toLowerCase());
    kj.push(l.kj);
    kana.push(l.kana);
  }
  const nm = [...parts, t.rom].join(' ');
  return {
    nm: nm.charAt(0).toUpperCase() + nm.slice(1),
    kj: kj.join('') + t.kj,
    kana: [...kana, t.kana].join(' '),
  };
}
function renderTabs() {
  $('tabs').innerHTML = '';
  CATS.forEach(([id, jp, pt]) => {
    const b = document.createElement('button');
    b.className = 'tab';
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(state.cat === id));
    b.innerHTML = `<b>${jp}</b><small>${pt}</small>`;
    b.setAttribute('aria-controls', 'list');
    b.onclick = () => {
      state.cat = id;
      const first = TECHS.find((t) => t.cat === id);
      select(first.id);
    };
    $('tabs').appendChild(b);
  });
}
function renderList() {
  const list = $('list');
  list.replaceChildren();
  TECHS.filter((t) => t.cat === state.cat).forEach((t) => {
    const button = document.createElement('button');
    button.className = 'tech' + (t.id === state.id ? ' on' : '');
    button.setAttribute('aria-pressed', String(t.id === state.id));
    button.innerHTML = `<span>${t.rom}</span><em lang="ja">${t.kj}</em>`;
    button.onclick = () => select(t.id, true);
    list.append(button);
  });
}
function renderOpts() {
  const t = tech();
  $('lvSeg').innerHTML = '';
  ['jodan', 'chudan', 'gedan'].forEach((k) => {
    const b = document.createElement('button');
    const l = LV[k];
    b.innerHTML = `${l.rom}<small>${k === 'jodan' ? 'cara' : k === 'chudan' ? 'tronco' : 'baixo'}</small>`;
    const ok = t.levels.includes(k);
    b.disabled = !ok;
    b.setAttribute('aria-pressed', String(ok && state.lv === k));
    b.onclick = () => {
      state.lv = k;
      build();
      renderAll();
    };
    $('lvSeg').appendChild(b);
  });
  document.querySelectorAll('#sideSeg button').forEach((b) => {
    b.disabled = !t.base;
    b.setAttribute('aria-pressed', String(!!t.base && state.side === b.dataset.side));
  });
}
function renderInfo() {
  const t = tech(),
    n = techName(t);
  $('tategaki').textContent = n.kj;
  $('nm').textContent = n.nm;
  $('kj').textContent = n.kj;
  $('kn').textContent = n.kana;
  $('ph').textContent = phon(n.kana);
  $('stageName').textContent = n.nm;
  $('ds').textContent = t.ds;
  renderVideoLinks($('techVideos'), t.id);
  if (t.levels.length) {
    const l = LV[state.lv];
    $('alvo').innerHTML = `Alvo: <b>${l.rom} (${l.kj})</b>, ${l.pt}.`;
    $('alvo').classList.remove('hidden');
  } else $('alvo').classList.add('hidden');
  $('pts').innerHTML = t.pts.map((p) => `<li>${p}</li>`).join('');
  $('terms').innerHTML = '';
  const terms = [...new Set([...(t.base ? [state.side] : []), ...t.terms])];
  terms.forEach((k) => {
    const g = GLOSS[k];
    if (!g) return;
    const b = document.createElement('button');
    b.className = 'term';
    b.textContent =
      k === 'koshi'
        ? 'koshi'
        : k === 'hikiashi'
          ? 'hiki-ashi'
          : k === 'osae'
            ? 'osae-uke'
            : k === 'shomen'
              ? 'shōmen'
              : k === 'jodan'
                ? 'jōdan'
                : k === 'chudan'
                  ? 'chūdan'
                  : k === 'shuto'
                    ? 'shutō'
                    : k === 'sokuto'
                      ? 'sokutō'
                      : k === 'yoi'
                        ? 'yōi'
                        : k;
    const kanji = document.createElement('span');
    kanji.lang = 'ja';
    kanji.textContent = g[0];
    b.append(' ', kanji);
    b.setAttribute('aria-pressed', String(state.term === k));
    b.onclick = () => {
      state.term = state.term === k ? null : k;
      renderInfo();
      if (state.term) speak(g[1]);
    };
    $('terms').appendChild(b);
  });
  if (state.term && GLOSS[state.term]) {
    const g = GLOSS[state.term];
    $('def').innerHTML = `<b>${g[0]}</b> (${g[1]}) ${g[2]}`;
    $('def').classList.remove('hidden');
  } else $('def').classList.add('hidden');
}
function renderAll() {
  renderTabs();
  renderList();
  renderOpts();
  renderInfo();
}
function select(id, fromClick) {
  const t = TECHS.find((x) => x.id === id);
  state.id = id;
  state.cat = t.cat;
  state.term = null;
  if (t.levels.length && !t.levels.includes(state.lv)) state.lv = t.def;
  if (t.levels.length && t.def && state.lv !== t.def && !t.levels.includes(state.lv))
    state.lv = t.def;
  if (t.base && !state.sideTouched) state.side = t.base;
  build();
  renderAll();
  if (fromClick && state.autoSay) sayCurrent();
}
/* ---- pronunciation ---- */
let talkingEls = [];
const pronunciation = createPronunciationAudio({
  onStatus: (message) => {
    for (const id of ['vhint', 'kataVoiceHint']) {
      const hint = $(id);
      hint.textContent = message;
      hint.classList.toggle('hidden', !message);
    }
  },
  onSpeaking: (talking) =>
    talkingEls.forEach((element) => element.classList.toggle('talking', talking)),
});
function speak(text, rate = 0.85, elements = []) {
  pronunciation.cancel();
  talkingEls = elements.filter(Boolean);
  pronunciation.speak(text, rate);
}
const sayCurrent = (rate = 0.85, extra) =>
  speak(techName(tech()).kana, rate, [$('sayBtn'), $('stageSay'), extra]);

$('sayBtn').onclick = () => sayCurrent();
$('slowBtn').onclick = () => sayCurrent(0.5, $('slowBtn'));
$('stageSay').onclick = () => (state.mode === 'kata' ? kSpeak(kStep) : sayCurrent());
$('autoSay').onclick = () => {
  state.autoSay = !state.autoSay;
  $('autoSay').setAttribute('aria-pressed', String(state.autoSay));
};
document.querySelectorAll('#sideSeg button').forEach(
  (b) =>
    (b.onclick = () => {
      state.side = b.dataset.side;
      state.sideTouched = true;
      build();
      renderAll();
    }),
);
$('spd').oninput = (e) => {
  state.speed = +e.target.value;
  $('spdOut').textContent = state.speed.toFixed(2).replace(/0$/, '').replace('.', ',') + '×';
};
$('playBtn').onclick = () => {
  if (state.mode === 'kata') return kPlay();
  state.playing = !state.playing;
  paintPlayButton(state.playing);
  if (state.playing) sayCurrent();
  else pronunciation.cancel();
};
$('rndBtn').onclick = () => {
  const pool = TECHS.filter((t) => t.id !== state.id);
  const t = pool[Math.floor(Math.random() * pool.length)];
  if (t.levels.length) state.lv = t.levels[Math.floor(Math.random() * t.levels.length)];
  if (t.base) {
    state.side = Math.random() < 0.5 ? 'hidari' : 'migi';
    state.sideTouched = true;
  }
  state.id = t.id;
  state.cat = t.cat;
  state.term = null;
  build();
  renderAll();
  if (state.autoSay) sayCurrent();
};
document
  .querySelectorAll('.vbtn[data-az]')
  .forEach((b) => (b.onclick = () => animateCamTo(+b.dataset.az, +b.dataset.el)));
$('autoRot').onclick = toggleAutoRotate;
$('orbitSpeed').oninput = (e) => {
  state.orbitSpeed = +e.target.value;
  $('orbitSpeedOut').textContent = state.orbitSpeed.toLocaleString('pt-PT') + '×';
};

window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
new MutationObserver(applyTheme).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ['data-theme'],
});

/* ================= kata UI ================= */
let kStep = 0;
const kAt = (t) => {
  t = Math.max(0, Math.min(KATA.steps.at(-1).tA, t));
  let k = 0;
  KATA.steps.forEach((st, i) => {
    if (st.tB <= t + 1e-6) k = i;
  });
  return k;
};
function countRom(n) {
  return n <= 21 ? COUNT_ROM[n] : 'ni-jū-' + COUNT_ROM[n - 20];
}
function countKana(n) {
  const units = ['', 'いち', 'に', 'さん', 'し', 'ご', 'ろく', 'しち', 'はち', 'く'];
  return n < 10 ? units[n] : (n < 20 ? 'じゅう' : 'にじゅう') + units[n % 10];
}
function kSpeak(k, extra) {
  const i = KATA_INFO[k];
  speak(
    !state.kVoice || k === 0 || k === lastKataStep() ? i.kana : countKana(k) + '、' + i.kana,
    0.85,
    [$('scSay'), $('stageSay'), extra],
  );
}
function onStep(auto) {
  const i = KATA_INFO[kStep];
  $('kNum').textContent = Math.min(kStep, selectedKata.info.length - 2);
  $('scNum').innerHTML =
    (kStep > 0 && kStep < lastKataStep()
      ? `Movimento ${kStep} · <span style="text-transform:none">${countRom(kStep)}</span>`
      : i.num) + (i.kiai ? '<span class="kiaib">Kiai</span>' : '');
  $('scName').textContent = i.rom;
  $('scKj').textContent = i.kj;
  $('scKana').textContent = i.kana;
  $('scPh').textContent = phon(i.kana);
  $('scSt').textContent = i.st;
  $('scDir').textContent = i.dir;
  $('scHow').textContent = i.how;
  $('scPts').innerHTML = i.pts.map((p) => `<li>${p}</li>`).join('');
  const terms =
    kStep === 0 || kStep === lastKataStep()
      ? ['rei', 'yoi', 'dachi']
      : [
          ...(i.rom.startsWith('Hidari') ? ['hidari'] : ['migi']),
          'dachi',
          'hikite',
          'hanmi',
          'kime',
          ...(i.rom.includes('zuki') ? ['zuki'] : ['uke']),
          ...(i.rom.includes('shutō') ? ['shuto'] : []),
        ];
  $('kataVocabulary').innerHTML = terms
    .map((key) => {
      const [kanji, kana, meaning] = GLOSS[key];
      return `<dt>${key === 'yoi' ? 'Yōi' : key} <span lang="ja">${kanji} · ${kana}</span></dt><dd>${meaning}</dd>`;
    })
    .join('');
  $('stageName').textContent = (kStep > 0 && kStep < lastKataStep() ? kStep + '. ' : '') + i.rom;
  STRIKE = i.strike;
  HIKITE = i.hikite;
  paintHighlights();
  paintMarkers(kStep);
  const list = $('stepList');
  list.querySelectorAll('li').forEach((li, j) => {
    li.classList.toggle('on', j === kStep);
    li.querySelector('button').setAttribute('aria-current', j === kStep ? 'step' : 'false');
  });
  const li = list.children[kStep];
  if (li) {
    const top = li.offsetTop - list.clientHeight / 2 + li.clientHeight / 2;
    list.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
  }
  updateKataNavigation();
  if (auto && state.kVoice && state.playing) kSpeak(kStep);
}
let kiaiT = 0;
function showKiai() {
  const e = $('kiaiFx');
  e.classList.add('on');
  pronunciation.playKiai();
  clearTimeout(kiaiT);
  kiaiT = setTimeout(() => e.classList.remove('on'), 1000);
}
function updKPlay() {
  paintPlayButton(state.playing);
}
function updateKataNavigation() {
  const time = kataPlayback.playback.target ?? clock;
  $('kPrev').disabled = time <= 1e-5;
  $('kNext').disabled = time >= KATA.steps.at(-1).tA - 1e-5;
}
function kGo(k) {
  const destination = kataPlayback.go(k);
  state.playing = false;
  pronunciation.cancel();
  updKPlay();
  updateKataNavigation();
  if (destination !== 0 || clock >= KATA.opening.end) kSpeak(destination);
}
function kNext() {
  const destination = kataPlayback.step(1);
  state.playing = false;
  updKPlay();
  updateKataNavigation();
  if (destination !== 0 || clock >= KATA.opening.end) kSpeak(destination);
}
function kPrev() {
  const destination = kataPlayback.step(-1);
  state.playing = false;
  updKPlay();
  updateKataNavigation();
  if (destination !== 0 || clock >= KATA.opening.end) kSpeak(destination);
}
function kPlay() {
  if (kataPlayback.playback.playing) {
    kataPlayback.pause();
    pronunciation.cancel();
  } else {
    kataPlayback.play();
    clock = kataPlayback.playback.time;
    if (clock >= KATA.opening.end) kSpeak(kAt(clock));
    else {
      const cue = KATA.opening.cues.findLast((cue) => cue.time <= clock);
      if (cue) speak(cue.text, 0.85, [$('stageSay'), $('kataSay')]);
    }
  }
  state.playing = kataPlayback.playback.playing;
  updKPlay();
  updateKataNavigation();
}
function renderKataList() {
  $('stepList').innerHTML = KATA_INFO.map(
    (i, k) =>
      `<li><button data-k="${k}"><span class="n">${k === 0 ? '·' : k === lastKataStep() ? '·' : k}</span><span>${i.rom}${i.kiai ? '<span class="kb">KIAI</span>' : ''}</span><em>${i.kj}</em></button></li>`,
  ).join('');
  $('stepList')
    .querySelectorAll('button')
    .forEach(
      (b) =>
        (b.onclick = () => {
          kataPlayback.seek(+b.dataset.k);
          clock = kataPlayback.playback.time;
          kStep = +b.dataset.k;
          state.playing = false;
          lastIdx = -1;
          pronunciation.cancel();
          onStep(false);
          updKPlay();
        }),
    );
}
function setMode(m) {
  state.mode = m;
  document.body.dataset.mode = m;
  frameMovementPanel();
  paintKataSelection();
  document
    .querySelectorAll('[data-mode-trigger]')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modeTrigger === m)));
  pronunciation.cancel();
  kataPlayback.restart();
  if (m === 'kata') {
    FR = KATA.frames;
    TARGET = null;
    clock = 0;
    state.playing = false;
    kStep = -1;
    lastIdx = -1;
    setKataMode(true);
    $('tategaki').textContent = selectedKata.kanji;
    updKPlay();
  } else {
    setKataMode(false);
    state.playing = false;
    paintPlayButton(false);
    $('spd').value = state.speed;
    build();
    renderAll();
  }
  try {
    localStorage.setItem('kihon3d.mode', m);
  } catch (e) {}
}
document.querySelectorAll('[data-mode-trigger]').forEach((b) =>
  b.addEventListener('click', () => {
    if (state.mode !== b.dataset.modeTrigger) setMode(b.dataset.modeTrigger);
  }),
);
document
  .querySelectorAll('#envSeg button')
  .forEach((b) => (b.onclick = () => setEnv(b.dataset.env)));
document.querySelectorAll('#characterSeg button').forEach((button) => {
  button.onclick = () => setCharacterModel(button.dataset.character);
});
$('kPrev').onclick = kPrev;
$('kNext').onclick = kNext;
$('kRepeat').onclick = () => {
  const c = kAt(clock);
  if (c === 0) {
    kataPlayback.restart();
    clock = 0;
    kGo(0);
  } else {
    kataPlayback.playback.time = KATA.steps[c].tB;
    clock = kataPlayback.playback.time;
    kGo(c);
  }
};
$('kRestart').onclick = () => {
  kataPlayback.restart();
  clock = 0;
  state.playing = false;
  pronunciation.cancel();
  kStep = -1;
  updKPlay();
  updateKataNavigation();
};
$('kVoice').onclick = () => {
  state.kVoice = !state.kVoice;
  $('kVoice').setAttribute('aria-pressed', String(state.kVoice));
};
$('kataSay').onclick = () => speak(selectedKata.kana, 0.85, [$('kataSay')]);
$('scSay').onclick = () => kSpeak(kStep);
document.addEventListener('keydown', (event) => {
  handlePlaybackKey(event, {
    mode: state.mode,
    toggle: () => $('playBtn').click(),
    previous: kPrev,
    next: kNext,
  });
});
function paintKataSelection() {
  document.querySelectorAll('[data-kata]').forEach((button) => {
    button.setAttribute(
      'aria-pressed',
      String(state.mode === 'kata' && button.dataset.kata === selectedKata.id),
    );
  });
}
function renderKataCatalog() {
  const list = $('kataCatalog');
  list.replaceChildren();
  for (const kata of KATA_CATALOG) {
    const button = document.createElement('button');
    button.className = 'tech';
    button.dataset.kata = kata.id;
    button.innerHTML = `<span>${kata.name}</span><em lang="ja">${kata.kanji}</em><small>${kata.info.length - 2} movimentos · ${kata.kiai.length} kiai</small>`;
    button.onclick = () => selectKata(kata.id, true);
    list.append(button);
  }
  paintKataSelection();
}
function selectKata(id, open = false) {
  const next = kataById(id);
  if (next !== selectedKata) {
    kataPlayback.pause();
    pronunciation.cancel();
    clearTimeout(kiaiT);
    $('kiaiFx').classList.remove('on');
    selectedKata = next;
    KATA = next.model;
    KATA_INFO = next.info;
    kataPlayback = createKataPlayback(KATA.steps);
    clock = 0;
    kStep = 0;
    state.playing = false;
    lastIdx = -1;
    setKataPath(KATA);
    renderKataList();
  }
  $('kataTitle').textContent = next.name;
  $('kataKanji').textContent = next.kanji;
  $('kataKana').textContent = next.kana + ' · Lê-se: ' + phon(next.kana);
  $('kataMeta').textContent =
    `${next.summary} ${next.info.length - 2} movimentos · ${next.kiai.length} kiai.`;
  $('kataMovementsTitle').textContent = next.name;
  $('stepList').setAttribute('aria-label', 'Movimentos de ' + next.name);
  $('kTotal').textContent = '/ ' + (next.info.length - 2);
  renderVideoLinks($('kataVideos'), next.id);
  if (open) {
    if (state.mode !== 'kata') setMode('kata');
    $('kataMovements').hidden = false;
    frameMovementPanel();
    document.querySelector('[data-tray="kataTray"]').setAttribute('aria-expanded', 'false');
    $('kataTray').hidden = true;
    kStep = kAt(clock);
    FR = KATA.frames;
    $('tategaki').textContent = next.kanji;
    onStep(false);
    updKPlay();
    $('closeMovements').focus();
  }
  paintKataSelection();
  try {
    localStorage.setItem('kihon3d.kata', next.id);
  } catch {}
}
$('closeMovements').onclick = () => {
  $('kataMovements').hidden = true;
  frameMovementPanel();
  document.querySelector('[data-tray="kataTray"]').focus();
};

function frameMovementPanel() {
  const panel = $('kataMovements');
  state.sceneInset =
    state.mode === 'kata' && !panel.hidden ? panel.offsetLeft + panel.offsetWidth : 0;
}
new ResizeObserver(frameMovementPanel).observe($('stage'));

initSceneControls();
build();
renderAll();
renderKataList();
renderKataCatalog();
let savedEnv = 'dojo',
  savedMode = 'kihon',
  savedKata = 'heian-shodan';
try {
  savedEnv = localStorage.getItem('kihon3d.env') || 'dojo';
  savedMode = localStorage.getItem('kihon3d.mode') || 'kihon';
  savedKata = localStorage.getItem('kihon3d.kata') || 'heian-shodan';
} catch (e) {}
selectKata(savedKata);
setCharacterModel('legacy');
setEnv(savedEnv);
applyTheme();
setMode(savedMode === 'kata' ? 'kata' : 'kihon');
if (state.mode === 'kata') kataPlayback.play();
state.playing = true;
updKPlay();
syncRot();
requestAnimationFrame(loop);
