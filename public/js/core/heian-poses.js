import { FRONT_STANCE as FRONT } from '../data/posture.js';
import { frontStance, frontStancePelvisZ } from './front-stance.js';
import { ft, air, W, HK } from './poses.js';
import { mirrorHands, maeFoot } from './technique-targets.js';
import { rotY } from './math.js';
import { mirrorIn } from './kata.js';

const STANCES = {
  zen: frontStance({ torsoYaw: 0 }),
  kok: {
    pel: [0, 0.8, -0.18, -35],
    L: ft(0.04, 0.38),
    R: ft(-0.04, -0.4, -90),
    LK: [0, 0, 1],
    RK: [-1, 0, 0.3],
  },
  kiba: {
    pel: [0, 0.78, 0, 0],
    L: ft(0.4, 0),
    R: ft(-0.4, 0),
    LK: [0.65, 0, 1],
    RK: [-0.65, 0, 1],
  },
  closed: { pel: [0, 0.97, 0, 0], L: ft(0.04, 0), R: ft(-0.04, 0) },
  kosa: { pel: [0, 0.68, 0, 0], L: ft(0.04, -0.12, 65), R: ft(-0.06, 0.13, 0) },
  renoji: { pel: [0, 0.85, 0, 0], L: ft(0.06, 0.13), R: ft(-0.06, -0.13, -70) },
};
export { heianHands } from './heian-targets.js';
import { heianHands } from './heian-targets.js';

