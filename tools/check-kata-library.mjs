import assert from 'node:assert/strict';
import {
  KATA_LIBRARY,
  KATA_FAMILIES,
  studyKataById,
  kataStudyHref,
} from '../public/js/data/kata-library.js';
import { KATA_CATALOG } from '../public/js/data/kata-catalog.js';

assert.equal(KATA_LIBRARY.length, 26);
assert.equal(new Set(KATA_LIBRARY.map((kata) => kata.id)).size, 26);
assert.equal(KATA_LIBRARY.filter((kata) => !kata.animated).length, 21);
assert.deepEqual(
  KATA_LIBRARY.filter((kata) => kata.animated).map((kata) => kata.id),
  KATA_CATALOG.map((kata) => kata.id),
);
assert.equal(KATA_CATALOG.length, 5, 'reference-only kata never enter the animation core');
assert.deepEqual(
  KATA_FAMILIES.map((family) => KATA_LIBRARY.filter((kata) => kata.family === family.id).length),
  [5, 3, 2, 2, 2, 12],
);
for (const kata of KATA_LIBRARY) {
  assert.equal(studyKataById(kata.id), kata);
  assert.ok(KATA_FAMILIES.some((family) => family.id === kata.family));
  assert.ok(kata.name && kata.kanji && kata.kana && kata.videos.length);
  const url = new URL(kataStudyHref(kata.id), 'https://example.test/karate/');
  assert.equal(url.pathname, '/karate/library.html');
  assert.equal(url.searchParams.get('kata'), kata.id);
  assert.equal(url.hash, '#kata');
  for (const video of kata.videos) {
    assert.match(video.id, /^[\w-]{11}$/);
    assert.ok(video.author && new URL(video.source).protocol === 'https:');
  }
  if (!kata.animated) {
    assert.equal(kata.model, undefined);
    assert.equal(kata.info, undefined);
    assert.equal(
      KATA_CATALOG.find((animation) => animation.id === kata.id),
      undefined,
    );
  }
}
assert.equal(
  studyKataById('unknown'),
  undefined,
  'unknown study IDs do not silently select Shodan',
);
assert.equal(studyKataById('__proto__'), undefined);
console.log(
  'Kata library passed: 26 unique kata in six families; five animations, 21 references, stable deep links and no fabricated models.',
);
