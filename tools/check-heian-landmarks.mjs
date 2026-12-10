import assert from 'node:assert/strict';
import { kataById } from '../public/js/data/kata-catalog.js';
import { solve, strikePoint } from '../public/js/core/kinematics.js';
import {
  constrainJoints,
  measureJoints,
  ankleDorsiflexionRange,
} from '../public/js/core/joint-limits.js';
import { fitConstrainedMpfbArms } from '../public/js/scene/mpfb-arm-fit.js';
import { add, sub, mul, len, rotY } from '../public/js/core/math.js';
const kat = (id) => kataById('heian-' + id);
const frame = (id, n) => kat(id).model.frames[kat(id).model.steps[n].last];
const local = (j, point) => rotY(sub(point, j.pel), -j.T);
const palm = (h) => add(h.w, mul(h.f, 0.07));
let checks = 0;
for (const fit of [constrainJoints, fitConstrainedMpfbArms]) {
  const at = (id, n) => fit(solve(frame(id, n).p));
  // Gedan-barai: lower front stance, an extended rear leg, knee-line fist,
  // and a rib-level pulling hand with the elbow drawn behind the torso.
  for (const [id, n, front, rear, yaw] of [
    ['shodan', 1, 'L', 'R', 90],
    ['shodan', 3, 'R', 'L', -90],
    ['nidan', 23, 'L', 'R', 450],
    ['nidan', 25, 'R', 'L', 270],
  ]) {
    const j = at(id, n),
      p = frame(id, n).p;
    assert.ok(j.pel[1] < 0.76, 'front stance lowers the pelvis');
    const knee = measureJoints(j).find(
      (x) => x.joint === 'knee' && x.axis === 'flexion' && x.side === rear,
    );
    assert.ok(knee.value < 18, 'rear leg is extended without locking the knee');
    assert.ok(
      len(sub(j['foot' + rear].p, p[rear].p)) < 0.01,
      'ROM projection preserves the planted rear ankle',
    );
    const hand = j['h' + front],
      fist = add(hand.w, mul(hand.f, 0.06));
    const offset = rotY(sub(fist, j['knee' + front]), -yaw);
    assert.ok(offset[1] > 0.12 && offset[1] < 0.3, 'blocking fist sits just above the knee');
    assert.ok(
      offset[2] > -0.01 && offset[2] < 0.12,
      'blocking fist reaches the knee line rather than the thigh',
    );
    const pull = local(j, j['h' + rear].w),
      elbow = local(j, j['el' + rear]);
    assert.ok(pull[1] > 0.19 && Math.abs(pull[0]) < 0.24, 'hikite is beside the lower ribs');
    assert.ok(
      elbow[2] < -0.2 && Math.abs(elbow[0]) < 0.28,
      'hikite elbow points backward without flaring',
    );
  }
  const first = at('nidan', 1);
  assert.ok(first.hL.w[1] - first.elL[1] > 0.24, 'Nidan front guard has a vertical forearm');
  assert.ok(Math.abs(first.hR.w[1] - first.elR[1]) < 0.14, 'Nidan rear guard crosses the forehead');
  for (const n of [16, 19]) {
    const p = frame('nidan', n).p,
      yaw = kat('nidan').moves[n - 1].yaw;
    assert.ok((p.pel[3] - yaw) * (n === 16 ? 1 : -1) > 20, 'reverse hanmi in Nidan uchi-uke');
  }
  for (const n of [2, 3, 5, 6, 11]) {
    const j = at('sandan', n);
    assert.ok(len(sub(j.footL.p, j.footR.p)) < 0.1, 'Sandan closes the feet');
    assert.ok(
      measureJoints(j)
        .filter((x) => x.joint === 'knee' && x.axis === 'flexion')
        .every((x) => x.value < 20),
      'closed stance rises to straight legs',
    );
  }
  assert.ok(
    local(at('sandan', 9), at('sandan', 9).hL.w)[0] > 0.68,
    'lateral hammer-fist extends beyond its shoulder',
  );
  for (const n of [12, 14, 16]) {
    const k = kat('sandan'),
      p = k.model.frames[k.model.steps[n].first].p,
      a = k.moves[n - 1].active,
      b = a === 'L' ? 'R' : 'L';
    assert.ok(
      Math.hypot(p[a].p[0] - p[b].p[0], p[a].p[2] - p[b].p[2]) < 0.18,
      'stamp lifts close to support leg',
    );
  }
  for (const n of [13, 15, 17]) {
    const j = at('sandan', n);
    assert.ok(Math.abs(j.head - j.T) > 70, 'lateral backfist looks to the side');
  }
  for (const n of [5, 8]) {
    const j = at('yondan', n),
      sign = n === 5 ? 1 : -1;
    assert.ok(
      sign * local(j, j.hL.w)[0] < -0.06 && sign * local(j, j.hR.w)[0] < -0.06,
      'both chambered fists are at the opposite hip',
    );
  }
  for (const [id, n, a] of [
    ['yondan', 7, 'R'],
    ['yondan', 10, 'L'],
    ['godan', 16, 'R'],
  ]) {
    const j = at(id, n),
      other = a === 'L' ? 'R' : 'L';
    assert.ok(
      !j['h' + a].open &&
        j['h' + other].open &&
        local(j, palm(j['h' + other]))[2] > local(j, j['el' + a])[2],
      'open palm stays in front of the active elbow',
    );
  }
  for (const [id, n] of [
    ['yondan', 3],
    ['godan', 8],
    ['godan', 9],
  ]) {
    const j = at(id, n);
    assert.ok(len(sub(j.hL.w, j.hR.w)) < 0.14, 'crossed guard keeps the wrists together');
    assert.equal(j.hL.open, n === 9);
    assert.equal(j.hR.open, n === 9);
  }
  const crescent = at('godan', 15);
  assert.ok(
    len(sub(add(crescent.footR.p, mul(crescent.footR.d, 0.05)), palm(crescent.hL))) < 0.085,
    'crescent reaches receiving palm after ROM and mesh fitting',
  );
  const knee = at('yondan', 25);
  assert.ok(knee.kneeR[1] > knee.hipR[1], 'knee strike rises above the hip');
  assert.ok(
    knee.hL.w[1] < knee.kneeR[1] + 0.3 && knee.hR.w[1] < knee.kneeR[1] + 0.3,
    'hands pull down with knee strike',
  );
  const escape = fit(solve(kat('sandan').model.frames[kat('sandan').model.steps[9].first].p));
  assert.ok(
    local(escape, escape.hR.w)[2] < -0.15,
    'Spear hand passes behind the back before the spin',
  );
  assert.equal(
    frame('godan', 19).p.pel[3] - frame('godan', 18).p.pel[3],
    270,
    'Godan jump follows the authored 270-degree winding',
  );
  const jump = kat('godan').model.steps[19],
    frames = kat('godan').model.frames.slice(jump.first, jump.last);
  const tuck = frames
    .map((f) => fit(solve(f.p)))
    .find((j) => j.footL.p[1] > 0.8 && j.footR.p[1] > 0.8);
  assert.ok(tuck, 'jump tucks both feet above the floor');
  assert.ok(
    measureJoints(tuck)
      .filter((x) => x.joint === 'knee' && x.axis === 'flexion')
      .every((x) => x.value > 100),
    'airborne knees bend into a tuck',
  );
  assert.ok(at('godan', 19).pel[1] < 0.6, 'jump lands in a low crossed stance');
  for (const n of [21, 23]) {
    const k = kat('godan'),
      p = k.model.frames[k.model.steps[n].first].p,
      j = fit(solve(p));
    const high = n === 21 ? 'L' : 'R',
      low = high === 'L' ? 'R' : 'L';
    assert.ok(
      j['h' + high].w[1] > j['h' + low].w[1] + 0.5,
      'open sweep uses the opposite high arm before manji',
    );
  }
  assert.equal(kat('yondan').info[7].strike, 'RE', 'elbow action marks the elbow');
  assert.deepEqual(
    strikePoint(knee, kat('yondan').info[25].strike),
    knee.kneeR,
    'knee action marks the knee',
  );
  const a = at('godan', 21),
    b = at('godan', 22);
  assert.ok(len(sub(b.footL.p, b.footR.p)) < 0.1, 'Godan 22 closes its feet');
  for (const side of ['L', 'R'])
    assert.ok(
      len(sub(local(a, a['h' + side].w), local(b, b['h' + side].w))) < 1e-6,
      'Godan 22 retains its arm combination',
    );
  checks++;
}
assert.deepEqual(ankleDorsiflexionRange({ p: [0, 0.07, 0] }), [-50, 40]);
assert.deepEqual(ankleDorsiflexionRange({ p: [0, 0.2, 0] }), [-50, 20]);
for (let y = 0.07; y < 0.16; y += 0.001)
  assert.ok(
    Math.abs(
      ankleDorsiflexionRange({ p: [0, y, 0] })[1] -
        ankleDorsiflexionRange({ p: [0, y + 0.001, 0] })[1],
    ) < 0.23,
    'contact range blends continuously',
  );
console.log(
  `Heian reference landmarks passed for ${checks} rigs: guards, stance rise, chambers, contacts, lateral gaze, knee pull, tucked jump and closing sequence.`,
);
