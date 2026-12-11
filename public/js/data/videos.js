import { createIcon } from '../icons.js';
import { PRACTICE_VIDEOS, HEIAN_VIDEO_REFERENCES } from './practice-videos.js';

// Direct video references, researched 2026-12-08. The academy's own technique
// index identifies these demonstrations: https://mitglieder.kashun.de/technik-portal/
// Stance collection: https://shotokan-karatedo.org/Kihon/Dachi-Waza-Kihon.htm
// Kata reference: https://www.lskc.co.uk/vids.html
const academy = (id, title) => ({ id, title, author: 'Kashun · Karate Akademie Burgrieden' });
const stances = {
  id: '22DQ2eT6JMQ',
  title: 'Posições do Shotokan',
  author: 'Shotokan-Karatedo.org · demonstração de dez posições',
};
const basic = (seconds, title) => ({
  id: 'sf5KRe-VUp8',
  seconds,
  title,
  author: 'Ultimate Karate · demonstração por capítulos',
});
export const VIDEOS = {
  'heian-nidan': [
    {
      id: 'XYPY8k14uKU',
      title: 'Heian Nidan · demonstração',
      author: 'Daisuke Ueda · JKA',
      seconds: 157,
    },
  ],
  'heian-sandan': [
    {
      id: 'XYPY8k14uKU',
      title: 'Heian Sandan · demonstração',
      author: 'Daisuke Ueda · JKA',
      seconds: 354,
    },
  ],
  'heian-yondan': [
    {
      id: 'XYPY8k14uKU',
      title: 'Heian Yondan · demonstração',
      author: 'Daisuke Ueda · JKA',
      seconds: 530,
    },
  ],
  'heian-godan': [
    {
      id: 'XYPY8k14uKU',
      title: 'Heian Godan · demonstração',
      author: 'Daisuke Ueda · JKA',
      seconds: 759,
    },
  ],
  heisoku: [academy('TimpjogCOHg', 'Heisoku-dachi')],
  musubi: [stances],
  heiko: [
    { id: 'vV3L5iQ8CiU', title: 'Heikō-dachi', author: 'Heiko Dachi Shotokan Karate Stances' },
  ],
  hachiji: [academy('uAuaWCRwCeM', 'Hachiji-dachi')],
  zenkutsu: [academy('8QsXyAWGMNE', 'Zenkutsu-dachi')],
  kokutsu: [academy('R0I9_5RYznE', 'Kōkutsu-dachi')],
  kiba: [academy('htMlAK9_w-g', 'Kiba-dachi')],
  neko: [stances],
  sanchin: [stances],
  fudo: [stances],
  hangetsu: [stances],
  oi: [academy('jT2wSWVS7gQ', 'Oi-zuki')],
  gyaku: [academy('g8ZfmQmZ-Gc', 'Gyaku-zuki'), basic(92, 'Gyaku-zuki · execução')],
  kizami: [academy('PC68iT8bHgo', 'Kizami-zuki'), basic(64, 'Kizami-zuki · execução')],
  choku: [basic(9, 'Choku-zuki · execução')],
  age: [
    {
      id: 'hYI2GBDmN50',
      title: 'Age-zuki · soco ascendente',
      author: 'GMK Martial Arts · referência em Gōjū-ryū',
    },
  ],
  ura: [{ id: 'NrbODJYvKFs', title: 'Ura-zuki · execução', author: 'Martial Arts With Kuldeep' }],
  uraken: [academy('Bfj9hGv4AIA', 'Uraken-uchi')],
  shuto_uchi: [
    {
      id: 'p4J8Kk9bGlg',
      title: 'Shutō-uchi · golpe com a mão aberta',
      author: 'Escuela de Karate Online HK',
    },
  ],
  empi: [academy('3ln_b-ZFjjQ', 'Empi-uchi')],
  nukite: [academy('MPMA7d4b96o', 'Nukite · mão em lança')],
  gedan_barai: [academy('BiviXk7O6Jw', 'Gedan-barai'), basic(219, 'Gedan-barai · execução')],
  age_uke: [academy('A74lpWvTIGI', 'Age-uke'), basic(167, 'Age-uke · execução')],
  soto_uke: [academy('bAEqf81DceQ', 'Soto-uke'), basic(186, 'Soto-uke · execução')],
  uchi_uke: [academy('qXTEdLre-as', 'Uchi-uke'), basic(201, 'Uchi-uke · execução')],
  shuto_uke: [academy('3-5qDzN3qKs', 'Shutō-uke'), basic(238, 'Shutō-uke · execução')],
  juji_uke: [
    {
      id: 'p1eBkYovA0w',
      title: 'Jūji-uke · defesa em cruz',
      author: 'Fiore Tartaglia · HOW TO: JUJI UKE',
    },
  ],
  mae: [basic(256, 'Mae-geri · execução')],
  mawashi: [basic(335, 'Mawashi-geri · execução')],
  keage: [
    { id: 'dPJKkWwRgdM', title: 'Yoko-geri keage', author: 'Masao Kagawa · demonstração técnica' },
  ],
  kekomi: [
    { id: 't19qFxQVMKM', title: 'Yoko-geri kekomi', author: 'Masao Kagawa · demonstração técnica' },
  ],
  ushiro: [academy('TP8zcI8KWsA', 'Ushiro-geri'), basic(383, 'Ushiro-geri · execução')],
  'heian-shodan': [
    {
      id: 'bpUAkkrwNVs',
      title: 'Heian Shodan · kata completo',
      author: 'Referência da London Shotokan Karate Club',
    },
  ],
};

for (const [key, reference] of Object.entries(HEIAN_VIDEO_REFERENCES)) {
  (VIDEOS[key] ??= []).push(reference);
}
for (const reference of PRACTICE_VIDEOS) {
  for (const key of reference.techniques) (VIDEOS[key] ??= []).push(reference);
}

export function renderVideoLinks(container, key) {
  renderVideos(container, VIDEOS[key] || []);
}

export function renderVideos(container, videos) {
  container.replaceChildren();
  for (const video of videos) {
    const link = document.createElement('a');
    const url = new URL('https://www.youtube.com/watch');
    url.searchParams.set('v', video.id);
    if (video.seconds) url.searchParams.set('t', video.seconds + 's');
    link.href = url.href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.className = 'video-link';
    link.setAttribute('aria-label', `${video.title} — abrir no YouTube num novo separador`);
    const symbol = createIcon('external-link');
    const text = document.createElement('span');
    const title = document.createElement('b');
    title.textContent = video.title;
    const author = document.createElement('small');
    author.textContent = video.author;
    text.append(title, author);
    link.append(symbol, text);
    container.append(link);
  }
}
