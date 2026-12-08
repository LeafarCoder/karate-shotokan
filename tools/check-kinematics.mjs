// Sanity checks for the animation: joint jumps, unreachable targets, feet passing through each other.
// Usage: node tools/check-kinematics.mjs   (from the project root)
import { len, sub } from '../public/js/core/math.js';
import { mirror } from '../public/js/core/poses.js';
import { solve } from '../public/js/core/kinematics.js';
import { ST, SEQ, getSeq } from '../public/js/core/techniques.js';
import { seqDuration, evalSeq } from '../public/js/core/animation.js';
import { KATA } from '../public/js/core/kata.js';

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
    if (prev)
      for (const [a, b, c, d] of [
        [j.kneeL, prev.kneeL, j.footL.p, prev.footL.p],
        [j.kneeR, prev.kneeR, j.footR.p, prev.footR.p],
        [j.elL, prev.elL, j.hL.w, prev.hL.w],
        [j.elR, prev.elR, j.hR.w, prev.hR.w],
      ])
        jump = Math.max(jump, len(sub(a, b)) - 1.5 * len(sub(c, d)));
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
    for (const l of LV_OF[k] || ['chudan'])
      check((m ? 'mirror ' : '') + k + ':' + l, M(getSeq(k, 'x', l)));
}
check('kata:heian-shodan', KATA.frames);
const bad = report.filter((r) => !r.ok);
for (const r of bad) console.log('FAIL', r);
console.log(`${report.length - bad.length}/${report.length} sequences ok`);
process.exit(bad.length ? 1 : 0);