export function rawHeianPose(move, chamber = false) {
  const { tech, front, active } = move;
  let base = STANCES[move.stance] || STANCES.closed;
  if (front === 'R') base = mirrorIn({ ...base, LH: HK(1), RH: HK(-1) });
  let arms = heianHands(tech, move.stance);
  if (active === 'R') arms = { ...arms, ...mirrorHands(arms) };
  const pose = { ...base, ...arms, pel: base.pel.slice(), head: 0 };
  const frontSign = front === 'L' ? 1 : -1;
  if (['zuki', 'grab-zuki', 'nukite', 'osae', 'juji-low', 'juji-high', 'kakiwake'].includes(tech)) {
    pose.pel[3] = move.stance === 'kok' ? -frontSign * 25 : 0;
    pose.cy = -pose.pel[3];
  }
  if (['gedan', 'age', 'uchi', 'shuto'].includes(tech)) {
    const reverse = tech === 'uchi' && move.stance === 'zen' && active !== front;
    const torso = (reverse ? frontSign : -frontSign) * 45;
    pose.pel[3] =
      (reverse ? frontSign : -frontSign) * (move.stance === 'kok' ? 35 : 45 * FRONT.hipShare);
    pose.cy = torso - pose.pel[3];
  }
  // Keep the rear ankle reachable as hanmi changes the hip-socket position.
  if (move.stance === 'zen') pose.pel[2] = frontStancePelvisZ(pose.pel[3]);
  // In reverse hanmi the rear hip turns forward. Sit back over the
  // supporting foot through the turn so the rear knee can stay unlocked.
  if (move.stance === 'zen' && tech === 'uchi' && active !== front) pose.pel[2] -= 0.11;
  if (move.stance === 'kiba') {
    // These are lateral strikes. Hip/chest facing and the line of travel are
    // separate: the raised fist must not be used as the body-facing direction.
    const offset =
      tech === 'tettsui'
        ? -90
        : tech === 'empi-palm'
          ? -90
          : ['gedan-side', 'haishu'].includes(tech)
            ? 90
            : 0;
    if (offset) {
      pose.pel[3] = offset;
      for (const side of ['L', 'R']) {
        const foot = pose[side];
        pose[side] = {
          ...foot,
          p: rotY(foot.p, offset),
          d: rotY(foot.d, offset),
          u: rotY(foot.u, offset),
        };
        if (pose[side + 'K']) pose[side + 'K'] = rotY(pose[side + 'K'], offset);
      }
    }
    pose.head =
      tech === 'back-empi'
        ? active === 'L'
          ? -40
          : 40
        : pose.pel[3] + (active === 'L' ? 80 : -80);
  }
  if (move.lowLanding) pose.pel[1] = 0.54;
  if (tech === 'tsuki-age') pose.head = 70;
  if (tech === 'mizu') pose.head = active === 'L' ? 80 : -80;
  if (move.travel === 'kick') {
    const sign = active === 'L' ? 1 : -1;
    pose.pel = [0, 0.84, 0, 0];
    const support = ft(-sign * 0.1, 0);
    let target = [sign * 0.1, 0.94, 0.73];
    if (chamber || tech === 'chamber' || tech === 'hiza') target = [sign * 0.1, 0.46, 0.32];
    if (tech === 'yoko-uraken') pose.authoredLegAxes = true;
    const raised =
      tech === 'mae' || tech === 'mae-high'
        ? maeFoot(
            move.kickLevel || (tech === 'mae-high' ? 'jodan' : 'chudan'),
            chamber,
            active,
            support,
          )
        : air(target, [0, 0.6, 0.8], [0, 0.8, -0.6]);
    if (tech === 'yoko-uraken') {
      const nidan = move.referencePose === 'nidan-7';
      // References A 10.400/10.600/10.800s and D 5.200/5.500/5.700s.
      // Keep Nidan's support hip over its ankle, with a modest forward trunk
      // component in the body's facing direction. Its toes turn just beyond
      // perpendicular to the kick; Yondan retains its separately authored pivot.
      pose.pel = [
        nidan && !chamber ? -sign * 0.1 : 0,
        chamber ? 0.99 : nidan ? 1.04 : 1.01,
        chamber ? -0.02 : nidan ? 0.07 : -0.12,
        -sign * (chamber ? 85 : nidan ? 105 : 100),
      ];
      pose.pelvicTilt = [0, 0, chamber ? -0.25 : nidan ? -1.15 : -1.05];
      pose.lean = [
        nidan && !chamber ? -sign * 0.07 : 0,
        0,
        chamber ? -0.12 : nidan ? -0.25 : -0.42,
      ];
      // Share the gaze turn between waist and neck, retaining Nidan's small
      // sideways head angle instead of forcing the face onto the attack line.
      pose.cy = nidan ? sign * (chamber ? 5 : 25) : 0;
      pose.head = nidan ? -sign * 15 : 0;
      delete pose.swingFoot;
      const supportYaw = nidan ? 105 : 155;
      support.d = [
        -sign * Math.sin((supportYaw * Math.PI) / 180),
        0,
        Math.cos((supportYaw * Math.PI) / 180),
      ];
      raised.p = chamber
        ? [sign * 0.02, 0.76, 0.28]
        : nidan
          ? [-sign * 0.02, 1.225, 1.02]
          : [sign * 0.08, 1.08, 0.84];
      raised.d = [-sign, 0, 0];
      raised.u = [0, 0, -1];
      pose[move.active + 'K'] = [-sign, nidan && !chamber ? -0.3 : 0, 0];
      pose[(move.active === 'L' ? 'R' : 'L') + 'K'] = support.d;
      const strikingHand = W(
        [sign * 0.04, nidan ? 0.7 : 0.4, 0.48],
        [sign, nidan ? -0.15 : -0.4, 0],
        nidan ? [-sign * 0.5, -0.866, 0] : [0, -1, 0],
      );
      pose.LH = active === 'L' ? strikingHand : HK(1);
      pose.RH = active === 'R' ? strikingHand : HK(-1);
      if (chamber) {
        let guard = heianHands('chamber');
        if (active === 'R') guard = mirrorHands(guard);
        pose.LH = guard.LH;
        pose.RH = guard.RH;
      }
    }
    if (tech === 'mae' || tech === 'mae-high') {
      const high = tech === 'mae-high' || move.kickLevel === 'jodan';
      pose.pel = [0, high ? 0.96 : 0.94, high ? -0.115 : -0.08, 0];
      pose.pelvicTilt = [0, 0, high ? (chamber ? -0.26 : -0.5) : 0];
      pose.lean = [0, 0, high && !chamber ? -0.08 : 0];
    }
    pose.L = active === 'L' ? raised : support;
    pose.R = active === 'R' ? raised : support;
    if (!pose.authoredLegAxes) pose.LK = pose.RK = [0, 0, 1];
    if (tech === 'chamber') {
      // Sole beside the supporting knee, both fists at the opposite hip.
      pose.pel = [0, 0.94, 0, 0];
      raised.p = [sign * 0.05, 0.58, 0.04];
      raised.d = [0, -0.5, 0.8660254037844386];
      raised.u = [0, 0.8660254037844386, 0.5];
    }
    if (tech === 'hiza') {
      pose.pel = [0, 0.94, 0, 0];
      raised.p = chamber ? [sign * 0.1, 0.43, 0.12] : [sign * 0.1, 0.72, 0.08];
      raised.d = [0, -0.8, 0.6];
      raised.u = [0, 0.6, 0.8];
      if (chamber) {
        pose.LH = W([0.16, 0.78, 0.4], [1, -0.3, 0], [0, -1, 0], { open: true });
        pose.RH = W([-0.16, 0.78, 0.4], [-1, -0.3, 0], [0, -1, 0], { open: true });
      }
    }
    if (tech === 'mikazuki') {
      pose.pel = [0, chamber ? 0.92 : 0.9, chamber ? 0 : -0.2, chamber ? 90 : 180];
      pose.head = 180;
      pose.pelvicTilt = [0, 0, chamber ? 0 : 0.6];
      support.d = chamber ? [1, 0, 0] : [0, 0, -1];
      pose.LH = W([-0.06, 1.26 - pose.pel[1], -0.75 - pose.pel[2]], [0.4, -0.1, -0.5], [0, 1, 0], {
        open: true,
      });
      pose.RH = HK(-1);
      raised.p = chamber ? [0.18, 0.52, 0.33] : [-0.06, 1.22, -0.8];
      raised.d = [0, 1, 0];
      raised.u = [0, 0, 1];
      pose[move.active + 'K'] = chamber ? [1, 0, 0] : [0, 0, -1];
      pose[(move.active === 'R' ? 'L' : 'R') + 'K'] = support.d;
      if (active === 'L') {
        raised.p[0] *= -1;
        const guard = mirrorHands({ LH: pose.LH, RH: pose.RH });
        pose.LH = guard.LH;
        pose.RH = guard.RH;
      }
    }
  }
  return pose;
}
