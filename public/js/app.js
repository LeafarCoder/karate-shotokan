import { add } from './core/math.js';
import { mirror } from './core/poses.js';
import { solve, strikePoint } from './core/kinematics.js';
import { LV, getSeq } from './core/techniques.js';
import { evalSeq } from './core/animation.js';
import { KATA } from './core/kata.js';
import { GLOSS, CATS, TECHS, SIDE } from './data/techniques.js';
import { COUNT, COUNT_ROM, KATA_INFO } from './data/kata.js';
import { phon } from './pronunciation.js';

import { createScene } from './scene/index.js';
/* ================= state ================= */
const $ = (id) => document.getElementById(id);
const state = {
  cat: 'te',
  id: 'gyaku',
  lv: 'chudan',
  side: 'migi',
  speed: 0.8,
  playing: true,
  quiz: false,
  revealed: false,
  term: null,
  mode: 'kihon',
  km: 'step',
  kTarget: 0,
  kVoice: false,
  env: 'dojo',
  character: 'mpfb',
  grid: false,
  gridVazio: true,
  gridOther: false,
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
  TARGET = strike && k ? strikePoint(solve(k.p), strike) : null;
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
  setAzimuth,
  setGridVisible,
  setKataMode,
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
  if (state.playing) {
    if (state.mode === 'kata' && state.km === 'step') {
      clock = Math.min(clock + dt * state.speed, state.kTarget);
      if (clock >= state.kTarget - 1e-6) {
        state.playing = false;
        updKPlay();
      }
    } else clock += dt * state.speed;
  }
  updateCamera(dt);
  const r = evalSeq(FR, clock);
  const J = solve(r.pose);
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
    if (r.idx !== lastIdx && r.kime && !r.moving && FR[r.idx].kiai) showKiai();
  }
  if (r.idx !== lastIdx) {
    lastIdx = r.idx;
    if (r.kime && !r.moving) pulse = 1;
  }
  pulse = Math.max(0, pulse - dt * 2.5);
  const ph = $('phase');
  ph.classList.toggle('kime', r.kime && !r.moving);
  $('phaseTxt').textContent =
    state.mode === 'kata'
      ? KATA_INFO[kStep].num + ' · ' + r.label
      : state.quiz && !state.revealed
        ? r.kime && !r.moving
          ? 'Kime'
          : ''
        : r.label;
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
    b.onclick = () => {
      state.cat = id;
      const first = TECHS.find((t) => t.cat === id);
      select(first.id);
    };
    $('tabs').appendChild(b);
  });
}
function renderList() {
  $('list').innerHTML = '';
  TECHS.filter((t) => t.cat === state.cat).forEach((t) => {
    const cell = document.createElement('div');
    cell.className = 'cell' + (t.id === state.id ? ' on' : '');
    const b = document.createElement('button');
    b.className = 'tech';
    b.setAttribute('aria-pressed', String(t.id === state.id));
    const hide = state.quiz && !state.revealed && t.id === state.id;
    b.innerHTML = hide ? `<span>?</span><em>？</em>` : `<span>${t.rom}</span><em>${t.kj}</em>`;
    b.title = t.rom;
    b.onclick = () => select(t.id, true);
    const m = document.createElement('button');
    m.className = 'mini';
    m.innerHTML = SPK;
    m.setAttribute('aria-label', 'Ouvir ' + (hide ? 'esta técnica' : t.rom));
    m.title = 'Ouvir';
    m.onclick = () => {
      if (state.id !== t.id) select(t.id, false);
      const mm = $('list').querySelectorAll('.cell.on .mini')[0];
      sayCurrent(0.85, mm);
    };
    cell.append(b, m);
    $('list').appendChild(cell);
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
  const hide = state.quiz && !state.revealed;
  $('nameBox').classList.toggle('hidden', hide);
  $('details').classList.toggle('hidden', hide);
  $('quizCover').classList.toggle('hidden', !hide);
  $('tategaki').textContent = hide ? '' : n.kj;
  $('nm').textContent = n.nm;
  $('kj').textContent = n.kj;
  $('kn').textContent = n.kana;
  $('ph').textContent = phon(n.kana);
  $('stageName').textContent = hide ? 'Ouvir' : n.nm;
  $('ds').textContent = t.ds;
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
const SPK =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>';
function select(id, fromClick) {
  const t = TECHS.find((x) => x.id === id);
  state.id = id;
  state.cat = t.cat;
  state.term = null;
  state.revealed = false;
  if (t.levels.length && !t.levels.includes(state.lv)) state.lv = t.def;
  if (t.levels.length && t.def && state.lv !== t.def && !t.levels.includes(state.lv))
    state.lv = t.def;
  if (t.base && !state.sideTouched) state.side = t.base;
  build();
  renderAll();
  if (fromClick && state.autoSay) sayCurrent();
}
/* ---- pronunciation ---- */
let jaVoice = null,
  voicesChecked = false;
function loadVoices() {
  try {
    const v = speechSynthesis.getVoices();
    if (v.length) voicesChecked = true;
    jaVoice = v.find((x) => /^ja/i.test(x.lang)) || null;
  } catch (e) {}
  updateVoiceHint();
}
function updateVoiceHint() {
  const el = $('vhint');
  if (!el) return;
  if (!('speechSynthesis' in window)) {
    el.textContent =
      'Este navegador não tem voz sintetizada. Usa a linha Lê-se para treinar a pronúncia.';
    el.classList.remove('hidden');
    return;
  }
  if (voicesChecked && !jaVoice) {
    el.textContent =
      'Não encontrei uma voz japonesa neste dispositivo, por isso a pronúncia pode sair com sotaque. Podes instalar uma nas definições de texto para voz do sistema (no iPhone: Acessibilidade > Conteúdo falado > Vozes; no Android: Texto para voz).';
    el.classList.remove('hidden');
  } else el.classList.add('hidden');
}
let talkingEls = [];
function speak(txt, rate = 0.85, els = []) {
  try {
    speechSynthesis.cancel();
    talkingEls.forEach((e) => e.classList.remove('talking'));
    const u = new SpeechSynthesisUtterance(txt.replace(/ /g, '、'));
    u.lang = 'ja-JP';
    if (jaVoice) u.voice = jaVoice;
    u.rate = rate;
    talkingEls = els.filter(Boolean);
    talkingEls.forEach((e) => e.classList.add('talking'));
    const mine = talkingEls,
      done = () => mine.forEach((e) => e.classList.remove('talking'));
    u.onend = done;
    u.onerror = done;
    speechSynthesis.speak(u);
  } catch (e) {}
}
const sayCurrent = (rate = 0.85, extra) =>
  speak(techName(tech()).kana, rate, [$('sayBtn'), $('stageSay'), extra]);
try {
  loadVoices();
  speechSynthesis.onvoiceschanged = loadVoices;
  setTimeout(() => {
    voicesChecked = true;
    loadVoices();
  }, 1800);
} catch (e) {
  updateVoiceHint();
}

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
  $('kSpd').value = state.speed;
  $('kSpdOut').textContent = $('spdOut').textContent;
};
$('playBtn').onclick = () => {
  state.playing = !state.playing;
  $('playBtn').textContent = state.playing ? 'Pausar' : 'Continuar';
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
  state.revealed = false;
  build();
  renderAll();
  if (state.autoSay && !state.quiz) sayCurrent();
};
$('quizBtn').onclick = () => {
  state.quiz = !state.quiz;
  state.revealed = false;
  $('quizBtn').setAttribute('aria-pressed', String(state.quiz));
  renderAll();
};
$('revealBtn').onclick = () => {
  state.revealed = true;
  renderAll();
  sayCurrent();
};
document
  .querySelectorAll('.vbtn[data-az]')
  .forEach((b) => (b.onclick = () => animateCamTo(+b.dataset.az, +b.dataset.el)));
$('autoRot').onclick = toggleAutoRotate;
$('rotIn').oninput = (e) => setAzimuth(+e.target.value);

window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
new MutationObserver(applyTheme).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ['data-theme'],
});

