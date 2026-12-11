import assert from 'node:assert/strict';
import {
  STUDY_GLOSSARY,
  TERM_CATEGORIES,
  filterStudyTerms,
} from '../public/js/data/study-library.js';
import { GLOSS, TECHS, glossaryKey } from '../public/js/data/techniques.js';
import { VIDEOS } from '../public/js/data/videos.js';
import {
  PRACTICE_VIDEOS,
  PRACTICE_CATEGORIES,
  HEIAN_VIDEO_REFERENCES,
} from '../public/js/data/practice-videos.js';

assert.equal(new Set(STUDY_GLOSSARY.map((term) => term.key)).size, STUDY_GLOSSARY.length);
for (const term of STUDY_GLOSSARY) {
  assert.ok(TERM_CATEGORIES[term.category], term.rom + ' has a category');
  assert.ok(term.kanji && term.kana && term.meaning);
  if (GLOSS[term.key]) assert.equal(term.meaning, GLOSS[term.key][2]);
}
for (const technique of TECHS) {
  const term = STUDY_GLOSSARY.find((term) => term.key === glossaryKey(technique.rom));
  assert.equal(term.meaning, technique.ds, 'existing technique explanations remain authoritative');
}
for (const query of ['gyaku tsuki', 'GYAKU-ZUKI', '逆突き', 'ぎゃくづき']) {
  assert.ok(
    filterStudyTerms(query).some((term) => term.techniqueId === 'gyaku'),
    query,
  );
}
assert.ok(filterStudyTerms('mokuso').some((term) => term.rom === 'Mokusō'));
assert.ok(filterStudyTerms('sempai').some((term) => term.rom === 'Senpai'));
assert.ok(filterStudyTerms('defesa').length > 0);
assert.equal(filterStudyTerms('nada-corresponde-xyz').length, 0);
assert.equal(filterStudyTerms('', 'contagem').length, 10);
assert.ok(filterStudyTerms('rei', 'comandos').every((term) => term.category === 'comandos'));
assert.ok(PRACTICE_VIDEOS.length >= 16, 'retain the original practice collection');
assert.equal(Object.keys(HEIAN_VIDEO_REFERENCES).length, 5);
assert.equal(new Set(PRACTICE_VIDEOS.map((video) => video.id)).size, PRACTICE_VIDEOS.length);
for (const video of PRACTICE_VIDEOS) {
  assert.match(video.id, /^[\w-]{11}$/);
  assert.ok(PRACTICE_CATEGORIES[video.category]);
  for (const id of video.techniques) {
    assert.ok(TECHS.some((technique) => technique.id === id));
    assert.ok(VIDEOS[id].includes(video));
  }
}
for (const [id, video] of Object.entries(HEIAN_VIDEO_REFERENCES)) {
  assert.match(video.id, /^[\w-]{11}$/);
  assert.ok(VIDEOS[id].includes(video));
  assert.ok(VIDEOS[id].length >= 2, 'retain earlier Heian references');
}
console.log(
  `Study library checks passed: ${STUDY_GLOSSARY.length} terms, multilingual search, filters, ${PRACTICE_VIDEOS.length} practice videos and five additional Heian references.`,
);
