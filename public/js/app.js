import { createPlaybackDriver } from './playback-driver.js';
import { createKataAudio } from './kata-audio.js';
import { kihonName, kataName } from './technique-names.js';
import { constrainJoints } from './core/joint-limits.js';
import { initWalkthrough } from './walkthrough.js';
import { handlePlaybackKey } from './playback-keys.js';
import { initMenuKeyboard } from './menu-keys.js';
import { renderKataFlyout } from './kata-chooser.js';
import { renderVideoLinks } from './data/videos.js';
import { initKataReferences } from './kata-references.js';
import { initSceneControls, paintPlayButton } from './scene-controls.js';
import { initDojoPanel } from './dojo-panel.js';
import { initKataDetail } from './kata-detail.js';
import { add } from './core/math.js';
import { mirror } from './core/poses.js';
import { solve, strikePoint } from './core/kinematics.js';
import { LV, getSeq } from './core/techniques.js';
import { evalSeq } from './core/animation.js';
import { KATA_CATALOG, kataById } from './data/kata-catalog.js';
import { initPanelTooltips, setGlossaryText, setKeyPoints } from './panel-tooltips.js';
import { CATS, TECHS } from './data/techniques.js';
import { COUNT_ROM, kataCountKana } from './data/kata.js';
import { phon } from './pronunciation.js';

import { createScene } from './scene/index.js';
import { createKataPlayback, crossedKiai } from './core/kata-playback.js';
import { openingBowAngle, applyOpeningBow, openingCuesBetween } from './core/kata-opening.js';
import { createAmbience } from './ambience.js';
import { createPronunciationAudio } from './pronunciation-audio.js';
import { createStageCallout } from './stage-callout.js';
let selectedKata = KATA_CATALOG[0];
let KATA = selectedKata.model,
  KATA_INFO = selectedKata.info;
let kataPlayback = createKataPlayback(KATA.steps);
const lastKataStep = () => KATA_INFO.length - 1;
/* ================= state ================= */
const $ = (id) => document.getElementById(id);
const stageCallout = createStageCallout($('kiaiFx'));
const closePanelTooltip = initPanelTooltips($('detailPanel'), (kana) => speak(kana));
const dojoPanel = initDojoPanel({ closeTooltip: closePanelTooltip });
const kataDetail = initKataDetail({
  closeTooltip: closePanelTooltip,
  onClose: () => {
    $('kataMovements').hidden = state.mode !== 'kata';
    paintKataSelection();
  },
});
const kataReferences = initKataReferences({
  getContext: () => ({
    kataId: selectedKata.id,
    kataName: selectedKata.name,
    step: kStep,
    count: selectedKata.info.length - 2,
    active: state.mode === 'kata',
  }),
});
const state = {
  cat: 'te',
  id: 'gyaku',
  lv: 'chudan',
  side: 'migi',
  speed: 0.8,
  playing: false,
  mode: 'kihon',
  env: 'dojo',
  character: 'legacy',
  orbitSpeed: 1,
  showTarget: true,
  sceneryMotion: true,
};
let guideActive = false;
try {
  state.sceneryMotion = localStorage.getItem('kihon3d.sceneryMotion') !== 'false';
  state.showTarget = localStorage.getItem('kihon3d.showTarget') !== 'false';
} catch {}
$('showTarget').checked = state.showTarget;
$('showTarget').addEventListener('change', (event) => {
  state.showTarget = event.target.checked;
  try {
    localStorage.setItem('kihon3d.showTarget', String(state.showTarget));
  } catch {}
});
const motionSetting = window.matchMedia('(prefers-reduced-motion: reduce)');
function syncSceneryMotion() {
  $('sceneryMotion').disabled = motionSetting.matches;
  $('sceneryMotion').checked = state.sceneryMotion && !motionSetting.matches;
}
motionSetting.addEventListener('change', syncSceneryMotion);
syncSceneryMotion();
$('sceneryMotion').addEventListener('change', (event) => {
  state.sceneryMotion = event.target.checked;
  try {
    localStorage.setItem('kihon3d.sceneryMotion', String(state.sceneryMotion));
  } catch {}
});
const pathToggles = [$('movementKataPath')];
let showKataPath = true;
try {
  showKataPath = localStorage.getItem('kihon3d.showKataPath') !== 'false';
} catch {}
for (const toggle of pathToggles) {
  toggle.checked = showKataPath;
  toggle.addEventListener('change', () => {
    showKataPath = toggle.checked;
    for (const control of pathToggles) control.checked = showKataPath;
    setKataMode(state.mode === 'kata', showKataPath);
    try {
      localStorage.setItem('kihon3d.showKataPath', String(showKataPath));
    } catch {}
  });
}
const nameOptions = { side: false, height: false };
for (const [option, id] of [
  ['side', 'includeSide'],
  ['height', 'includeHeight'],
]) {
  try {
    nameOptions[option] = localStorage.getItem('kihon3d.name.' + option) === 'true';
  } catch {}
  $(id).checked = nameOptions[option];
}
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
  TARGET = strike && k ? strikePoint(constrainJoints(solve(k.p)), strike, t.footSurface) : null;
  clock = 0;
  paintHighlights();
}