/* ================= kata UI ================= */
let kStep = 0;
const kAt = (t) => {
  t = ((t % KATA.total) + KATA.total) % KATA.total;
  let k = 0;
  KATA.steps.forEach((st, i) => {
    if (st.tB <= t + 1e-6) k = i;
  });
  return k;
};
function kSpeak(k, extra) {
  const i = KATA_INFO[k];
  speak(k === 0 || k === 22 ? i.kana : COUNT[k] + '、' + i.kana, 0.85, [
    $('scSay'),
    $('stageSay'),
    extra,
  ]);
}
function onStep(auto) {
  const i = KATA_INFO[kStep];
  $('kNum').textContent = kStep === 22 ? 21 : kStep;
  $('scNum').innerHTML =
    (kStep > 0 && kStep < 22
      ? `Movimento ${kStep} · <span style="text-transform:none">${COUNT_ROM[kStep]}</span>`
      : i.num) + (i.kiai ? '<span class="kiaib">Kiai</span>' : '');
  $('scName').textContent = i.rom;
  $('scKj').textContent = i.kj;
  $('scKana').textContent = i.kana;
  $('scPh').textContent = phon(i.kana);
  $('scSt').textContent = i.st;
  $('scDir').textContent = i.dir;
  $('scHow').textContent = i.how;
  $('scPts').innerHTML = i.pts.map((p) => `<li>${p}</li>`).join('');
  $('stageName').textContent = (kStep > 0 && kStep < 22 ? kStep + '. ' : '') + i.rom;
  STRIKE = i.strike;
  HIKITE = i.hikite;
  paintHighlights();
  paintMarkers(kStep);
  const list = $('stepList');
  list.querySelectorAll('li').forEach((li, j) => li.classList.toggle('on', j === kStep));
  const li = list.children[kStep];
  if (li) {
    const top = li.offsetTop - list.clientHeight / 2 + li.clientHeight / 2;
    list.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
  }
  $('kPrev').disabled = kStep === 0;
  $('kNext').disabled = kStep === 22 && state.km === 'step';
  if (auto && state.kVoice && state.playing) kSpeak(kStep);
}
let kiaiT = 0;
function showKiai() {
  const e = $('kiaiFx');
  e.classList.add('on');
  clearTimeout(kiaiT);
  kiaiT = setTimeout(() => e.classList.remove('on'), 750);
}
const ICON_PLAY =
    '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
  ICON_PAUSE =
    '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/></svg>';
