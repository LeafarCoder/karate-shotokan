import assert from 'node:assert/strict';
import { STUDY_GLOSSARY, filterStudyTerms } from '../public/js/data/study-library.js';
import { GLOSS, TECHS } from '../public/js/data/techniques.js';

const find = (key) => STUDY_GLOSSARY.find((term) => term.key === key);

// The same romanisation must not silently conflate a foot surface with the hip.
assert.equal(find('koshi').kana, 'じょうそくてい');
assert.equal(find('koshi').meaning, GLOSS.koshi[2]);
assert.match(find('koshi').rom, /Jōsokutei/);
assert.equal(find('koshi(anca)').kanji, '腰');
assert.equal(find('koshi(anca)').kana, 'こし');
for (const query of ['koshi', 'jōsokutei', 'josokutei', 'こし']) {
  assert.ok(filterStudyTerms(query).length, query + ' is searchable');
}
assert.ok(filterStudyTerms('koshi').some((term) => term.key === 'koshi'));
assert.ok(filterStudyTerms('koshi').some((term) => term.key === 'koshi(anca)'));

// Enpi the kata and empi the elbow are homophones, not the same Japanese word.
assert.equal(find('empi').kanji, '猿臂');
assert.equal(find('enpi(kata)').kanji, '燕飛');
assert.ok(filterStudyTerms('empi kata').some((term) => term.key === 'enpi(kata)'));
assert.ok(filterStudyTerms('enpi', 'corpo').some((term) => term.key === 'empi'));

for (const [query, key] of [
  ['shōtei', 'teisho'],
  ['掌底', 'teisho'],
  ['mae-enpi', 'maeempi'],
  ['hiji-uke', 'empiuke'],
  ['ryoken koshi kamae', 'ryokenkoshigamae'],
  ['mizu nagare no kamae', 'mizunagaregamae'],
  ['geri-waza', 'keriwaza'],
  ['sanbon-gumite', 'sanbonkumite'],
  ['坐礼', 'zarei'],
]) {
  assert.ok(
    filterStudyTerms(query).some((term) => term.key === key),
    query,
  );
}

// Punctuation copied around a term is harmless; punctuation alone is no match.
assert.ok(filterStudyTerms('(GYAKU-TSUKI),').some((term) => term.techniqueId === 'gyaku'));
assert.ok(filterStudyTerms('gyaku / tsuki').some((term) => term.techniqueId === 'gyaku'));
for (const query of ['---', '…', '() / !']) assert.equal(filterStudyTerms(query).length, 0);
assert.equal(filterStudyTerms('   ').length, STUDY_GLOSSARY.length);

const counts = filterStudyTerms('', 'contagem');
assert.equal(counts[0].rom, 'Ichi', 'counting starts with one, not the alphabetical Go');
assert.equal(counts.at(-1).rom, 'Jū', 'counting ends at ten');
assert.deepEqual(
  counts.map((term) => term.kanji),
  ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'],
);
for (const term of filterStudyTerms('', 'kumite')) assert.equal(term.category, 'kumite');

// Study expansion must not require missing audio or change animated techniques.
for (const key of ['haiwanuke', 'nagashiuke', 'ryokenkoshigamae', 'uramawashigeri']) {
  assert.ok(find(key), key + ' has a study definition');
  assert.equal(GLOSS[key], undefined, key + ' stays outside the recorded tooltip glossary');
}
for (const technique of TECHS) {
  assert.equal(
    STUDY_GLOSSARY.find((term) => term.techniqueId === technique.id).meaning,
    technique.ds,
  );
}
console.log(
  `Japanese study terms passed: ${STUDY_GLOSSARY.length} entries, anatomical distinctions, Heian aliases, punctuation-safe search and natural counting order.`,
);
