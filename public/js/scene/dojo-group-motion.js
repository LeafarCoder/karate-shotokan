import { getSeq } from '../core/techniques.js';
import { evalSeq, seqDuration } from '../core/animation.js';
import { dojoPracticeJoints } from './dojo-practice-joints.js';

// Two staggered rows leave both the central lesson and the garden entrance clear.
export const DOJO_GROUP_STUDENTS = [
  {
    id: 'oi-front',
    technique: 'oi',
    position: [-5.1, 0, -4.8],
    scale: 0.96,
    phase: 0.12,
    speed: 0.82,
    pause: 0.85,
    skin: 0xcc9977,
    hair: 0x29231e,
    belt: 0xc07b36,
  },
  {
    id: 'oi-rear',
    technique: 'oi',
    position: [-7.6, 0, -4.8],
    scale: 1.01,
    phase: 1.48,
    speed: 0.88,
    pause: 1.15,
    skin: 0x9d7158,
    hair: 0x211c19,
    belt: 0x3e6b45,
  },
  {
    id: 'age-front',
    technique: 'age_uke',
    position: [-5.1, 0, -7.0],
    scale: 0.91,
    phase: 2.12,
    speed: 0.78,
    pause: 1.05,
    skin: 0xd7ac89,
    hair: 0x4c3827,
    belt: 0x375c86,
  },
  {
    id: 'age-rear',
    technique: 'age_uke',
    position: [-7.6, 0, -7.0],
    scale: 0.98,
    phase: 3.66,
    speed: 0.85,
    pause: 0.7,
    skin: 0xb88b6d,
    hair: 0x31271e,
    belt: 0x6a4b30,
  },
];
const sequences = new Map(
  ['oi', 'age_uke'].map((id) => {
    const frames = getSeq(id, id === 'oi' ? 'te' : 'uke', 'chudan');
    return [id, { frames, duration: seqDuration(frames) }];
  }),
);

export function sampleDojoGroupStudent(index, elapsed, resting = false) {
  const student = DOJO_GROUP_STUDENTS[index];
  const { frames, duration } = sequences.get(student.technique);
  const period = duration + student.pause;
  // Slightly changing pace keeps repeated cycles from landing on a shared beat.
  const clock = elapsed * student.speed + student.phase + 0.07 * Math.sin(elapsed * 0.37 + index);
  const local = resting ? 0 : ((clock % period) + period) % period;
  const sample = evalSeq(frames, local < duration ? local : 0);
  return {
    joints: dojoPracticeJoints(sample.pose),
    technique: student.technique,
    phase: local >= duration ? 'rest' : sample.label,
    moving: !resting && local < duration && sample.moving,
    localTime: local,
  };
}