const {
  cam,
  draw,
  drawTarget,
  isCameraMoving,
  render,
  updateCamera,
  toggleAutoRotate,
  resetCamera,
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
  onSelectTopic: (id) => {
    kataDetail.close();
    dojoPanel.show(id);
  },
});

/* ================= loop ================= */
let lastIdx = -1,
  pulse = 0;
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function advancePlayback(dt) {
  const previousClock = clock;
  if (state.mode === 'kata') {
    const wasPlaying = state.playing;
    clock = kataPlayback.update(dt, state.speed);
    state.playing = kataPlayback.playback.playing;
    if (wasPlaying !== state.playing) updKPlay();
    updateKataNavigation();
  } else if (state.playing) clock += dt * state.speed;
  syncAmbience();
  syncKataAudio();
  if (state.mode !== 'kata') return;
  const k = kAt(clock);
  if (k !== kStep) {
    kStep = k;
    onStep();
    if (state.playing && k > 0) cueKataStep(k, true);
  }
  if (state.playing && crossedKiai(KATA.frames, previousClock, clock)) showKiai();
  for (const cue of openingCuesBetween(KATA.opening, previousClock, clock)) {
    if (state.playing) sayOpeningCue(cue);
  }
}
function renderFrame(dt) {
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
    const referenceStep = KATA.steps[kStep];
    kataReferences.tick(
      referenceStep
        ? (clock - referenceStep.tB) / Math.max(0.001, referenceStep.tA - referenceStep.tB)
        : 0,
    );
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
  drawTarget(
    state.mode === 'kihon' && !kataDetail.selectedId && state.showTarget ? TARGET : null,
    pulse,
    reduce,
  );
  render();
}

/* ================= UI ================= */
function techName(t) {
  return kihonName(t, state, nameOptions);
}
function kataStepName(k) {
  return kataName(KATA_INFO[k], nameOptions);
}

