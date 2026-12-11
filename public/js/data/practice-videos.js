// Original 16 discovered on karate.dev; eight additions on the publisher's
// technique portal. All 24 titles/uploaders/durations checked directly on YouTube
// on 2026-12-11. Eight new short demonstrations also checked in 24-frame samples.
// Runtime references are links only; research downloads remain outside public/.
const practiceDetails = {
  AOxdC4jn3J8: [548, ['Kihon'], 'Iniciação'],
  RSspEZ8hewg: [73, ['Kihon'], 'Iniciação'],
  niz3AaCM1nE: [140, ['Kihon'], 'Intermédio'],
  Rs17w1dpZws: [105, ['Kihon']],
  '-AMLeExGI-0': [233, ['Kihon', 'Kata'], 'Intermédio'],
  aM9GZs15qsU: [21, ['Mae-geri', 'Yoko-geri kekomi']],
  WR5MLbcCuQk: [21, ['Mawashi-geri']],
  x7CAogSaLWI: [382, [], 'Iniciação'],
  aASXG9y57DU: [543, ['Keage'], 'Intermédio'],
  _YvMt6eYO6w: [404, ['Kekomi'], 'Intermédio'],
  ASCzhIUBjK0: [419, ['Teishō'], 'Intermédio'],
  '4oKpEK2YKKc': [215, ['Go no sen'], 'Iniciação'],
  do3HLl6XN70: [50, ['Kizami-zuki', 'Gyaku-zuki']],
  WZxYZxwZMWY: [55, ['Kumite']],
  WwArtsdpo8g: [327, ['Dōjō']],
  '0V2LlADqaXE': [76, ['Karategi']],
};
const video = (id, title, category, techniques = []) => ({
  id,
  title,
  category,
  techniques,
  author: 'Colorado Karate Club · seleção karate.dev',
  source: 'https://karate.dev/practice',
  durationSeconds: practiceDetails[id][0],
  terms: practiceDetails[id][1],
  ...(practiceDetails[id][2] ? { level: practiceDetails[id][2] } : {}),
  review: {
    checkedAt: '2026-12-11',
    metadata: true,
    visual: 'not-reviewed',
    scope: 'Título, canal e duração verificados no YouTube; temas e nível indicados pelo título.',
  },
});

const academyVideo = (id, title, durationSeconds, terms, techniques = []) => ({
  id,
  title,
  category: 'tecnica',
  techniques,
  terms,
  durationSeconds,
  author: 'Kashun Kampfsport · Karate Akademie Burgrieden',
  source: 'https://mitglieder.kashun.de/technik-portal/',
  review: {
    checkedAt: '2026-12-11',
    metadata: true,
    visual: 'sampled',
    samples: 24,
    scope:
      'Título, canal e duração verificados; 24 imagens distribuídas pelo vídeo revistas para confirmar a técnica.',
  },
});

export const PRACTICE_CATEGORIES = {
  kihon: 'Kihon',
  tecnica: 'Técnicas',
  kumite: 'Kumite',
  dojo: 'Etiqueta do dojo',
};

export const PRACTICE_VIDEOS = [
  video('AOxdC4jn3J8', 'Fundamentos para começar', 'kihon'),
  video('RSspEZ8hewg', 'Kihon de iniciação · segundo ciclo', 'kihon'),
  video('niz3AaCM1nE', 'Kihon intermédio · primeiro ciclo', 'kihon'),
  video('Rs17w1dpZws', 'Combinações de técnicas básicas', 'kihon'),
  video('-AMLeExGI-0', 'Prática intermédia · bases, kata e equilíbrio', 'kihon'),
  video('aM9GZs15qsU', 'Mae-geri e yoko-geri kekomi', 'tecnica', ['mae', 'kekomi']),
  video('WR5MLbcCuQk', 'Mawashi-geri · níveis médio e alto', 'tecnica', ['mawashi']),
  video('x7CAogSaLWI', 'Prática de iniciação · agarrar, pontapear e projetar', 'tecnica'),
  video('aASXG9y57DU', 'Prática intermédia com keage', 'tecnica', ['keage']),
  video('_YvMt6eYO6w', 'Prática intermédia com kekomi', 'tecnica', ['kekomi']),
  video('ASCzhIUBjK0', 'Prática intermédia com teishō', 'tecnica'),
  video('4oKpEK2YKKc', 'Go no sen · responder ao ataque', 'kumite'),
  video('do3HLl6XN70', 'Combinação de kizami-zuki e gyaku-zuki', 'kumite', ['kizami', 'gyaku']),
  video('WZxYZxwZMWY', 'Combinações de kumite', 'kumite'),
  video('WwArtsdpo8g', 'Etiqueta para quem chega ao dojo', 'dojo'),
  video('0V2LlADqaXE', 'Dobrar o karategi', 'dojo'),
  academyVideo('YfWO4SJrWM4', 'Mae-geri · demonstração isolada', 23, ['Mae-geri'], ['mae']),
  academyVideo('IFSsD8IGlgw', 'Mawashi-geri · perna da frente', 50, ['Mawashi-geri'], ['mawashi']),
  academyVideo('_B_8_SYDAdY', 'Mawashi-geri · perna de trás', 40, ['Mawashi-geri'], ['mawashi']),
  academyVideo('wFeDT4jr5CQ', 'Ura-mawashi-geri · perna da frente', 46, ['Ura-mawashi-geri']),
  academyVideo('R39HOXrSsxg', 'Ura-mawashi-geri · perna de trás', 30, ['Ura-mawashi-geri']),
  academyVideo('QBWsGvAm7rA', 'Ushiro-ura-mawashi-geri · pontapé em gancho com rotação', 38, [
    'Ushiro-ura-mawashi-geri',
  ]),
  academyVideo('kldYQFuhp9o', 'Nagashi-uke · defesa com desvio', 24, ['Nagashi-uke']),
  academyVideo('ZBoy5RUehLY', 'Kosa-dachi · posição cruzada', 14, ['Kosa-dachi']),
];

export const HEIAN_VIDEO_REFERENCES = Object.fromEntries(
  [
    ['shodan', 'oqhVPnPTHUQ'],
    ['nidan', 'c8rva21Qda0'],
    ['sandan', '6f3gfs206zI'],
    ['yondan', 'qosspLJ8fW4'],
    ['godan', 'BPMrhvUStwA'],
  ].map(([name, id]) => [
    `heian-${name}`,
    {
      id,
      title: `Heian ${name[0].toUpperCase() + name.slice(1)} · Colorado Karate Club`,
      author: 'Colorado Karate Club · seleção karate.dev',
      source: 'https://karate.dev/kata',
    },
  ]),
);
