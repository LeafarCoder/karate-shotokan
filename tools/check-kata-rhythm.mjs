import assert from 'node:assert/strict';
import { KATA_CATALOG, KATA_DEFINITIONS } from '../public/js/data/kata-catalog.js';
import { heianTempo } from '../public/js/data/heian-tempo.js';
import { prepareKataMotion } from '../public/js/core/kata-motion.js';
import { evalSeq } from '../public/js/core/animation.js';
import {
  impactProgress,
  smoothProgress,
  forearmProgress,
} from '../public/js/core/motion-dynamics.js';
import { solve } from '../public/js/core/kinematics.js';
import { sub, dot, nrm, cross, signedAngle } from '../public/js/core/math.js';
import { readFileSync } from 'node:fs';
for (const curve of [impactProgress, smoothProgress]) {
  let prev = 0;
  for (let i = 0; i <= 1000; i++) {
    const p = curve(i / 1000);
    assert.ok(Number.isFinite(p) && p >= prev - 1e-12 && p <= 1 + 1e-12);
    prev = p;
  }
  assert.equal(curve(0), 0);
  assert.equal(curve(1), 1);
  assert.ok(curve(0.0001) / 0.0001 < 0.001, 'leave rest without a velocity jump');
  assert.ok((1 - curve(0.9999)) / 0.0001 < 0.001, 'settle before hold');
}
const d = { kind: 'punch' },
  hikite = { hikite: true },
  out = {};
assert.ok(forearmProgress(0.4, hikite, out, d) < 0.2, 'outgoing rotation stays late');
assert.ok(forearmProgress(0.4, out, hikite, d) > 0.5, 'returning fist turns earlier');
// Verify the separate roll actually reaches the solved kata arm, rather than
// being overwritten by ordinary hand-vector interpolation.
const shodan = KATA_CATALOG[0].model,
  f = shodan.frames[shodan.steps[2].last];
const roll = (h) => signedAngle(cross(nrm(cross(h.upper, h.fore)), h.fore), h.thumb, h.fore);
const pose = evalSeq(shodan.frames, f.t0 + f.t * 0.4).pose,
  from = shodan.frames[shodan.steps[2].last - 1].p;
for (const side of ['L', 'R']) {
  const a = from[side + 'H'].kataJoint,
    b = f.p[side + 'H'].kataJoint;
  if (Math.abs(b.roll - a.roll) < 0.01) continue;
  const progress = (roll(pose[side + 'H'].kataJointTarget) - a.roll) / (b.roll - a.roll);
  assert.ok(
    Math.abs(progress - forearmProgress(0.4, from[side + 'H'], f.p[side + 'H'], d)) < 1e-7,
    'FK receives role-specific roll',
  );
}
const godan = KATA_CATALOG.find((k) => k.id === 'heian-godan').model;
assert.ok(
  godan.frames[godan.steps[23].first].t > 0.5,
  'closing slow control must not collapse into a rushed preparation',
);
for (let i = 22; i <= 29; i++) {
  const boundary = godan.frames[i].ta;
  const a = solve(evalSeq(godan.frames, boundary - 0.00001).pose),
    b = solve(evalSeq(godan.frames, boundary + 0.00001).pose);
  for (const s of ['L', 'R'])
    assert.ok(
      dot(a['foot' + s].u, b['foot' + s].u) > 0.9999,
      'crescent/landing foot orientation must be continuous at frame boundaries',
    );
}
const target = JSON.parse(
  readFileSync(new URL('../references/timing/targets.json', import.meta.url)),
);
let counts = 0;
for (let ki = 0; ki < KATA_CATALOG.length; ki++) {
  const k = KATA_CATALOG[ki],
    entries = heianTempo[k.id],
    model = k.model;
  const authored = prepareKataMotion(KATA_DEFINITIONS[ki].model, k.id, { timing: false });
  assert.equal(entries.length, model.steps.length - 2);
  assert.equal(target.kata[k.id].counts.length, entries.length);
  assert.ok(new Set(entries.map((e) => e.hold.toFixed(2))).size > 3, 'pauses must vary by count');
  for (let n = 1; n < model.steps.length - 1; n++) {
    const step = model.steps[n],
      entry = entries[n - 1],
      frame = model.frames[step.last];
    counts++;
    assert.ok(frame.h <= entry.hold + 1e-8, 'speed limit must not add idle time');
    if (entry.kind === 'kick') assert.equal(frame.h, 0, 'immediate kick recoil');
    if (entry.kind === 'slow')
      assert.ok(authored.frames[step.last].t > 0.4, 'retain intentional slow action');
    for (const delta of [-0.00001, 0.00001]) {
      const j = solve(evalSeq(model.frames, step.tA + delta).pose);
      for (const s of ['L', 'R']) assert.ok(j['h' + s].t.every(Number.isFinite));
    }
    for (let i = model.steps[n - 1].last + 1; i <= step.last; i++) {
      const fr = model.frames[i];
      assert.ok(fr.t >= 0.08);
      assert.equal(fr.h, i === step.last ? frame.h : 0, 'no artificial stops inside a combination');
    }
  }
}
console.log(
  `Kata rhythm passed: ${counts} sourced counts, independent forearm timing, slow actions and immediate kick recoil.`,
);