function renderTabs() {
  $('tabs').innerHTML = '';
  CATS.forEach(([id, jp, pt]) => {
    const b = document.createElement('button');
    b.className = 'tab';
    b.dataset.category = id;
    if (id === 'dachi') {
      b.setAttribute('aria-keyshortcuts', 'p');
      if ($('keyboardShortcuts').checked) b.dataset.shortcut = 'P';
    }
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(state.cat === id));
    b.innerHTML = `<b>${jp}</b><small>${pt}</small>`;
    b.setAttribute('aria-controls', 'list');
    b.onclick = () => {
      state.cat = id;
      renderTabs();
      renderList();
    };
    $('tabs').appendChild(b);
  });
}
function renderList() {
  const list = $('list');
  list.replaceChildren();
  TECHS.filter((t) => t.cat === state.cat).forEach((t) => {
    const button = document.createElement('button');
    const selected = state.mode === 'kihon' && t.id === state.id;
    button.className = 'tech' + (selected ? ' on' : '');
    button.setAttribute('aria-pressed', String(selected));
    button.innerHTML = `<span>${t.rom}</span><em lang="ja">${t.kj}</em>`;
    button.onclick = () => select(t.id);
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
    b.disabled = !ok || state.mode === 'kata';
    b.setAttribute('aria-pressed', String(ok && state.lv === k));
    b.onclick = () => {
      state.lv = k;
      build();
      renderAll();
    };
    $('lvSeg').appendChild(b);
  });
  document.querySelectorAll('#sideSeg button').forEach((b) => {
    b.disabled = !t.base || state.mode === 'kata';
    b.setAttribute('aria-pressed', String(!!t.base && state.side === b.dataset.side));
  });
}
function renderInfo() {
  closePanelTooltip();
  const t = tech(),
    n = techName(t);
  $('tategaki').textContent = n.kj;
  $('nm').textContent = n.nm;
  $('kj').textContent = n.kj;
  $('techReading').dataset.reading = phon(n.kana);
  $('stageName').textContent = n.nm;
  setGlossaryText($('ds'), t.ds);
  renderVideoLinks($('techVideos'), t.id);
  if (t.levels.length) {
    const l = LV[state.lv];
    const level = document.createElement('b');
    setGlossaryText(level, l.rom);
    $('alvo').replaceChildren('Alvo: ', level, ', ' + l.pt + '.');
    $('alvo').classList.remove('hidden');
  } else $('alvo').classList.add('hidden');
  setKeyPoints($('pts'), t.pts);
}
function renderAll() {
  renderTabs();
  renderList();
  renderOpts();
  renderInfo();
}
function select(id) {
  kataDetail.close();
  dojoPanel.close();
  const t = TECHS.find((x) => x.id === id);
  state.id = id;
  state.cat = t.cat;
  if (t.levels.length && !t.levels.includes(state.lv)) state.lv = t.def;
  if (t.levels.length && t.def && state.lv !== t.def && !t.levels.includes(state.lv))
    state.lv = t.def;
  if (t.base && !state.sideTouched) state.side = t.base;
  if (state.mode !== 'kihon') setMode('kihon');
  else {
    build();
    renderAll();
  }
  state.playing = !guideActive;
  paintPlayButton(state.playing);
  sayCurrent(true);
}
/* ---- pronunciation ---- */
const ambience = createAmbience();
const ambienceSwitch = $('ambienceSound');
const voiceSwitch = $('techniqueVoice');
const countSwitch = $('kataCount');
const kiaiSwitch = $('kiaiSound');
let soundUnlocked = false;
let soundBlocked = false;
let automaticSpeech = false;
function syncAmbience() {
  ambience.update(state.env, ambienceSwitch.checked && soundUnlocked && state.playing);
}
function selectEnvironment(name) {
  dojoPanel.close();
  setEnv(name);
  syncAmbience();
}
for (const [control, initial] of [
  [ambienceSwitch, false],
  [voiceSwitch, true],
  [countSwitch, true],
  [kiaiSwitch, true],
]) {
  const key = 'kihon3d.' + control.id;
  control.checked = control === countSwitch ? voiceSwitch.checked : initial;
  try {
    const saved = localStorage.getItem(key);
    if (saved !== null) control.checked = saved === 'true';
  } catch {}
  control.addEventListener('change', () => {
    try {
      localStorage.setItem(key, String(control.checked));
    } catch {}
    if (control === ambienceSwitch) syncAmbience();
    else if (control === kiaiSwitch) {
      if (!control.checked) pronunciation.cancelKiai();
    } else if (!control.checked && automaticSpeech) pronunciation.cancelVoice();
    syncKataAudio();
  });
}
// Both menus control the same persisted audio channels, including keyboard changes.
for (const [id, control] of [
  ['movementKataCount', countSwitch],
  ['movementKiaiSound', kiaiSwitch],
]) {
  const toggle = $(id);
  toggle.checked = control.checked;
  control.addEventListener('change', () => {
    toggle.checked = control.checked;
  });
  toggle.addEventListener('change', () => {
    control.checked = toggle.checked;
    control.dispatchEvent(new Event('change', { bubbles: true }));
  });
}
function unlockSound(event) {
  if (event && !event.isTrusted) return;
  soundUnlocked = true;
  soundBlocked = false;
  for (const id of ['vhint', 'kataVoiceHint']) {
    $(id).textContent = '';
    $(id).classList.add('hidden');
  }
  kataAudio.unlock(true);
  syncAmbience();
}
document.addEventListener('click', unlockSound, true);
document.addEventListener('keydown', unlockSound, true);

