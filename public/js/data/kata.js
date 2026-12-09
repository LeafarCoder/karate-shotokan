import { HEIAN_MOVES } from '../core/kata.js';
import { SIDE } from './techniques.js';

const KT = {
  gb: ['gedan-barai', '下段払い', 'げだんばらい'],
  oz: ['chūdan oi-zuki', '中段追い突き', 'ちゅうだん おいづき'],
  au: ['jōdan age-uke', '上段上げ受け', 'じょうだん あげうけ'],
  tt: ['tettsui-uchi', '鉄槌打ち', 'てっついうち'],
  su: ['chūdan shutō-uke', '中段手刀受け', 'ちゅうだん しゅとううけ'],
};
const COUNT = [
  'ようい',
  'いち',
  'に',
  'さん',
  'し',
  'ご',
  'ろく',
  'しち',
  'はち',
  'く',
  'じゅう',
  'じゅういち',
  'じゅうに',
  'じゅうさん',
  'じゅうし',
  'じゅうご',
  'じゅうろく',
  'じゅうしち',
  'じゅうはち',
  'じゅうく',
  'にじゅう',
  'にじゅういち',
  'やめ',
];
// The final entry in COUNT is the closing command for Heian Shodan.
export const kataCountKana = (step) => (step <= 21 ? COUNT[step] : 'にじゅう' + COUNT[step - 20]);
const COUNT_ROM = [
  '',
  'ichi',
  'ni',
  'san',
  'shi',
  'go',
  'roku',
  'shichi',
  'hachi',
  'ku',
  'jū',
  'jū-ichi',
  'jū-ni',
  'jū-san',
  'jū-shi',
  'jū-go',
  'jū-roku',
  'jū-shichi',
  'jū-hachi',
  'jū-ku',
  'ni-jū',
  'ni-jū-ichi',
  '',
];
const ST_NAME = { zen: 'zenkutsu-dachi', kok: 'kōkutsu-dachi' };
const KTXT = {
  1: [
    'Esquerda (roda 90°)',
    'Olha primeiro para a esquerda. O pé esquerdo sai para a esquerda e o direito fica no sítio, a servir de eixo. Durante o passo, o punho esquerdo sobe junto à orelha direita e o braço direito estica-se em baixo; quando o pé assenta, o braço esquerdo varre para baixo.',
    [
      'O olhar chega antes do corpo.',
      'O punho termina um a dois punhos acima do joelho da frente.',
      'Ancas em hanmi, a 45°; a mão direita faz hikite.',
    ],
  ],
  2: [
    'Esquerda (avança)',
    'Avança o pé direito, passando junto ao esquerdo. A mão esquerda estica-se à frente, à altura do peito, e recua para hikite no momento em que o punho direito sai.',
    [
      'As ancas mantêm a mesma altura durante o passo.',
      'Punho e pé chegam ao mesmo tempo.',
      'Alvo: plexo solar.',
    ],
  ],
  3: [
    'Direita (roda 180°)',
    'Roda 180° para a direita. O pé direito desloca-se para o lado oposto e o esquerdo fica, a rodar sobre a planta. Prepara o braço direito junto à orelha esquerda durante a rotação e varre ao assentar.',
    [
      'Olha antes de rodar.',
      'O pé que se move passa junto ao pé de apoio.',
      'Termina em hanmi, igual ao movimento 1 mas do outro lado.',
    ],
  ],
  4: [
    'Direita (no sítio)',
    'O pé direito recua meio passo enquanto o punho direito sobe, passa junto à orelha esquerda e por cima da cabeça. O pé volta à frente e o punho desce em arco, como um martelo, com a base do punho.',
    [
      'A superfície de impacto é a base do punho, do lado do mindinho.',
      'Termina com o cotovelo ligeiramente dobrado, punho à altura do ombro.',
      'Algumas escolas fazem este movimento sem mexer os pés; confirma com o teu sensei.',
    ],
  ],
  5: [
    'Direita (avança)',
    'Avança o pé esquerdo e faz oi-zuki esquerdo: o mesmo que o movimento 2, para o outro lado.',
    [
      'A mão direita estica-se à frente durante o passo e recua em hikite.',
      'Punho e pé chegam juntos.',
    ],
  ],
  6: [
    'Frente (roda 90°)',
    'Roda 90° para a esquerda e entra na linha central do embusen. O pé esquerdo desloca-se para a frente e o direito serve de eixo. Gedan-barai esquerdo.',
    ['A partir daqui o kata sobe pela linha central.', 'Ancas em hanmi.'],
  ],
  7: [
    'Frente (avança)',
    'Primeiro, a mão esquerda abre-se e sobe até à frente da testa. Depois avança o pé direito: o punho direito sobe por baixo da mão esquerda, os braços cruzam-se e trocam, e o direito termina em age-uke.',
    [
      'Antebraço em diagonal, a um punho da testa.',
      'O punho fica mais alto que o cotovelo.',
      'A mão que desce faz hikite.',
    ],
  ],
  8: [
    'Frente (avança)',
    'Avança o pé esquerdo. O braço direito desce à frente enquanto o esquerdo sobe por baixo dele. Age-uke esquerdo.',
    ['Os braços cruzam-se à frente da cara.', 'No fim, o antebraço roda para fora.'],
  ],
  9: [
    'Frente (avança)',
    'Avança o pé direito e faz age-uke direito, com kiai.',
    ['Primeiro kiai do kata.', 'O kiai sai do abdómen, curto e forte.'],
  ],
  10: [
    'Direita (roda 270°)',
    'A rotação mais longa do kata. Olha por cima do ombro esquerdo e roda 270° pela esquerda, pelas costas, com o pé direito como eixo. A meio, os pés quase se juntam; depois o pé esquerdo sai e fazes gedan-barai esquerdo.',
    ['Olha primeiro, roda depois.', 'Mantém as ancas baixas durante a rotação.'],
  ],
  11: ['Direita (avança)', 'Avança o pé direito e faz oi-zuki direito.', ['Igual ao movimento 2.']],
  12: [
    'Esquerda (roda 180°)',
    'Roda 180° para a direita; o pé direito desloca-se. Gedan-barai direito.',
    ['Igual ao movimento 3.'],
  ],
  13: [
    'Esquerda (avança)',
    'Avança o pé esquerdo e faz oi-zuki esquerdo.',
    ['Igual ao movimento 5.'],
  ],
  14: [
    'Trás (roda 90°)',
    'Roda 90° para a esquerda, para a linha central, agora virado para o ponto de partida. O pé esquerdo desloca-se. Gedan-barai esquerdo.',
    ['O pé direito é o eixo.', 'O kata desce agora pela linha central.'],
  ],
  15: [
    'Trás (avança)',
    'Avança o pé direito e faz oi-zuki direito.',
    ['Os movimentos 15, 16 e 17 são três socos seguidos.'],
  ],
  16: [
    'Trás (avança)',
    'Avança o pé esquerdo e faz oi-zuki esquerdo.',
    ['Os movimentos 16 e 17 fazem-se mais depressa, quase seguidos.'],
  ],
  17: [
    'Trás (avança)',
    'Avança o pé direito e faz oi-zuki direito, com kiai.',
    ['Segundo kiai.', 'Terminas perto do ponto onde começaste.'],
  ],
  18: [
    'Esquerda (roda 270°)',
    'Roda 270° pela esquerda com o pé direito como eixo. O pé esquerdo sai para a esquerda e entras em kōkutsu-dachi com shutō-uke esquerdo.',
    [
      'Cerca de 70% do peso na perna de trás.',
      'A mão de trás fica de palma para cima, junto ao plexo solar.',
    ],
  ],
  19: [
    'Diagonal frente-esquerda (45°)',
    'O pé direito avança em diagonal, 45° para a direita, passando junto ao esquerdo. Shutō-uke direito.',
    ['Mão de bloqueio à altura do ombro.', 'Mantém o hanmi da posição recuada.'],
  ],
  20: [
    'Direita (roda 135°)',
    'Roda 135° para a direita; o pé direito desloca-se. Shutō-uke direito.',
    ['Olha primeiro.', 'O pé esquerdo fica como eixo.'],
  ],
  21: [
    'Diagonal frente-direita (45°)',
    'O pé esquerdo avança em diagonal, 45° para a esquerda. Shutō-uke esquerdo.',
    ['Último movimento do kata.', 'Fica em zanshin, atento, antes do yame.'],
  ],
};
const KATA_INFO = [
  {
    num: 'Rei · Yōi',
    rom: 'Saudação e preparação',
    kj: '礼・用意',
    kana: 'ようい',
    st: 'Musubi-dachi → Hachiji-dachi',
    dir: 'Frente',
    how: 'Começa em musubi-dachi, com os calcanhares juntos e as mãos abertas junto às coxas. Inclina o tronco em rei e diz «oss». Volta à posição vertical, anuncia «Heian Shodan» e abre os pés para hachiji-dachi, fechando os punhos em yōi.',
    pts: [
      'Inclina-te pela anca, mantendo o pescoço alinhado com o tronco.',
      'Respiração calma antes do primeiro movimento.',
    ],
    strike: null,
    hikite: null,
  },
];
HEIAN_MOVES.forEach(([n, st, side, hs]) => {
  const sd = side === 'L' ? SIDE.hidari : SIDE.migi,
    t = KT[hs],
    x = KTXT[n];
  const a = side === 'L' ? 'LH' : 'RH',
    b = side === 'L' ? 'RH' : 'LH';
  KATA_INFO.push({
    num: 'Movimento ' + n,
    n,
    rom: sd.rom + ' ' + t[0],
    kj: sd.kj + t[1],
    kana: sd.kana + ' ' + t[2],
    st: sd.rom + ' ' + (n === 4 ? 'renoji-dachi' : ST_NAME[st]),
    dir: x[0],
    how: x[1],
    pts: x[2],
    kiai: n === 9 || n === 17,
    strike: a,
    hikite: hs === 'su' ? null : b,
  });
});
KATA_INFO.push({
  num: 'Yame',
  rom: 'Yame',
  kj: '止め',
  kana: 'やめ',
  st: 'Hachiji-dachi',
  dir: 'Frente',
  how: 'O pé esquerdo recua e voltas a hachiji-dachi, virado para a frente, no ponto onde começaste. Depois, musubi-dachi e rei.',
  pts: [
    'Se não acabares no ponto de partida, os passos foram longos ou curtos demais.',
    'Mantém o zanshin até à saudação final.',
  ],
  strike: null,
  hikite: null,
});

export { COUNT, COUNT_ROM, KATA_INFO };
