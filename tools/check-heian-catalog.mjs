import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { KATA_CATALOG, kataById } from '../public/js/data/kata-catalog.js';
import { displayedKataStep } from '../public/js/kata-movements.js';
import { createKataPlayback, crossedKiai } from '../public/js/core/kata-playback.js';
import { evalSeq } from '../public/js/core/animation.js';
import { solve } from '../public/js/core/kinematics.js';
import { B, mirror } from '../public/js/core/poses.js';
import { getSeq, SEQ } from '../public/js/core/techniques.js';
import { rotY, sub } from '../public/js/core/math.js';
import { pronunciationClips } from '../public/js/pronunciation-clips.js';
import { kataCountKana } from '../public/js/data/kata.js';
import { pronunciationKey } from '../public/js/pronunciation-audio.js';
const expected = [
  ['heian-shodan', 21, [9, 17]],
  ['heian-nidan', 26, [11, 26]],
  ['heian-sandan', 20, [10, 20]],
  ['heian-yondan', 27, [13, 25]],
  ['heian-godan', 23, [12, 19]],
];
assert.equal(KATA_CATALOG.length, expected.length);
assert.equal(kataById('unknown'), KATA_CATALOG[0]);
const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
function finite(value) {
  if (typeof value === 'number') assert.ok(Number.isFinite(value));
  else if (value && typeof value === 'object') Object.values(value).forEach(finite);
}
let samples = 0;
for (const [index, [id, count, kiai]] of expected.entries()) {
  const kata = KATA_CATALOG[index],
    { model, info } = kata;
  assert.equal(kata.id, id);
  assert.equal(info.length, count + 2);
  assert.equal(model.steps.length, count + 2);
  assert.deepEqual(
    info.filter((i) => i.kiai).map((i) => i.n),
    kiai,
  );
  assert.equal(model.frames.filter((f) => f.kiai).length, 2);
  assert.equal(model.opening.cues[1].text, kata.kana);
  assert.equal(model.frames[3].p.label, kata.name);
  for (const text of [kata.kana, ...info.map((i) => i.kana)]) {
    const file = pronunciationClips[pronunciationKey(text)];
    assert.ok(file, 'pronunciation mapping: ' + text);
    assert.ok(statSync(new URL('../public/audio/ja/' + file, import.meta.url)).size > 512);
  }
  const units = ['', 'いち', 'に', 'さん', 'し', 'ご', 'ろく', 'しち', 'はち', 'く'];
  for (let n = 1; n <= count; n++) {
    const number = n < 10 ? units[n] : (n < 20 ? 'じゅう' : 'にじゅう') + units[n % 10];
    assert.equal(kataCountKana(n), number);
    const countFile = pronunciationClips[number];
    assert.ok(countFile, 'standalone count: ' + n);
    for (const voiceDir of ['', 'male/']) {
      assert.ok(
        statSync(new URL('../public/audio/ja/' + voiceDir + countFile, import.meta.url)).size > 512,
      );
    }
    const key = pronunciationKey(number + '、' + info[n].kana);
    const file = pronunciationClips[key];
    assert.ok(file, 'counted pronunciation: ' + id + ' ' + n);
    assert.ok(statSync(new URL('../public/audio/ja/' + file, import.meta.url)).size > 512);
  }
  const controls = createKataPlayback(model.steps);
  for (let n = 0; n < info.length; n++) {
    const step = model.steps[n];
    assert.equal(step.k, n);
    assert.ok(step.tA >= step.tB);
    assert.equal(controls.seek(n), n);
    assert.equal(controls.playback.time, n === 0 ? 0 : step.tA);
    assert.equal(controls.playback.playing, false);
    assert.equal(
      displayedKataStep(model.steps, controls.playback.time, controls.playback.playing),
      n,
      id + ' shows the selected movement even at a shared boundary',
    );
    if (step.tA === model.steps[n + 1]?.tB)
      assert.equal(displayedKataStep(model.steps, step.tA, true), n + 1);
    if (n < count + 1) {
      controls.play();
      controls.update(0.02, 1);
      assert.ok(controls.playback.time > step.tA || n === 0);
    }
    if (info[n].kiai) assert.ok(crossedKiai(model.frames, step.tA - 0.01, step.tA));
  }
  controls.restart();
  controls.play();
  controls.update(model.total * 2, 1);
  assert.equal(controls.playback.time, model.steps.at(-1).tA);
  assert.equal(controls.playback.playing, false);
  for (let time = 0; time < model.total; time += 0.04) {
    const joints = solve(evalSeq(model.frames, time).pose);
    finite(joints);
    for (const side of ['L', 'R']) {
      assert.ok(Math.abs(distance(joints['hip' + side], joints['knee' + side]) - B.thigh) < 1e-8);
      assert.ok(Math.abs(distance(joints['knee' + side], joints['foot' + side].p) - B.shin) < 1e-8);
      assert.ok(Math.abs(distance(joints['sh' + side], joints['el' + side]) - B.upper) < 1e-8);
      assert.ok(Math.abs(distance(joints['el' + side], joints['h' + side].w) - B.fore) < 1e-8);
      assert.ok(joints['foot' + side].p[1] > -0.03, 'feet stay above the floor');
    }
    samples++;
  }
}
// Ordinary kihon retain their shared targets. Kata-specific crossed guards and
// supporting palms are checked geometrically in check-heian-landmarks.mjs.
// Compare the actual catalogue keyframes with their standalone equivalents, including
// the opposite hand and left/right reflection after the kata has turned on the floor.
const sharedCounts = [
  ['shodan', 2, 'oi'],
  ['shodan', 5, 'oi', true],
  ['shodan', 8, 'age_uke'],
  ['shodan', 18, 'shuto_uke'],
  ['nidan', 9, 'shuto_uke', true],
  ['nidan', 23, 'gedan_barai'],
  ['sandan', 1, 'uchi_uke'],
  ['sandan', 10, 'oi'],
];
for (const [kata, n, technique, mirrored, level = 'chudan'] of sharedCounts) {
  const { model } = kataById('heian-' + kata);
  const pose = model.frames[model.steps[n].last].p;
  // Compare authored targets before either playback path applies character clearance.
  const finish = SEQ[technique](level).find((f) => f.kime).p;
  const reference = mirrored ? mirror(finish) : finish;
  for (const hand of ['LH', 'RH']) {
    const actual = pose[hand],
      wanted = reference[hand];
    for (const key of ['p', 't'])
      assert.ok(distance(actual[key], wanted[key]) < 1e-8, kata + ' ' + n + ' ' + hand + '.' + key);
    assert.equal(actual.open, wanted.open);
    assert.equal(actual.hikite, wanted.hikite);
  }
}
for (const [kata, n, level] of [
  ['nidan', 17, 'chudan'],
  ['nidan', 20, 'chudan'],
  ['yondan', 12, 'jodan'],
]) {
  const { model, moves } = kataById('heian-' + kata);
  const { active, yaw } = moves[n - 1],
    support = active === 'R' ? 'L' : 'R';
  const sequence = getSeq('mae', '', level);
  const { first, last } = model.steps[n];
  for (const [frame, referenceIndex] of [
    [first, 1],
    [last, 2],
    [last + 1, 3],
  ]) {
    const pose = model.frames[frame].p;
    const source = sequence[referenceIndex].p;
    const reference = active === 'L' ? mirror(source) : source;
    const ankle = (p) => sub(p[active].p, p[support].p);
    assert.ok(distance(rotY(ankle(pose), -yaw), ankle(reference)) < 1e-8);
    for (const axis of ['d', 'u'])
      assert.ok(distance(rotY(pose[active][axis], -yaw), reference[active][axis]) < 1e-8);
    assert.equal(pose[active].toeLift, reference[active].toeLift);
  }
}
const sandan = kataById('heian-sandan');
assert.equal(sandan.moves[11].tech, 'stamp-empi');
const godan = kataById('heian-godan'),
  jump = godan.model.steps[19];
assert.ok(
  godan.model.frames.slice(jump.first, jump.last).some((f) => f.p.L.p[1] > 0.2 && f.p.R.p[1] > 0.2),
  'Godan has an airborne turning jump',
);
const fingerprints = KATA_CATALOG.map((k) => JSON.stringify(k.model.frames));
assert.equal(new Set(fingerprints).size, 5, 'each kata has its own choreography');
console.log(
  `Heian catalogue passed: five distinct kata, counts, kiai, seeking/resume, bundled audio and ${samples} skeletal samples.`,
);