let talkingEls = [];
const pronunciation = createPronunciationAudio({
  onStatus: (message) => {
    for (const id of ['vhint', 'kataVoiceHint']) {
      const hint = $(id);
      hint.textContent = message;
      hint.classList.toggle('hidden', !message);
    }
  },
  onAutoplayBlocked: () => {
    soundBlocked = true;
    soundUnlocked = false;
  },
  onPlaybackStarted: () => unlockSound(),
  onSpeaking: (talking) =>
    talkingEls.forEach((element) => element.classList.toggle('talking', talking)),
});
const kataAudio = createKataAudio({
  onSchedule: () => pronunciation.cancel(),
});
function syncKataAudio() {
  if (state.mode !== 'kata') {
    kataAudio.cancel();
    return;
  }
  kataAudio.update({
    kata: selectedKata,
    voice: pronunciationVoice,
    position: clock,
    speed: state.speed,
    playing: state.playing,
    enabled: soundUnlocked && !soundBlocked,
    count: countSwitch.checked,
    kiai: kiaiSwitch.checked,
    voiceVolume: Number($('voiceLevel').value) / 100,
    kiaiVolume: Number($('kiaiLevel').value) / 100,
  });
}
let pronunciationVoice = 'female';
try {
  if (localStorage.getItem('kihon3d.pronunciationVoice') === 'male') pronunciationVoice = 'male';
} catch {}
function applyPronunciationVoice() {
  pronunciation.setVoice(pronunciationVoice);
  pronunciation.preload(Array.from({ length: 27 }, (_, index) => kataCountKana(index + 1)));
  pronunciation.preload([selectedKata.kana], true);
  document.querySelectorAll('#pronunciationVoice button').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.voice === pronunciationVoice));
  });
}
applyPronunciationVoice();
document.querySelectorAll('#pronunciationVoice button').forEach((button) => {
  button.onclick = () => {
    pronunciationVoice = button.dataset.voice;
    applyPronunciationVoice();
    syncKataAudio();
    try {
      localStorage.setItem('kihon3d.pronunciationVoice', pronunciationVoice);
    } catch {}
    if (state.mode === 'kata' && kStep === 0) announceKata();
    else if (state.mode === 'kata') kSpeak(kStep);
    else sayCurrent();
  };
});
for (const [id, applyVolume] of [
  ['ambienceLevel', ambience.setVolume],
  ['voiceLevel', pronunciation.setVoiceVolume],
  ['kiaiLevel', pronunciation.setKiaiVolume],
]) {
  const slider = $(id);
  const output = $(id + 'Out');
  const key = 'kihon3d.' + id;
  try {
    const saved = localStorage.getItem(key);
    if (saved !== null && /^\d{1,3}$/.test(saved) && Number(saved) <= 100) slider.value = saved;
  } catch {}
  function updateLevel() {
    output.value = slider.value + '%';
    slider.setAttribute('aria-valuetext', output.value);
    applyVolume(slider.valueAsNumber / 100);
    syncKataAudio();
  }
  updateLevel();
  slider.addEventListener('input', updateLevel);
  slider.addEventListener('change', () => {
    try {
      localStorage.setItem(key, slider.value);
    } catch {}
  });
}
function speak(
  text,
  rate = 0.85,
  elements = [],
  automatic = false,
  remainingTime,
  announcement = false,
) {
  const enabled = state.mode === 'kata' ? countSwitch.checked : voiceSwitch.checked;
  if (automatic && (!enabled || soundBlocked || guideActive)) return;
  if (automatic && state.mode === 'kata' && kataAudio.active) {
    pronunciation.cancelVoice();
    return;
  }
  if (!automatic) kataAudio.interruptVoice();
  automaticSpeech = automatic;
  pronunciation.cancelVoice();
  talkingEls = elements.filter(Boolean);
  if (announcement) pronunciation.announce(text);
  else pronunciation.speak(text, rate, remainingTime);
}
function announceKata(automatic = false) {
  stageCallout.kata(selectedKata.kanji);
  speak(selectedKata.kana, 0.85, [$('stageSay'), $('kataReading')], automatic, undefined, true);
}
function sayOpeningCue(cue) {
  $('stageName').textContent = cue.label;
  if (cue.text === selectedKata.kana) announceKata(true);
  else speak(cue.text, 0.85, [$('stageSay'), $('kataReading')], true);
}
const sayCurrent = (automatic = false) =>
  speak(techName(tech()).kana, 0.85, [$('techReading'), $('stageSay')], automatic);

