import { HEIAN_VIDEO_REFERENCES } from './practice-videos.js';

// Lightweight study catalogue: deliberately independent of the animation core.
// Links/credits: https://karate.dev/kata (inspected 2026-12-11).
// Japanese names: https://jka-tokyo.jp/about/kata/ and
// https://www.jka.or.jp/jka-news/16143/ . Programmes vary by association;
// this collection includes Ji'in, rather than claiming a universal JKA syllabus.
export const KATA_FAMILIES = [
  {
    id: 'heian',
    name: 'Heian',
    description: 'Os cinco kata de base, com animação 3D e referências.',
  },
  { id: 'tekki', name: 'Tekki', description: 'Os três kata da série Tekki.' },
  { id: 'bassai', name: 'Bassai', description: 'As formas Dai e Shō da série Bassai.' },
  { id: 'kanku', name: 'Kankū', description: 'As formas Dai e Shō da série Kankū.' },
  { id: 'gojushiho', name: 'Gojūshiho', description: 'As formas Dai e Shō da série Gojūshiho.' },
  {
    id: 'outros',
    name: 'Outros kata',
    description: 'Outros kata presentes nesta coleção de referências Shotokan.',
  },
];

const heian = [
  ['shodan', 'Shodan', '初段', 'しょだん'],
  ['nidan', 'Nidan', '二段', 'にだん'],
  ['sandan', 'Sandan', '三段', 'さんだん'],
  ['yondan', 'Yondan', '四段', 'よんだん'],
  ['godan', 'Godan', '五段', 'ごだん'],
].map(([id, name, kanji, kana]) => ({
  id: 'heian-' + id,
  name: 'Heian ' + name,
  kanji: '平安' + kanji,
  kana: 'へいあん ' + kana,
  family: 'heian',
  animated: true,
  videos: [HEIAN_VIDEO_REFERENCES['heian-' + id]],
}));

const references = [
  [
    'tekki-shodan',
    'Tekki Shodan',
    '鉄騎初段',
    'てっき しょだん',
    'tekki',
    'VGTy_Cvjyts',
    'Colorado Karate Club',
  ],
  ['tekki-nidan', 'Tekki Nidan', '鉄騎二段', 'てっき にだん', 'tekki', '7O8jN6lc250'],
  ['tekki-sandan', 'Tekki Sandan', '鉄騎三段', 'てっき さんだん', 'tekki', 'U4CnF07ueGw'],
  ['bassai-dai', 'Bassai Dai', '抜塞大', 'ばっさい だい', 'bassai', '3-YAC-DosqQ'],
  ['bassai-sho', 'Bassai Shō', '抜塞小', 'ばっさい しょう', 'bassai', 'JS3lRK68bvI'],
  ['kanku-dai', 'Kankū Dai', '観空大', 'かんくう だい', 'kanku', 'chdjFdrPPgw'],
  ['kanku-sho', 'Kankū Shō', '観空小', 'かんくう しょう', 'kanku', 'vQnidhH_xis'],
  ['gojushiho-dai', 'Gojūshiho Dai', '五十四歩大', 'ごじゅうしほ だい', 'gojushiho', 'B7v6wi60GYw'],
  [
    'gojushiho-sho',
    'Gojūshiho Shō',
    '五十四歩小',
    'ごじゅうしほ しょう',
    'gojushiho',
    'pLR6Gz8zJVs',
  ],
  ['enpi', 'Enpi', '燕飛', 'えんぴ', 'outros', 'Z9-RIPkuh8I'],
  ['sochin', 'Sōchin', '壮鎮', 'そうちん', 'outros', 'u4TQvHAbXq4'],
  ['meikyo', 'Meikyō', '明鏡', 'めいきょう', 'outros', 'svP5eH-ciIY'],
  ['jiin', "Ji'in", '慈陰', 'じいん', 'outros', 'iIRTA7gf4eo'],
  ['jion', 'Jion', '慈恩', 'じおん', 'outros', 'HCPCqsosrOo'],
  ['jitte', 'Jitte', '十手', 'じって', 'outros', 'mBJkLdrO4wI'],
  ['hangetsu', 'Hangetsu', '半月', 'はんげつ', 'outros', '2_lMaSjwcyI'],
  ['gankaku', 'Gankaku', '岩鶴', 'がんかく', 'outros', 'OQqX0sqFkp8'],
  ['chinte', 'Chinte', '珍手', 'ちんて', 'outros', 'Jviyvxq93uQ'],
  [
    'nijushiho',
    'Nijūshiho',
    '二十四歩',
    'にじゅうしほ',
    'outros',
    'YCwYb5RYYFg',
    'Colorado Karate Club',
  ],
  ['unsu', 'Unsu', '雲手', 'うんす', 'outros', 'MuVlLm8qMQI'],
  ['wankan', 'Wankan', '王冠', 'わんかん', 'outros', 'GHA7p6RntTk'],
].map(([id, name, kanji, kana, family, videoId, performer = 'Sensei Soon Pretorius']) => ({
  id,
  name,
  kanji,
  kana,
  family,
  animated: false,
  videos: [
    {
      id: videoId,
      title: name + ' · demonstração',
      author: performer + ' · crédito de karate.dev',
      source: 'https://karate.dev/kata',
    },
  ],
}));

export const KATA_LIBRARY = [...heian, ...references];
export const studyKataById = (id) => KATA_LIBRARY.find((kata) => kata.id === id);
export const kataStudyHref = (id) => './library.html?kata=' + encodeURIComponent(id) + '#kata';
