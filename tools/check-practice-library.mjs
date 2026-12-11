import assert from 'node:assert/strict';
import {
  PRACTICE_VIDEOS,
  PRACTICE_CATEGORIES,
  HEIAN_VIDEO_REFERENCES,
} from '../public/js/data/practice-videos.js';
import { TECHS, glossaryKey } from '../public/js/data/techniques.js';
import { STUDY_GLOSSARY } from '../public/js/data/study-library.js';

assert.equal(PRACTICE_VIDEOS.length, 24);
assert.equal(new Set(PRACTICE_VIDEOS.map((video) => video.id)).size, PRACTICE_VIDEOS.length);
const techniqueIds = new Set(TECHS.map((technique) => technique.id));
const glossaryNames = new Set(STUDY_GLOSSARY.map((term) => glossaryKey(term.rom)));
for (const video of PRACTICE_VIDEOS) {
  assert.match(video.id, /^[\w-]{11}$/);
  assert.ok(PRACTICE_CATEGORIES[video.category]);
  assert.ok(video.durationSeconds > 0 && Number.isInteger(video.durationSeconds));
  assert.ok(video.author && new URL(video.source).protocol === 'https:');
  assert.equal(video.review.metadata, true);
  assert.ok(['sampled', 'not-reviewed'].includes(video.review.visual));
  for (const id of video.techniques)
    assert.ok(techniqueIds.has(id), 'animated technique exists: ' + id);
  for (const name of video.terms)
    assert.ok(glossaryNames.has(glossaryKey(name)), 'study term exists: ' + name);
}
assert.equal(PRACTICE_VIDEOS.filter((video) => video.review.visual === 'sampled').length, 8);
assert.ok(PRACTICE_VIDEOS.find((video) => video.id === 'QBWsGvAm7rA').techniques.length === 0);
assert.deepEqual(
  Object.values(HEIAN_VIDEO_REFERENCES).map((video) => video.id),
  ['oqhVPnPTHUQ', 'c8rva21Qda0', '6f3gfs206zI', 'qosspLJ8fW4', 'BPMrhvUStwA'],
);
console.log(
  'Practice library checks passed: 24 verified links, eight sampled additions, durations, vocabulary and precise animation mappings.',
);