$('techReading').onclick = () => sayCurrent();
$('stageSay').onclick = () => {
  if (state.mode !== 'kata') return sayCurrent();
  const cue = KATA.opening.cues.findLast((cue) => cue.time <= clock);
  if (kStep === 0 && cue?.text === selectedKata.kana) announceKata();
  else kSpeak(kStep);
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
function setPlaybackSpeed(value) {
  state.speed = value;
  syncKataAudio();
  pronunciation.fitCue();
  $('spd').value = value;
  const label = value.toLocaleString('pt-PT', { maximumFractionDigits: 2 }) + '×';
  $('spdOut').textContent = label;
  $('speedValue').textContent = label;
  document.querySelectorAll('[data-speed]').forEach((button) => {
    button.setAttribute('aria-pressed', String(Number(button.dataset.speed) === value));
  });
}
$('spd').oninput = (event) => setPlaybackSpeed(Number(event.target.value));
document.querySelectorAll('[data-speed]').forEach((button) => {
  button.onclick = () => setPlaybackSpeed(Number(button.dataset.speed));
});
$('playBtn').onclick = () => {
  if (guideActive) return;
  kataDetail.close();
  if (state.mode === 'kata') return kPlay();
  state.playing = !state.playing;
  paintPlayButton(state.playing);
  if (!state.playing) pronunciation.cancel();
};
$('rndBtn').onclick = () => {
  const pool = TECHS.filter((t) => t.id !== state.id);
  const t = pool[Math.floor(Math.random() * pool.length)];
  if (t.levels.length) state.lv = t.levels[Math.floor(Math.random() * t.levels.length)];
  if (t.base) {
    state.side = Math.random() < 0.5 ? 'hidari' : 'migi';
    state.sideTouched = true;
  }
  select(t.id);
};
document
  .querySelectorAll('.vbtn[data-az]')
  .forEach((b) => (b.onclick = () => animateCamTo(+b.dataset.az, +b.dataset.el)));
$('autoRot').onclick = toggleAutoRotate;
$('resetCamera').onclick = resetCamera;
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
  if (n <= 21) return COUNT_ROM[n];
  return 'ni-jū-' + COUNT_ROM[n - 20];
}
function kSpeak(k) {
  speak(kataStepName(k).kana, 0.85, [$('stepReading'), $('stageSay')]);
}
function cueKataStep(k, timed = false) {
  const numbered = k > 0 && k < lastKataStep();
  const text = numbered ? kataCountKana(k) : kataStepName(k).kana;
  const step = KATA.steps[k];
  const nextCue =
    KATA_INFO[k].kiai && kiaiSwitch.checked ? step.tA : (KATA.steps[k + 1]?.tB ?? step.tA);
  const remainingTime = timed ? () => (nextCue - clock) / state.speed : undefined;
  speak(text, 0.85, [$('stepReading'), $('stageSay')], true, remainingTime);
}
function onStep() {
  void kataReferences.sync();
  closePanelTooltip();
  const i = KATA_INFO[kStep];
  const name = kataStepName(kStep);
  $('kNum').textContent = Math.min(kStep, selectedKata.info.length - 2);
  $('scNum').innerHTML =
    (kStep > 0 && kStep < lastKataStep()
      ? `Movimento ${kStep} · <span style="text-transform:none">${countRom(kStep)}</span>`
      : i.num) + (i.kiai ? '<span class="kiaib">Kiai</span>' : '');
  $('scName').textContent = name.nm;
  $('scKj').textContent = name.kj;
  $('stepReading').dataset.reading = phon(name.kana);
  setGlossaryText($('scSt'), i.st);
  setGlossaryText($('scDir'), i.dir);
  setGlossaryText($('scHow'), i.how);
  setKeyPoints($('scPts'), i.pts);
  $('stageName').textContent = (kStep > 0 && kStep < lastKataStep() ? kStep + '. ' : '') + name.nm;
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
}
function showKiai() {
  stageCallout.kiai();
  if (kiaiSwitch.checked && !soundBlocked && !kataAudio.active) {
    pronunciation.playKiai();
  }
}
function updKPlay() {
  paintPlayButton(state.playing);
  if (!state.playing) kataAudio.cancel();
  syncAmbience();
}
function updateKataNavigation() {
  const time = kataPlayback.playback.target ?? clock;
  $('kPrev').disabled = time <= 1e-5;
  $('kNext').disabled = time >= KATA.steps.at(-1).tA - 1e-5;
}
function kNext() {
  kataDetail.close();
  dojoPanel.close();
  const destination = kataPlayback.step(1);
  state.playing = false;
  updKPlay();
  updateKataNavigation();
  if (destination !== 0 || clock >= KATA.opening.end) cueKataStep(destination);
}
function kPrev() {
  kataDetail.close();
  dojoPanel.close();
  const destination = kataPlayback.step(-1);
  state.playing = false;
  updKPlay();
  updateKataNavigation();
  if (destination !== 0 || clock >= KATA.opening.end) cueKataStep(destination);
}
function kPlay() {
  if (guideActive) return;
  if (kataPlayback.playback.playing) {
    kataPlayback.pause();
    pronunciation.cancel();
  } else {
    kataPlayback.play();
    clock = kataPlayback.playback.time;
    if (clock < KATA.opening.end) {
      const cue = KATA.opening.cues.findLast((cue) => cue.time <= clock);
      if (cue) sayOpeningCue(cue);
    }
  }
  state.playing = kataPlayback.playback.playing;
  updKPlay();
  updateKataNavigation();
}
function renderKataList() {
  $('stepList').innerHTML = KATA_INFO.map(
    (i, k) =>
      `<li><button data-k="${k}"><span class="n">${k === 0 ? '·' : k === lastKataStep() ? '·' : k}</span><span>${kataStepName(k).nm}${i.kiai ? '<span class="kb">KIAI</span>' : ''}</span><em>${kataStepName(k).kj}</em></button></li>`,
  ).join('');
  $('stepList')
    .querySelectorAll('button')
    .forEach(
      (b) =>
        (b.onclick = () => {
          kataDetail.close();
          dojoPanel.close();
          kataPlayback.seek(+b.dataset.k);
          clock = kataPlayback.playback.time;
          kStep = +b.dataset.k;
          state.playing = false;
          lastIdx = -1;
          pronunciation.cancel();
          onStep();
          updKPlay();
        }),
    );
}
function setMode(m) {
  kataDetail.close();
  dojoPanel.close();
  stageCallout.clear();
  state.mode = m;
  document.body.dataset.mode = m;
  $('kataMovements').hidden = m !== 'kata';
  paintKataSelection();
  document
    .querySelectorAll('[data-mode-trigger]')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modeTrigger === m)));
  pronunciation.cancel();
  kataAudio.cancel();
  kataPlayback.restart();
  if (m === 'kata') {
    FR = KATA.frames;
    TARGET = null;
    clock = 0;
    state.playing = false;
    kStep = -1;
    lastIdx = -1;
    setKataMode(true, showKataPath);
    $('tategaki').textContent = selectedKata.kanji;
    renderList();
    renderOpts();
    updKPlay();
  } else {
    setKataMode(false);
    state.playing = false;
    paintPlayButton(false);
    $('spd').value = state.speed;
    build();
    renderAll();
  }
  void kataReferences.sync();
  try {
    localStorage.setItem('kihon3d.mode', m);
  } catch (e) {}
}
document
  .querySelectorAll('#envSeg button')
  .forEach((b) => (b.onclick = () => selectEnvironment(b.dataset.env)));
