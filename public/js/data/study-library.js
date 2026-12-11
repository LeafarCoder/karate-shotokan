import { GLOSS, TECHS, glossaryKey } from './techniques.js';
import { STUDY_TERMS, COUNTING_TERMS, STUDY_ALIASES } from './study-terms.js';

export const TERM_CATEGORIES = {
  conceitos: 'Conceitos',
  comandos: 'Comandos',
  dojo: 'No dojo',
  dachi: 'Posições',
  te: 'Socos e golpes',
  uke: 'Defesas',
  geri: 'Pontapés',
  corpo: 'Corpo e contacto',
  direcoes: 'Direções e níveis',
  deslocacoes: 'Deslocações',
  kumite: 'Formas de kumite',
  graduacoes: 'Graduações',
  contagem: 'Contagem',
};

// Name the existing tooltip vocabulary without duplicating its definitions.
const EXISTING_NAMES = {
  conceitos: [
    'Hikite',
    'Kime',
    'Zanshin',
    'Hanmi',
    'Shōmen',
    'Kamae',
    'Shizentai',
    'Embusen',
    'Kata',
    'Kihon',
    'Kumite',
    'Kiai',
    'Heian',
    'Hangetsu',
    'Tekki',
    'Shotokan',
  ],
  comandos: ['Rei', 'Yōi', 'Yame'],
  dojo: ['Oss', 'Sensei', 'Dōjō', 'JKA'],
  corpo: ['Seiken', 'Shutō', 'Uraken', 'Empi', 'Nukite', 'Koshi', 'Sokutō', 'Kakato', 'Haisoku'],
  direcoes: ['Jōdan', 'Chūdan', 'Gedan', 'Hidari', 'Migi', 'Soto', 'Soto-mawashi', 'Yoko-mawashi'],
  dachi: ['Dachi', 'Renoji-dachi', 'Ippon-ashi-dachi', 'Kosa-dachi'],
  te: ['Zuki', 'Uchi', 'Mae-empi'],
  uke: ['Uke', 'Osae-uke', 'Manji-gamae'],
  geri: ['Geri', 'Hiki-ashi', 'Keage', 'Kekomi'],
};
const entries = new Map();
function add(rom, category, techniqueId, authoredDefinition) {
  const key = glossaryKey(rom);
  const definition = GLOSS[key] || authoredDefinition;
  if (!definition) throw new Error('Missing study definition: ' + rom);
  const [kanji, kana, meaning] = definition;
  entries.set(key, {
    key,
    rom,
    kanji,
    kana,
    meaning,
    category,
    techniqueId,
    aliases: STUDY_ALIASES[key] || [],
  });
}
for (const [category, names] of Object.entries(EXISTING_NAMES))
  for (const name of names) add(name, category);
for (const technique of TECHS) add(technique.rom, technique.cat, technique.id);
for (const [rom, kanji, kana, category, meaning] of [...STUDY_TERMS, ...COUNTING_TERMS])
  add(rom, category, undefined, [kanji, kana, meaning]);
// The player's historical `koshi` key describes the ball of the foot and already
// has jōsokutei kana/audio. Keep that definition/key, but name its reading clearly
// in this independent study list; 腰 / こし has its own entry for the hip.
entries.get('koshi').rom = 'Jōsokutei (koshi do pé)';
for (const name of ['Shodan', 'Nidan', 'Sandan', 'Yondan', 'Godan']) {
  add(name, 'graduacoes');
  add('Heian ' + name, 'conceitos');
}
export const STUDY_GLOSSARY = [...entries.values()].sort((a, b) =>
  a.rom.localeCompare(b.rom, 'pt'),
);

const countingOrder = new Map(COUNTING_TERMS.map(([rom], index) => [glossaryKey(rom), index]));

// Ignore macrons, accents and punctuation; accept tsuki as well as zuki.
export const studySearchKey = (text) =>
  glossaryKey(text)
    .replace(/tsuki/g, 'zuki')
    .replace(/[^\p{L}\p{N}]/gu, '');
export function filterStudyTerms(query = '', category = '') {
  const words = query.trim().split(/\s+/).map(studySearchKey).filter(Boolean);
  // A non-empty punctuation-only query is not an implicit request for all terms.
  if (query.trim() && !words.length) return [];
  const results = STUDY_GLOSSARY.filter((term) => {
    if (category && term.category !== category) return false;
    const text = studySearchKey(
      [term.rom, term.kanji, term.kana, term.meaning, ...term.aliases].join(' '),
    );
    return words.every((word) => text.includes(word));
  });
  if (category === 'contagem')
    results.sort((a, b) => countingOrder.get(a.key) - countingOrder.get(b.key));
  return results;
}
