import assert from 'node:assert/strict';
import { glossaryMatches } from '../public/js/panel-tooltips.js';
import { GLOSS, TECHS } from '../public/js/data/techniques.js';

for (const technique of TECHS) {
  const matches = glossaryMatches(technique.rom);
  assert.equal(matches.length, 1, 'compound technique names form one tag');
  assert.equal(matches[0].word, technique.rom);
  assert.equal(GLOSS[matches[0].key][2], technique.ds);
}
const text =
  'Em Heian Sandan, passa de ZENKUTSU‑DACHI para kiba-dachi; faz hiki-ashi e mantém o zanshin.';
assert.deepEqual(
  glossaryMatches(text).map(({ word }) => word),
  ['Heian Sandan', 'ZENKUTSU‑DACHI', 'kiba-dachi', 'hiki-ashi', 'zanshin'],
);
for (const term of [
  'shizentai',
  'sensei',
  'oss',
  'kumite',
  'kihon',
  'kata',
  'kiai',
  'yame',
  'embusen',
  'renoji-dachi',
  'ippon-ashi-dachi',
  'kosa-dachi',
  'mae-empi',
  'manji-gamae',
  'sōchin-dachi',
  'soto-ude-uke',
  'uchi-ude-uke',
  'soto-mawashi',
  'yoko-mawashi',
  'JKA',
]) {
  assert.equal(glossaryMatches(term).length, 1, `${term} has an explanation`);
}
assert.equal(glossaryMatches('O joelho fica junto ao corpo, sem cruzar as pernas.').length, 0);
assert.deepEqual(
  glossaryMatches('yoko-geri keage / yoko-geri kekomi').map((m) => m.word),
  ['yoko-geri keage', 'yoko-geri kekomi'],
);
assert.deepEqual(
  glossaryMatches('Heian, Sandan').map((m) => m.word),
  ['Heian', 'Sandan'],
  'phrases cannot consume punctuation',
);
for (const match of glossaryMatches(text)) {
  assert.equal(
    text.slice(match.index, match.index + match.word.length),
    match.word,
    'keep original spelling and text offsets',
  );
  assert.ok(GLOSS[match.key].every((value) => typeof value === 'string' && value.length));
}
console.log(
  'Glossary checks passed: technique coverage, Japanese terms, compound names, accents, boundaries and preserved spelling.',
);
