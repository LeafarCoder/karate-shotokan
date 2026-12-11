import { getSeq } from '../core/techniques.js';
import { evalSeq, seqDuration } from '../core/animation.js';
import { dojoPracticeJoints } from './dojo-practice-joints.js';

const pairs = [
  {
    id: 'high',
    x: 6.45,
    defence: 'age_uke',
    level: 'jodan',
    phase: 0.38,
    speed: 0.8,
    pause: 0.95,
    scale: 0.96,
    belts: [0xc07832, 0x3e704b],
  },
  {
    id: 'middle',
    x: 7.95,
    defence: 'soto_uke',
    level: 'chudan',
    phase: 2.64,
    speed: 0.86,
    pause: 1.25,
    scale: 0.94,
    belts: [0x345f8a, 0x744c2e],
  },
];
// Both partners share the same preparation, contact hold, recovery and rest beats.
// The two pairs have different clocks, so they never move as one formation.
function partnerSequence(source, attack) {
  const indices = attack ? [0, 1, 2, 3, 4] : [0, 1, 2, 0, 0];
  const times = [0, 0.55, 0.38, 0.65, 0.55],
    holds = [1, 0, 0.65, 0, 0.6];
  return indices.map((index, i) => ({ ...source[index], t: times[i], h: holds[i] }));
}
const drills = pairs.map((pair) => {
  const attack = partnerSequence(getSeq('oi', 'te', pair.level), true);
  const defend = partnerSequence(getSeq(pair.defence, 'uke', pair.level), false);
  return { attack, defend, duration: seqDuration(attack) };
});
export const DOJO_PARTNER_STUDENTS = pairs.flatMap((pair, pairIndex) =>
  ['attacker', 'defender'].map((role, roleIndex) => ({
    id: `${pair.id}-${role}`,
    pair: pairIndex,
    role,
    technique: role === 'attacker' ? 'oi' : pair.defence,
    // Close drill distance, with a slight lateral stagger to clear the lead feet.
    position: [pair.x + (role === 'defender' ? 0.16 : 0), 0, role === 'attacker' ? -2.75 : -1.25],
    yaw: role === 'attacker' ? 0 : Math.PI,
    scale: pair.scale,
    skin: [0xc99573, 0x956a50, 0xd4a17d, 0xb68565][pairIndex * 2 + roleIndex],
    hair: [0x31271e, 0x231e1a, 0x493729, 0x27221e][pairIndex * 2 + roleIndex],
    belt: pair.belts[roleIndex],
  })),
);

export function sampleDojoPartner(index, elapsed, resting = false) {
  const student = DOJO_PARTNER_STUDENTS[index],
    pair = pairs[student.pair],
    drill = drills[student.pair];
  const clock = elapsed * pair.speed + pair.phase + 0.06 * Math.sin(elapsed * 0.31 + student.pair);
  const period = drill.duration + pair.pause;
  const local = resting ? 0 : ((clock % period) + period) % period;
  const sample = evalSeq(
    student.role === 'attacker' ? drill.attack : drill.defend,
    local < drill.duration ? local : 0,
  );
  return {
    joints: dojoPracticeJoints(sample.pose),
    technique: student.technique,
    phase:
      local >= drill.duration
        ? 'rest'
        : ['guard', 'prepare', 'attack-block', 'recover', 'guard'][sample.idx],
    moving: !resting && local < drill.duration && sample.moving,
    localTime: local,
  };
}
