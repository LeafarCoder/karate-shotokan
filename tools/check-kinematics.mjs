// Sanity checks for the animation: joint jumps, unreachable targets, feet passing through each other.
// Usage: node tools/check-kinematics.mjs   (from the project root)
import assert from 'node:assert/strict';
import { dot, len, sub } from '../public/js/core/math.js';
import { mirror } from '../public/js/core/poses.js';
import { solve } from '../public/js/core/kinematics.js';
import { ST, SEQ, getSeq } from '../public/js/core/techniques.js';
import { seqDuration, evalSeq } from '../public/js/core/animation.js';
import { HEIAN_MOVES, KATA } from '../public/js/core/kata.js';

const LV_OF = {
  choku: ['jodan', 'chudan', 'gedan'],
  oi: ['jodan', 'chudan', 'gedan'],
  gyaku: ['jodan', 'chudan', 'gedan'],
  kizami: ['jodan', 'chudan'],
  mae: ['jodan', 'chudan', 'gedan'],
  mawashi: ['jodan', 'chudan'],
  keage: ['jodan', 'chudan'],
  kekomi: ['jodan', 'chudan'],
  ushiro: ['jodan', 'chudan'],
  juji_uke: ['gedan', 'jodan'],
};
const report = [];
// Measure the rendered hip and shoulder lines against the local direction of travel.
function checkFacing(pose, degrees, name) {
  const j = solve(pose);
  for (const [left, right] of [
    [j.hipL, j.hipR],
    [j.shL, j.shR],
  ]) {
    const [x, , z] = sub(left, right);
    const yaw = Math.atan2(-z, x);
    assert.ok(Math.cos(yaw - (degrees * Math.PI) / 180) > 0.999999, name + ' body facing');
  }
}
const finishes = {
  choku: 0,
  gyaku: 0,
  oi: 0,
  age: 0,
  ura: 0,
  empi: 0,
  nukite: 0,
  mae: 0,
  gedan_barai: -45,
  age_uke: -45,
  soto_uke: -45,
  uchi_uke: -45,
  shuto_uke: -45,
  juji_uke: 0,
};
function check(name, fr) {
  const tot = seqDuration(fr);
  let prev = null,
    jump = 0,
    short = 0,
    close = 9;
  for (let t = 0; t < tot; t += 0.004) {
    const j = solve(evalSeq(fr, t).pose);
    short = Math.max(short, j.short);
    close = Math.min(close, Math.hypot(j.footL.p[0] - j.footR.p[0], j.footL.p[2] - j.footR.p[2]));
    if (prev) {
      for (const foot of ['footL', 'footR']) {
        for (const direction of ['d', 'u']) {
          assert.ok(
            dot(prev[foot][direction], j[foot][direction]) > Math.cos(Math.PI / 15),
            name + ' foot orientation jumps at ' + t,
          );
        }
      }
      for (const [a, b, c, d] of [
        [j.kneeL, prev.kneeL, j.footL.p, prev.footL.p],
        [j.kneeR, prev.kneeR, j.footR.p, prev.footR.p],
        [j.elL, prev.elL, j.hL.w, prev.hL.w],
        [j.elR, prev.elR, j.hR.w, prev.hR.w],
      ])
        jump = Math.max(jump, len(sub(a, b)) - 1.5 * len(sub(c, d)));
    }
    prev = j;
  }
  const ok = jump <= 0.04 && short <= 0.02;
  report.push({
    name,
    ok,
    jump: +jump.toFixed(3),
    short: +short.toFixed(3),
    feetMin: +close.toFixed(2),
  });
}
for (const m of [0, 1]) {
  const M = (fr) => (m ? fr.map((f) => ({ ...f, p: mirror(f.p) })) : fr);
  for (const k of Object.keys(ST))
    check((m ? 'mirror ' : '') + 'dachi:' + k, M(getSeq(k, 'dachi')));
  for (const k of Object.keys(SEQ))
    for (const l of LV_OF[k] || ['chudan']) {
      const frames = M(getSeq(k, 'x', l));
      const name = (m ? 'mirror ' : '') + k + ':' + l;
      check(name, frames);
      if (k in finishes) {
        const index = frames.findIndex((f) => f.kime);
        const frame = frames[index];
        const finish = (m ? -1 : 1) * finishes[k];
        checkFacing(frame.p, finish, name);
        const from = frames[index - 1].p.pel[3];
        if (from !== finish) {
          const start = seqDuration(frames.slice(0, index));
          const nearEnd = evalSeq(frames, start + 0.9 * frame.t).pose.pel[3];
          const progress = (nearEnd - from) / (finish - from);
          assert.ok(progress > 0 && progress < 1, name + ' torso should still be turning');
        }
      }
    }
}
check('kata:heian-shodan', KATA.frames);
for (const [n, , side, technique, heading] of HEIAN_MOVES) {
  const finish = heading + (technique === 'oz' ? 0 : side === 'L' ? -45 : 45);
  checkFacing(KATA.frames[KATA.steps[n].last].p, finish, 'Heian Shodan ' + n);
}
const bad = report.filter((r) => !r.ok);
for (const r of bad) console.log('FAIL', r);
console.log(`${report.length - bad.length}/${report.length} sequences ok`);
process.exit(bad.length ? 1 : 0);