function updKPlay() {
  const b = $('kPlay');
  b.innerHTML = state.playing ? ICON_PAUSE : ICON_PLAY;
  b.setAttribute('aria-label', state.playing ? 'Pausar' : 'Reproduzir');
}
function kGo(k, animate) {
  // show move k; animate from the previous move
  k = Math.max(0, Math.min(22, k));
  const st = KATA.steps[k];
  if (animate && k > 0) {
    clock = st.tB;
    state.kTarget = st.tA;
    state.playing = true;
  } else {
    clock = st.tA;
    state.kTarget = st.tA;
    if (state.km === 'step') state.playing = false;
  }
  kStep = -1;
  updKPlay();
}
function kNext() {
  const c = kAt(clock),
    st = KATA.steps[c];
  if (state.km === 'flow') {
    kGo(c < 22 ? c + 1 : 0, false);
    state.playing = true;
    updKPlay();
    return;
  }
  if (clock < st.tA - 1e-4) {
    state.kTarget = st.tA;
    state.playing = true;
    updKPlay();
    return;
  }
  if (c >= 22) return;
  clock = Math.max(clock, KATA.steps[c + 1].tB);
  state.kTarget = KATA.steps[c + 1].tA;
  state.playing = true;
  updKPlay();
  if (state.kVoice) kSpeak(c + 1);
}
function kPrev() {
  const c = kAt(clock),
    st = KATA.steps[c];
  kGo(clock > st.tA + 0.05 && state.km === 'flow' ? c : c - 1, false);
  if (state.km === 'flow') {
    state.playing = true;
    updKPlay();
  }
}
function kPlay() {
  if (state.playing) {
    state.playing = false;
    updKPlay();
    return;
  }
  if (state.km === 'step') kNext();
  else {
    state.playing = true;
    updKPlay();
  }
}
function setKm(m) {
  state.km = m;
  document
    .querySelectorAll('#kModeSeg button')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.km === m)));
  clock = ((clock % KATA.total) + KATA.total) % KATA.total;
  if (m === 'step') {
    const c = kAt(clock);
    state.kTarget = Math.max(clock, KATA.steps[c].tA);
    if (clock > KATA.steps[c].tA) state.kTarget = clock;
  }
  onStep(false);
  updKPlay();
}
function renderKataList() {
  $('stepList').innerHTML = KATA_INFO.map(
    (i, k) =>
      `<li><button data-k="${k}"><span class="n">${k === 0 ? '·' : k === 22 ? '·' : k}</span><span>${i.rom}${i.kiai ? '<span class="kb">KIAI</span>' : ''}</span><em>${i.kj}</em></button></li>`,
  ).join('');
  $('stepList')
    .querySelectorAll('button')
    .forEach(
      (b) =>
        (b.onclick = () => {
          kGo(+b.dataset.k, true);
          if (state.kVoice) kSpeak(+b.dataset.k);
        }),
    );
}
function setMode(m) {
  state.mode = m;
  document.body.dataset.mode = m;
  document
    .querySelectorAll('#modeSeg button')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
  speechSynthesis && speechSynthesis.cancel && speechSynthesis.cancel();
  if (m === 'kata') {
    FR = KATA.frames;
    TARGET = null;
    clock = 0;
    state.kTarget = 0;
    state.playing = false;
    kStep = -1;
    lastIdx = -1;
    setKataMode(true);
    $('tategaki').textContent = '平安初段';
    $('kSpd').value = state.speed;
    $('kSpdOut').textContent = $('spdOut').textContent;
    updKPlay();
  } else {
    setKataMode(false);
    state.playing = true;
    $('playBtn').textContent = 'Pausar';
    $('spd').value = state.speed;
    build();
    renderAll();
  }
  try {
    localStorage.setItem('kihon3d.mode', m);
  } catch (e) {}
}
document
  .querySelectorAll('#modeSeg button')
  .forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
