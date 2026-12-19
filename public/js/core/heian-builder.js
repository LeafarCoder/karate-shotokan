import { rotY } from './math.js';
import { ft, YOI, P, HK, W } from './poses.js';
import { F, fixAxes } from './techniques.js';
import { placeIn } from './kata.js';
import { preparationHands, stampLift, jumpPhases, wristEscape } from './heian-phases.js';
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
      if (move.travel === 'advance') {
        const offset = rotY([0, 0, 0.12], move.yaw);
        nextC = [c[0] + offset[0], c[1] + offset[2]];
      }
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
    if (move.keepUpper) {
      const previous = frames.at(-1).p;
      raw.pel[3] = previous.pel[3] - move.yaw;
      raw.cy = previous.cy;
      raw.head = previous.head - move.yaw;
    }
    let target = P(placeIn({ ...raw, label }, move.yaw, nextC));
    if (move.keepUpper) {
      const previous = frames.at(-1).p;
      target.LH = { ...previous.LH };
      target.RH = { ...previous.RH };
    }
    if (move.travel === 'still') target = { ...target, L: frames.at(-1).p.L, R: frames.at(-1).p.R };
    const previous = frames.at(-1).p;
    const positioned = (pose, label, yaw = move.yaw) => ({
      ...P(placeIn({ ...pose, label }, yaw, nextC)),
      kataPivot: pose.kataPivot,
    });
    const keepKickGuard = (pose) =>
      ['mae', 'mae-high'].includes(move.tech)
        ? { ...pose, LH: previous.LH, RH: previous.RH, kihonArms: true }
        : pose;
    target = keepKickGuard(target);
    if (move.pivotFoot) {
      frames.push(
        F(
          {
            ...target,
            LH: HK(1),
            RH: W([-0.3, 0.68, 0.26], [-1, 0, 0], [0, 1, 0]),
            closeChamber: true,
            kataPivot: move.pivotFoot,
            label: 'Rodar sobre o pé de apoio',
          },
          0.6,
          0,
        ),
      );
    } else if (move.travel === 'kick' && move.tech !== 'chamber') {
      frames.push(F(keepKickGuard(positioned(rawPose(move, true), 'Elevar o joelho')), 0.35, 0.08));
      if (move.tech === 'mikazuki') {
        const arc = rawPose(move);
        arc[move.active].p = [0.55, 1.08, -0.28];
        frames.push(F(positioned(arc, 'Arco exterior do pontapé'), 0.22, 0));
      }
    } else if (move.tech === 'stamp-empi') {
      frames.push(
        F(
          positioned(
            { ...stampLift(raw, move), kataPivot: move.active === 'L' ? 'R' : 'L' },
            'Joelho junto à perna de apoio',
          ),
          0.45,
          0,
        ),
      );
    } else if (move.travel === 'jump') {
      const [crouch, tuck, descent] = jumpPhases(raw);
      frames.push({
        ...F(positioned(crouch, 'Flexão para impulsionar', facing), 0.25, 0),
        armArc: { stagger: 0.18 },
      });
      frames.push(
        F(
          positioned(
            { ...tuck, kataPivot: 'pel' },
            'Salto: recolher os dois joelhos',
            (facing + move.yaw) / 2,
          ),
          0.3,
          0,
        ),
      );
      frames.push(F(positioned(descent, 'Preparar a aterragem', move.yaw), 0.2, 0));
    } else if (move.spin) {
      // Withdraw the pressing hand first. Leave the spear hand extended
      // until it has cleared the jacket on the way behind the back.
      frames.push({
        ...F(
          positioned(wristEscape(raw), 'Libertar o pulso por trás das costas', facing + 90),
          0.4,
          0,
        ),
        armArc: { L: 24, shoulder: true, stagger: -0.3, extension: { R: 0.55 } },
      });
      frames.push(
        F(positioned({ ...raw, kataPivot: 'pel' }, 'Rodar e abrir o braço', move.yaw - 90), 0.4, 0),
      );
    } else if (move.tech === 'grab-zuki' || move.sweep) {
      const sweep = rawPose({
        ...move,
        tech: 'nagashi-gedan',
        stance: 'zen',
        active: move.active === 'L' ? 'R' : 'L',
      });
      frames.push(
        F(
          positioned(
            move.sweep ? { ...sweep, kataPivot: 'pel' } : { ...raw, ...hands('shuto') },
            'Mão aberta e controlo',
          ),
          0.65,
          0.1,
        ),
      );
    } else {
      const prep = preparationHands(move);
      if (prep) {
        const frame = F(positioned({ ...raw, ...prep }, 'Preparar a técnica'), 0.3, 0);
        // Allow the rising knife hand to pass in front of the other
        // forearm when unfolding the paired guard after the side kick.
        if (move.tech === 'shuto' && previous.authoredLegAxes)
          frame.armArc = move.active === 'L' ? { L: 48, R: -25 } : { L: 25, R: -48 };
        // Uncross the spear-hand guard before lifting the knife hand.
        if (move.tech === 'shuto' && definition.moves[index - 1]?.tech === 'nukite')
          frame.armArc = { L: 30, R: -30, shoulder: true, stagger: 0.29 };
        // Give the thumb room as the crossed hands start to press down.
        if (move.tech === 'osae') frame.armArc = { L: -5, R: 6, shoulder: true };
        // Clear the stacked fists when leaving mizu-gamae.
        if (move.tech === 'uchi' && definition.moves[index - 1]?.tech === 'mizu')
          frame.armArc = move.active === 'L' ? { L: 32 } : { R: -32 };
        frames.push(frame);
      }
    }
    const kiai = definition.kiai.includes(n);
    frames.push({
      ...F(
        { ...target, label: kiai ? 'Kiai!' : label },
        move.slow ? 1.1 : move.travel === 'still' ? 0.3 : 0.6,
        kiai ? 0.85 : 0.35,
        { kime: true },
      ),
      ...(['empi', 'empi-palm'].includes(move.tech) && {
        leadingArm: move.active === 'L' ? 'R' : 'L',
      }),
      // Spread the arms before folding the pressing hand under nukite.
      ...(move.tech === 'nukite' &&
        definition.moves[index + 1]?.spin && {
          armArc: { L: 20, R: -35, shoulder: true, stagger: -0.16 },
        }),
      // Lead slightly with the left hand on the rise so its tucked thumb
      // clears the right cuff before the wrists cross in jūji-uke.
      ...(['juji-high', 'osae'].includes(move.tech) && {
        armArc: {
          L: 15,
          R: move.tech === 'osae' ? -25 : -38,
          shoulder: true,
          stagger: move.tech === 'juji-high' ? -0.05 : 0,
        },
      }),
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
      how: move.keepUpper
        ? 'Junta os pés em heisoku-dachi, mantendo a combinação dos braços e a direção do olhar.'
        : move.sweep
          ? 'Executa a passagem de mão aberta em zenkutsu-dachi e transfere o peso para trás, terminando em manji-gamae e kōkutsu-dachi.'
          : technique[3],
      pts: [
        ...(move.kickLevel === 'jodan'
          ? ['Pontapé dirigido ao nível da cabeça; conserva a guarda anterior.']
          : []),
        move.travel === 'still'
          ? 'Mantém os pés e trabalha a coordenação dos braços.'
          : 'Olha na direção do movimento antes de deslocar os pés.',
        kiai
          ? 'Termina com kiai e mantém o zanshin.'
          : 'Coordena a técnica com a chegada à posição.',
      ],
      kiai,
      strike:
        move.tech === 'hiza'
          ? move.active + 'K'
          : ['empi', 'empi-palm', 'stamp-empi'].includes(move.tech)
            ? move.active + 'E'
            : move.tech === 'shuto-high'
              ? 'RH'
              : move.travel === 'kick'
                ? move.active + 'F'
                : move.active + 'H',
      hikite: null,
    });
    // A kick finishes at extension, then folds before the next step/turn.
    // Never sweep an extended leg straight across the torso into a new stance.
    if (move.travel === 'kick' && !['chamber', 'hiza'].includes(move.tech)) {
      const recoil = rawPose(move, true);
      if (move.tech === 'mikazuki') {
        recoil.pel[3] = 180;
        recoil[move.active].p = [0.28, 0.6, -0.36];
        recoil[move.active + 'K'] = [0, 0, -1];
        recoil[move.active === 'L' ? 'R' : 'L'].d = [0, 0, -1];
      }
      const retracted = keepKickGuard(positioned(recoil, 'Recolher a perna'));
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
