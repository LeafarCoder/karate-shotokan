// Full Dōjō Kun wording: JKF / JKA. Display order is right to left on the wall.
export const DOJO_KUN = [
  {
    id: 'character',
    title: 'Aperfeiçoar o caráter',
    japanese: '人格完成に努むること',
    reading: 'Jinkaku kansei ni tsutomuru koto',
    description:
      'Treinar também a forma de ser: agir com honestidade, humildade e responsabilidade, dentro e fora do dojo.',
  },
  {
    id: 'sincerity',
    title: 'Ser sincero',
    japanese: '誠の道を守ること',
    reading: 'Makoto no michi o mamoru koto',
    description:
      'Seguir o caminho da sinceridade. Ser fiel à palavra dada e aos princípios do treino, mesmo quando é difícil.',
  },
  {
    id: 'effort',
    title: 'Cultivar o espírito de esforço',
    japanese: '努力の精神を養うこと',
    reading: 'Doryoku no seishin o yashinau koto',
    description:
      'Praticar com empenho e perseverança. O progresso nasce do esforço regular e da vontade de aprender.',
  },
  {
    id: 'respect',
    title: 'Respeitar os outros',
    japanese: '礼儀を重んずること',
    reading: 'Reigi o omonzuru koto',
    description:
      'Dar valor à cortesia e ao respeito. Cuidar dos parceiros, ouvir quem ensina e tratar todas as pessoas com consideração.',
  },
  {
    id: 'self-control',
    title: 'Desenvolver o autocontrolo',
    japanese: '血気の勇を戒むること',
    reading: 'Kekki no yū o imashimuru koto',
    description:
      'Conter a impulsividade e abster-se de comportamentos violentos. A capacidade de lutar exige discernimento para evitar o conflito.',
  },
];

export const DOJO_SOURCES = [
  { title: 'JKA · Os cinco princípios', url: 'https://www.jka.or.jp/en/about-jka/philosophy/' },
  {
    title: 'JKF · Texto japonês do Dōjō Kun',
    url: 'https://www.jkf.ne.jp/karate-word/kw-karatedogojokun',
  },
  {
    title: 'JKA · Gichin Funakoshi',
    url: 'https://www.jka.or.jp/en/about-jka/supreme-master-funakoshi-gichin/',
  },
];

export const FUNAKOSHI = {
  id: 'funakoshi',
  title: 'Gichin Funakoshi',
  japanese: '船越 義珍',
  reading: '1868–1957 · Okinawa, Japão',
  paragraphs: [
    'Professor de Okinawa e fundador do Shotokan, Gichin Funakoshi foi uma figura central na divulgação do karaté no Japão continental. Em 1922, apresentou a arte em Tóquio e aí permaneceu a ensinar, ajudando a criar uma geração de praticantes e clubes universitários.',
    'O seu ensino e os seus livros ajudaram a organizar e difundir o karaté-dō como um caminho de educação do corpo e do caráter. O nome Shotokan vem de Shōtō, o pseudónimo literário de Funakoshi, e de kan, «casa» ou «salão».',
    'A sua influência vive também na importância dada à cortesia, ao aperfeiçoamento pessoal e à contenção. Os cinco princípios do Dōjō Kun, recitados em muitos dojos Shotokan, exprimem estes valores.',
  ],
};

export const KARATE_DO = {
  id: 'karate-do',
  title: 'Karate-dō',
  japanese: '空手道',
  reading: 'O caminho da mão vazia',
  paragraphs: [
    'Kara significa «vazio», te significa «mão» e dō significa «caminho». O treino une a aprendizagem técnica à formação do caráter.',
    'Karate ni sente nashi — «no karaté não há primeiro ataque» — é um dos vinte preceitos de Funakoshi. Recorda a orientação defensiva da arte e a responsabilidade de evitar a agressão.',
  ],
};