const localModels = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
if (localModels) {
  $('localModels').hidden = false;
  document.querySelectorAll('#characterSeg button').forEach((button) => {
    button.onclick = () => setCharacterModel(button.dataset.character);
  });
}
function updateNamePreview() {
  $('namePreview').textContent =
    'Exemplo: ' +
    kihonName(
      TECHS.find((technique) => technique.id === 'age_uke'),
      { side: 'hidari', lv: 'jodan' },
      nameOptions,
    ).nm;
}
for (const [option, id] of [
  ['side', 'includeSide'],
  ['height', 'includeHeight'],
]) {
  $(id).onchange = () => {
    nameOptions[option] = $(id).checked;
    try {
      localStorage.setItem('kihon3d.name.' + option, nameOptions[option]);
    } catch {}
    pronunciation.cancel();
    renderKataList();
    if (state.mode === 'kata') onStep();
    else renderInfo();
    updateNamePreview();
  };
}
updateNamePreview();
$('kPrev').onclick = kPrev;
$('kNext').onclick = kNext;
$('kataReading').onclick = () => announceKata();
$('stepReading').onclick = () => kSpeak(kStep);
document.addEventListener('keydown', (event) => {
  if (
    document.body.classList.contains('tour-active') &&
    !document.querySelector('.animation-controls.tour-target')
  )
    return;
  handlePlaybackKey(event, {
    mode: state.mode,
    toggle: () => $('playBtn').click(),
    previous: kPrev,
    next: kNext,
  });
});
function paintKataSelection() {
  const selectedId = kataDetail.selectedId || (state.mode === 'kata' ? selectedKata.id : null);
  document.querySelectorAll('[data-kata]').forEach((button) => {
    const active = button.dataset.kata === selectedId;
    button.setAttribute('aria-pressed', String(active));
  });
}
function renderKataCatalog() {
  renderKataFlyout($('kataCatalog'), $('kataSubmenu'), {
    animatedKata: KATA_CATALOG,
    selectedId: state.mode === 'kata' ? selectedKata.id : undefined,
    getSelectedId: () =>
      kataDetail.selectedId || (state.mode === 'kata' ? selectedKata.id : undefined),
    onSelectAnimated: (kata) => selectKata(kata.id, true),
    onOpenReference: (kata) => {
      kataPlayback.pause();
      state.playing = false;
      pronunciation.cancel();
      updKPlay();
      dojoPanel.close();
      stageCallout.clear();
      $('kataMovements').hidden = true;
      document.querySelector('[data-tray="kataTray"]').setAttribute('aria-expanded', 'false');
      $('kataTray').hidden = true;
      $('kataSubmenu').dispatchEvent(new Event('close'));
      kataDetail.show(kata);
      paintKataSelection();
    },
  });
  paintKataSelection();
}
function selectKata(id, open = false) {
  const next = kataById(id);
  if (next !== selectedKata) {
    kataPlayback.pause();
    pronunciation.cancel();
    stageCallout.clear();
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
  $('kataReading').dataset.reading = phon(next.kana);
  pronunciation.preload([next.kana], true);
  setGlossaryText(
    $('kataMeta'),
    `${next.summary} ${next.info.length - 2} movimentos · ${next.kiai.length} kiai.`,
  );
  $('kataMovementsTitle').textContent = next.name;
  $('stepList').setAttribute('aria-label', 'Movimentos de ' + next.name);
  $('kTotal').textContent = '/ ' + (next.info.length - 2);
  renderVideoLinks($('kataVideos'), next.id);
  if (open) {
    setMode('kata');
    document.querySelector('[data-tray="kataTray"]').setAttribute('aria-expanded', 'false');
    $('kataTray').hidden = true;
    $('kataSubmenu').dispatchEvent(new Event('close'));
    kStep = kAt(clock);
    FR = KATA.frames;
    $('tategaki').textContent = next.kanji;
    onStep();
    kPlay();
    $('stepList').querySelector('[aria-current="step"]')?.focus({ preventScroll: true });
  }
  paintKataSelection();
  try {
    localStorage.setItem('kihon3d.kata', next.id);
  } catch {}
}
initMenuKeyboard();
initSceneControls();
build();
renderAll();
renderKataList();
renderKataCatalog();
let savedEnv = 'dojo',
  savedMode = 'kata',
  savedKata = 'heian-shodan';
try {
  savedEnv = localStorage.getItem('kihon3d.env') || 'dojo';
  savedMode = localStorage.getItem('kihon3d.mode') || 'kata';
  savedKata = localStorage.getItem('kihon3d.kata') || 'heian-shodan';
} catch (e) {}
const requestedKata = new URLSearchParams(location.search).get('kata');
if (KATA_CATALOG.some((kata) => kata.id === requestedKata)) {
  savedKata = requestedKata;
  savedMode = 'kata';
}
selectKata(savedKata);
const previewSensei = localModels && new URLSearchParams(location.search).get('model') === 'sensei';
setCharacterModel(previewSensei ? 'sensei' : 'legacy');
selectEnvironment(savedEnv);
applyTheme();
setMode(savedMode === 'kata' ? 'kata' : 'kihon');
if (state.mode === 'kata') kataPlayback.play();
state.playing = true;
updKPlay();
syncRot();
let resumeAfterGuide = false;
initWalkthrough({
  onStart: () => {
    resumeAfterGuide = state.playing;
    guideActive = true;
    $('playBtn').disabled = true;
    kataPlayback.pause();
    state.playing = false;
    pronunciation.cancel();
    updKPlay();
  },
  onEnd: () => {
    guideActive = false;
    $('playBtn').disabled = false;
    if (resumeAfterGuide) {
      if (state.mode === 'kata') kataPlayback.play();
      state.playing = true;
      updKPlay();
      syncKataAudio();
    }
  },
});
// Apply the first-visit guide's pause before rendering advances the playback clock.
createPlaybackDriver({
  tick: advancePlayback,
  render: renderFrame,
  idle: () => !state.playing && !isCameraMoving(),
}).start();