document
  .querySelectorAll('#kModeSeg button')
  .forEach((b) => (b.onclick = () => setKm(b.dataset.km)));
document
  .querySelectorAll('#envSeg button')
  .forEach((b) => (b.onclick = () => setEnv(b.dataset.env)));
document.querySelectorAll('#characterSeg button').forEach((button) => {
  button.onclick = () => setCharacterModel(button.dataset.character);
});
$('gridBtn').onclick = () => {
  state.grid = !state.grid;
  if (state.env === 'vazio') state.gridVazio = state.grid;
  else state.gridOther = state.grid;
  setGridVisible(state.grid);
  $('gridBtn').setAttribute('aria-pressed', String(state.grid));
};
$('kPrev').onclick = kPrev;
$('kNext').onclick = kNext;
$('kPlay').onclick = kPlay;
$('kRepeat').onclick = () => {
  const c = kAt(clock);
  if (c > 0) {
    kGo(c, true);
    if (state.kVoice) kSpeak(c);
  }
};
$('kRestart').onclick = () => {
  kGo(0, false);
  state.playing = false;
  updKPlay();
};
$('kVoice').onclick = () => {
  state.kVoice = !state.kVoice;
  $('kVoice').setAttribute('aria-pressed', String(state.kVoice));
};
$('kataSay').onclick = () => speak('へいあん しょだん', 0.85, [$('kataSay')]);
$('scSay').onclick = () => kSpeak(kStep);
$('kSpd').oninput = (e) => {
  state.speed = +e.target.value;
  const t = state.speed.toFixed(2).replace(/0$/, '').replace('.', ',') + '×';
  $('kSpdOut').textContent = t;
  $('spdOut').textContent = t;
  $('spd').value = state.speed;
};
document.addEventListener('keydown', (e) => {
  if (state.mode !== 'kata' || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if (e.key === 'ArrowRight') {
    e.preventDefault();
    kNext();
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    kPrev();
  } else if (e.key === ' ' && e.target.tagName !== 'BUTTON') {
    e.preventDefault();
    kPlay();
  }
});

build();
renderAll();
renderKataList();
setKm('step');
let savedEnv = 'dojo',
  savedMode = 'kihon',
  savedCharacter = 'mpfb';
try {
  savedEnv = localStorage.getItem('kihon3d.env') || 'dojo';
  savedMode = localStorage.getItem('kihon3d.mode') || 'kihon';
  savedCharacter = localStorage.getItem('kihon3d.character') || 'mpfb';
} catch (e) {}
setCharacterModel(savedCharacter);
setEnv(savedEnv);
applyTheme();
setMode(savedMode === 'kata' ? 'kata' : 'kihon');
syncRot();
requestAnimationFrame(loop);
