import { prepareKataMotion } from '../core/kata-motion.js';
import { KATA } from '../core/kata.js';
import { KATA_INFO } from './kata.js';
import { HEIAN_SERIES } from './heian-series.js';
import { buildHeianVariant } from '../core/heian-builder.js';

export const KATA_DEFINITIONS = [
  {
    id: 'heian-shodan',
    name: 'Heian Shodan',
    kanji: '平安初段',
    kana: 'へいあん しょだん',
    summary: 'O primeiro Heian: defesas baixas e altas, socos e mãos em faca.',
    kiai: [9, 17],
    model: KATA,
    info: KATA_INFO,
  },
  ...HEIAN_SERIES.map((definition) => ({
    ...definition,
    ...buildHeianVariant(definition, KATA, KATA_INFO[0]),
  })),
];
export const KATA_CATALOG = KATA_DEFINITIONS.map((kata) => ({
  ...kata,
  model: prepareKataMotion(kata.model, kata.id),
}));
export const kataById = (id) => KATA_CATALOG.find((kata) => kata.id === id) || KATA_CATALOG[0];
