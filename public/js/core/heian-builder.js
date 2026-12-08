import { rotY } from './math.js';
import { ft, YOI, P } from './poses.js';
import { F, fixAxes } from './techniques.js';
import { placeIn } from './kata.js';
import { HEIAN_TECHNIQUES } from '../data/heian-techniques.js';
import { rawHeianPose as rawPose, heianHands as hands } from './heian-poses.js';

const STANCE_NAMES = {
  zen: 'Zenkutsu-dachi',
  kok: 'Kōkutsu-dachi',
  kiba: 'Kiba-dachi',
  closed: 'Heisoku-dachi',
  kosa: 'Kosa-dachi',
  one: 'Ippon-ashi-dachi',
  renoji: 'Renoji-dachi',
};
const SIDE = { L: ['Hidari', 'ひだり', '左'], R: ['Migi', 'みぎ', '右'] };
export function buildHeianVariant(definition, openingModel, openingInfo) {
  const frames = openingModel.frames.slice(0, 5).map((f) => ({ ...f, p: { ...f.p } }));
  frames[3].p.label = definition.name;
  const steps = [{ k: 0, first: 0, last: 4, c: [0, 0] }];
  const info = [{ ...openingInfo, how: openingInfo.how.replace('Heian Shodan', definition.name) }];
  let feet = { L: frames[4].p.L.p, R: frames[4].p.R.p },
    c = [0, 0],
    facing = 0;
  definition.moves.forEach((move, index) => {
    const n = index + 1,
      first = frames.length;
    let raw = rawPose(move),
      nextC = c;
    if (move.travel !== 'still') {
      let support =
        move.travel === 'close'
          ? move.front
          : (move.travel === 'kick' ? move.active : move.front) === 'L'
            ? 'R'
            : 'L';
      if (feet[support][1] > 0.12) support = support === 'L' ? 'R' : 'L';
      const local = rotY(raw[support].p, move.yaw);
      nextC = [feet[support][0] - local[0], feet[support][2] - local[2]];
      if (move.travel === 'slide') nextC = [c[0] + (move.active === 'L' ? 0.4 : -0.4), c[1]];
    }
    let technique = HEIAN_TECHNIQUES[move.tech];
    if (move.tech === 'zuki' && move.stance === 'zen') {
      const reverse = move.front !== move.active;
      technique = [
        reverse ? 'Chūdan gyaku-zuki' : 'Chūdan oi-zuki',
        reverse ? '中段逆突き' : '中段追い突き',
        reverse ? 'ちゅうだん ぎゃくづき' : 'ちゅうだん おいづき',
        technique[3],
      ];
    }
    const side = SIDE[move.active];
    const label = side[0] + ' ' + technique[0];
    let target = P(placeIn({ ...raw, label }, move.yaw, nextC));
    if (move.travel === 'still') target = { ...target, L: frames.at(-1).p.L, R: frames.at(-1).p.R };
    if (move.travel === 'kick' && move.tech !== 'chamber') {
      frames.push(
        F(
          P(placeIn({ ...rawPose(move, true), label: 'Elevar o joelho' }, move.yaw, nextC)),
          0.35,
          0.08,
        ),
      );
      if (move.tech === 'mikazuki') {
        const arc = rawPose(move);
        arc[move.active].p = [move.active === 'L' ? 0.48 : -0.48, 0.88, 0.36];
        frames.push(F(P(placeIn({ ...arc, label: 'Arco do pontapé' }, move.yaw, nextC)), 0.22, 0));
      }
    } else if (move.tech === 'stamp-empi') {
      const lift = {
        ...raw,
        L: { ...raw.L, p: raw.L.p.slice() },
        R: { ...raw.R, p: raw.R.p.slice() },
      };
      lift[move.active].p[1] = 0.45;
      frames.push(F(P(placeIn({ ...lift, label: 'Elevar o joelho' }, move.yaw, nextC)), 0.45, 0));
    } else if (move.spin || move.travel === 'jump') {
      const middle = {
        ...raw,
        pel: raw.pel.slice(),
        L: { ...raw.L, p: raw.L.p.slice() },
        R: { ...raw.R, p: raw.R.p.slice() },
      };
      if (move.travel === 'jump') {
        middle.pel[1] += 0.34;
        middle.L.p[1] += 0.48;
        middle.R.p[1] += 0.48;
      }
      frames.push(
        F(
          P(
            placeIn(
              { ...middle, label: move.travel === 'jump' ? 'Salto e rotação' : 'Rodar' },
              (facing + move.yaw) / 2,
              nextC,
            ),
          ),
          0.55,
          0,
        ),
      );
    } else if (move.tech === 'grab-zuki' || move.sweep) {
      frames.push(
        F(
          P(
            placeIn(
              {
                ...raw,
                ...hands(move.sweep ? 'nagashi-gedan' : 'shuto'),
                label: 'Mão aberta e controlo',
              },
              move.yaw,
              nextC,
            ),
          ),
          0.9,
          0.15,
        ),
      );
    }
    const kiai = definition.kiai.includes(n);
    frames.push({
      ...F(
        { ...target, label: kiai ? 'Kiai!' : label },
        move.slow ? 1.1 : move.travel === 'still' ? 0.3 : 0.6,
        kiai ? 0.85 : 0.35,
        { kime: true },
      ),
      kiai,
    });
    steps.push({ k: n, first, last: frames.length - 1, c: nextC });
    info.push({
      num: 'Movimento ' + n,
      n,
      rom: label,
      kj: side[2] + technique[1],
      kana: side[1] + ' ' + technique[2],
      st: STANCE_NAMES[move.stance],
      dir: direction(move.yaw),
      how: technique[3],
      pts: [
        move.travel === 'still'
          ? 'Mantém os pés e trabalha a coordenação dos braços.'
          : 'Olha na direção do movimento antes de deslocar os pés.',
        kiai
          ? 'Termina com kiai e mantém o zanshin.'
          : 'Coordena a técnica com a chegada à posição.',
      ],
      kiai,
      strike: move.travel === 'kick' ? move.active + 'F' : move.active + 'H',
      hikite: null,
    });
    // A kick finishes at extension, then folds before the next step/turn.
    // Never sweep an extended leg straight across the torso into a new stance.
    if (move.travel === 'kick' && !['chamber', 'hiza'].includes(move.tech)) {
      const retracted = P(
        placeIn({ ...rawPose(move, true), label: 'Recolher a perna' }, move.yaw, nextC),
      );
      frames.push(F(retracted, 0.32, 0.08));
      feet = { L: retracted.L.p, R: retracted.R.p };
    } else feet = { L: target.L.p, R: target.R.p };
    c = nextC;
    facing = move.yaw;
  });
  const last = frames.length;
  const ready = {
    pel: [0, 0.91, 0, 0],
    L: ft(0.15, 0, 20),
    R: ft(-0.15, 0, -20),
    LH: YOI(1),
    RH: YOI(-1),
    label: 'Yame',
  };
  const closeAt = [feet.R[0] + 0.15, feet.R[2]];
  frames.push(F(P(placeIn(ready, Math.round(facing / 360) * 360, closeAt)), 1, 1.2));
  steps.push({ k: definition.moves.length + 1, first: last, last, c: closeAt });
  info.push({
    num: 'Yame',
    rom: 'Yame',
    kj: '止め',
    kana: 'やめ',
    st: 'Hachiji-dachi',
    dir: 'Frente',
    how: 'Volta à posição de preparação e mantém a atenção antes da saudação final.',
    pts: ['Respira com calma e mantém o zanshin.'],
    strike: null,
    hikite: null,
  });
  const fixed = fixAxes(frames);
  let time = 0;
  fixed.forEach((f) => {
    f.t0 = time;
    f.ta = time + f.t;
    time = f.ta + f.h;
  });
  steps.forEach((s) => {
    s.tB = fixed[s.first].t0;
    s.tA = fixed[s.last].ta;
  });
  const opening = {
    ...openingModel.opening,
    cues: openingModel.opening.cues.map((cue, i) =>
      i === 1 ? { ...cue, text: definition.kana, label: definition.name } : { ...cue },
    ),
  };
  return { model: { frames: fixed, steps, opening, total: time }, info };
}
function direction(yaw) {
  return (
    {
      0: 'Frente',
      45: 'Diagonal frente-esquerda',
      90: 'Esquerda',
      135: 'Diagonal trás-esquerda',
      180: 'Trás',
      225: 'Diagonal trás-direita',
      270: 'Direita',
      315: 'Diagonal frente-direita',
    }[((yaw % 360) + 360) % 360] || 'Rotação'
  );
}
