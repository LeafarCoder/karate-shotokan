// Add every supported side/height variant, retaining existing clip filenames.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { TECHS, GLOSS } from '../public/js/data/techniques.js';
import { KATA_CATALOG } from '../public/js/data/kata-catalog.js';
import { kihonName, kataName } from '../public/js/technique-names.js';
import { kataCountKana } from '../public/js/data/kata.js';
import { pronunciationKey } from '../public/js/pronunciation-audio.js';

const manifest = new URL('./pronunciation-phrases.json', import.meta.url);
const phrases = new Map(JSON.parse(readFileSync(manifest)).map((phrase) => [phrase.key, phrase]));
function add(text) {
  const key = pronunciationKey(text);
  if (!phrases.has(key)) {
    phrases.set(key, {
      key,
      text,
      file: createHash('sha256').update(key).digest('hex').slice(0, 16) + '.mp3',
    });
  }
}
const before = phrases.size;
for (const [, kana] of Object.values(GLOSS)) add(kana);
for (const kata of KATA_CATALOG) {
  for (const info of kata.info) {
    if (!info.n) continue;
    add(kataCountKana(info.n) + '、' + info.kana);
  }
}
for (const side of [true, false]) {
  for (const height of [true, false]) {
    const options = { side, height };
    for (const technique of TECHS) {
      for (const side of ['hidari', 'migi']) {
        for (const lv of technique.levels.length ? technique.levels : ['chudan']) {
          add(kihonName(technique, { side, lv }, options).kana);
        }
      }
    }
    for (const kata of KATA_CATALOG) {
      for (const info of kata.info) add(kataName(info, options).kana);
    }
  }
}
writeFileSync(manifest, JSON.stringify([...phrases.values()], null, 2) + '\n');
writeFileSync(
  new URL('../public/js/pronunciation-clips.js', import.meta.url),
  '// Bundled Japanese audio. Regenerate with tools/generate-pronunciation.py.\n' +
    'export const pronunciationClips = ' +
    JSON.stringify(
      Object.fromEntries([...phrases.values()].map(({ key, file }) => [key, file])),
      null,
      2,
    ) +
    ';\n',
);
console.log(`Pronunciation variants: ${phrases.size}; added ${phrases.size - before}.`);
