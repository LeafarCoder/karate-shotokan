import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { KATA_CATALOG } from '../../public/js/data/kata-catalog.js';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { solve } from '../../public/js/core/kinematics.js';
import {
  constrainJoints,
  measureJoints,
  jointViolations,
} from '../../public/js/core/joint-limits.js';
import { sub, dot, nrm, rotY } from '../../public/js/core/math.js';
const root = new URL('../../', import.meta.url),
  out = new URL('references/nidan7-review/', root);
mkdirSync(out, { recursive: true });
const kata = KATA_CATALOG.find((k) => k.id === 'heian-nidan'),
  move = kata.moves[6];
const afterRaw = solve(kata.model.frames[kata.model.steps[7].last].p);
const round = (n) => Math.round(n * 1000) / 1000;
function metrics(source, heading) {
  const j = constrainJoints(source),
    angles = measureJoints(j);
  const angle = (joint, axis, side) =>
    round(angles.find((a) => a.joint === joint && a.axis === axis && a.side === side).value);
  const wrap = (n) => ((((n + 180) % 360) + 360) % 360) - 180;
  return {
    torsoLeanDegrees: round(
      (Math.atan2(Math.hypot(j.lean[0], j.lean[2]), j.S[1] - j.pel[1]) * 180) / Math.PI,
    ),
    hipHeadingFromAttackDegrees: round(wrap(j.yaw - heading)),
    waistRotationDegrees: round(j.T - j.yaw),
    faceYawErrorDegrees: round(Math.abs(wrap(j.head - heading))),
    pelvicInclinationDegrees: round(
      (Math.atan(Math.hypot(j.pelvicTilt[0], j.pelvicTilt[2])) * 180) / Math.PI,
    ),
    kickingHipFlexionDegrees: angle('hip', 'flexion', 'R'),
    kickingHipAbductionDegrees: angle('hip', 'abduction', 'R'),
    kickingHipRotationDegrees: angle('hip', 'rotation', 'R'),
    kickingKneeFlexionDegrees: angle('knee', 'flexion', 'R'),
    supportKneeFlexionDegrees: angle('knee', 'flexion', 'L'),
    kickHeightAbovePelvisMetres: round(j.footR.p[1] - j.pel[1]),
    strikingWristAboveShoulderCentreMetres: round(j.hR.w[1] - j.S[1]),
    strikingElbowFlexionDegrees: angle('elbow', 'flexion', 'R'),
    supportSoleUpDot: round(j.footL.u[1]),
    supportFootTurnDegrees: round(
      (Math.acos(Math.max(-1, Math.min(1, dot(j.footL.d, rotY([0, 0, 1], heading))))) * 180) /
        Math.PI,
    ),
    supportHipTowardAttackMetres: round(rotY(sub(j.hipL, j.footL.p), -heading)[2]),
    supportHipLateralMetres: round(rotY(sub(j.hipL, j.footL.p), -heading)[0]),
    forwardTrunkSlopeDegrees: round(
      (Math.atan2(dot(j.lean, rotY([0, 0, 1], j.T)), j.S[1] - j.pel[1]) * 180) / Math.PI,
    ),
    kickingToeVerticalComponent: round(j.footR.d[1]),
    violationsAfterConstraints: jointViolations(j).length,
  };
}
const baselineIndex = process.argv.indexOf('--baseline');
let before;
if (baselineIndex >= 0) {
  const { KATA_CATALOG: oldCatalog } = await import(
    pathToFileURL(resolve(process.argv[baselineIndex + 1], 'js/data/kata-catalog.js'))
  );
  const old = oldCatalog.find((k) => k.id === 'heian-nidan');
  before = metrics(solve(old.model.frames[old.model.steps[7].last].p), old.moves[6].yaw);
} else if (existsSync(new URL('audit.json', out)))
  before = JSON.parse(readFileSync(new URL('audit.json', out))).before;
else throw new Error('Provide --baseline /saved-before-root for the first build.');
const after = metrics(afterRaw, move.yaw);
const manifest = JSON.parse(
  readFileSync(new URL('references/kata/heian-nidan/manifest.json', root)),
);
const sources = 'ABCD'.split('').map((key) => {
  const s = manifest.shots.find(
    (s) => s.movement === 7 && s.source === key && s.phase === 'extension',
  );
  return { ...s, sourceInfo: manifest.sources[key] };
});
const parts = [
  [
    'Torso',
    `Counterlean ${before.torsoLeanDegrees}° → ${after.torsoLeanDegrees}°.`,
    'The torso keeps the sideways counterbalance and now adds a small forward component in its own facing direction. A is a substantially higher kick and is a variation, not a second angle of the same performer.',
  ],
  [
    'Hips',
    `Pelvis heading ${after.hipHeadingFromAttackDegrees}° from the attack; waist turns ${Math.abs(after.waistRotationDegrees)}° toward it.`,
    'The kicking hip remains lifted. The revised leg uses hip extension, abduction and axial rotation together. Pelvic inclination is an authored approximation: a belt under a loose gi cannot establish a precise 3D pelvic angle.',
  ],
  [
    'Legs',
    `Kicking knee ${after.kickingKneeFlexionDegrees}°; supporting knee ${after.supportKneeFlexionDegrees}°. Kick ${after.kickHeightAbovePelvisMetres}m above the pelvis.`,
    'The support hip is now almost directly over the planted ankle instead of behind it. The kicking target moves with the hip to preserve extension. Both knees retain a soft bend; this targets the moderate-height D variant.',
  ],
  [
    'Feet',
    `Support pivot ${before.supportFootTurnDegrees}° → ${after.supportFootTurnDegrees}° from the attack; sole stays level and kicking toe axis stays horizontal.`,
    'The support toes turn just beyond perpendicular, following the user’s correction, instead of pointing nearly backward. The kicking foot presents its blade/heel. These are authored 3D angles, not measurements inferred from a single projected foot silhouette.',
  ],
  [
    'Striking elbow and fist',
    `Elbow bend ${before.strikingElbowFlexionDegrees}° → ${after.strikingElbowFlexionDegrees}°; wrist ${after.strikingWristAboveShoulderCentreMetres}m above the shoulder centre.`,
    'The previous fist was too low and the forearm sloped down. The revised upper-level backfist is higher while retaining a soft elbow. Its endpoint alone cannot validate the backfist’s path or impact direction.',
  ],
  [
    'Hikite elbow',
    'Fist beside the lower ribs; elbow drawn back.',
    'The non-striking hand stays close to the torso. Rear and front-oblique views are both needed because the gi hides the elbow and fist in some source frames.',
  ],
  [
    'Face and neck',
    `Face offset ${before.faceYawErrorDegrees}° → ${after.faceYawErrorDegrees}° from the kata direction.`,
    'The face intentionally keeps a 15° sideways offset while looking toward the action. The waist shares the turn within the neck cap. The human renderer retains the corrected shoulder/neck attachments and rigid head shape.',
  ],
];
writeFileSync(
  new URL('audit.json', out),
  JSON.stringify(
    {
      kata: 'heian-nidan',
      count: 7,
      before,
      after,
      parts,
      sources: sources.map(({ sourceInfo, ...s }) => ({
        ...s,
        url: sourceInfo.url,
        title: sourceInfo.title,
        channel: sourceInfo.channel,
      })),
      limitations: [
        'Different performers, camera angles, kick heights and instants are not calibrated motion capture.',
        'C 12.279s was a chamber, not extension; peak corrected to native frame 374 at 12.479s.',
        'Bone compliance and a good silhouette do not prove technical correctness of every movement.',
      ],
    },
    null,
    2,
  ) + '\n',
);
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const comparisons = [-90, 0, 90]
  .map(
    (a) =>
      `<h2>${a === -90 ? 'Front oblique' : a === 0 ? 'Along the attack line' : 'Rear oblique'}</h2><div class="pair"><figure><img src="before/heian-nidan-07-${a}.jpg" alt="Previous pose"><figcaption>Previous pose</figcaption></figure><figure><img src="after/heian-nidan-07-${a}.jpg" alt="Corrected pose"><figcaption>Corrected pose · same fixed camera</figcaption></figure></div>`,
  )
  .join('');
const cards = sources
  .map(
    (s) =>
      `<figure><img src="../kata/heian-nidan/${s.preview}" alt="Source ${s.source} count 7 extension"><figcaption><a href="${s.sourceInfo.url}&t=${Math.floor(s.time)}s">${s.source} · ${esc(s.sourceInfo.title)} · ${s.time.toFixed(3)}s</a><p>${esc(s.sourceInfo.view)} ${esc(s.flags.join(' '))}</p></figcaption></figure>`,
  )
  .join('');
writeFileSync(
  new URL('index.html', out),
  `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Nidan 7 pose audit</title><style>:root{color-scheme:dark}body{font:17px/1.5 system-ui;background:#142034;color:#eef3fb;max-width:1250px;margin:2rem auto;padding:0 1rem}a{color:#8be2d5}.pair,.refs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}figure{margin:0}img{width:100%;max-height:650px;object-fit:contain}td,th{padding:.8rem;text-align:left;border-bottom:1px solid #536079;vertical-align:top}table{border-collapse:collapse}.scroll{overflow:auto}p{max-width:95ch}h2{margin-top:2rem}@media(max-width:650px){.pair,.refs{grid-template-columns:1fr}}</style><h1>Heian Nidan 7 — pose and anatomy review</h1><p>The pose was still inaccurate in several visible respects. The revised pose reduces excess counterlean, raises the middle-level kick and upper-level backfist, shares the face turn with the waist, and fixes the human neck/head deformation. The moderate-height D demonstration is the main height/posture target; higher-kick variations remain explicit.</p><p><a href="../../docs/nidan7-pose-audit.md">Evidence and limitations</a> · <a href="audit.json">Measured app coordinates</a> · <a href="../head-review/index.html">Neck/head close-ups</a> · <a href="../kata/heian-nidan/count-07-phases.jpg">Chamber, extension and recoil references</a></p><div class="scroll"><table><thead><tr><th>Body part</th><th>App finding / correction</th><th>Reference interpretation</th></tr></thead><tbody>${parts.map(([part, result, note]) => `<tr><th>${esc(part)}</th><td>${esc(result)}</td><td>${esc(note)}</td></tr>`).join('')}</tbody></table></div>${comparisons}<h2>Independent video references at extension</h2><p>These are different performers. Source C’s earlier “extension” at 12.279s was incorrectly timed; it is retained as a chamber. Native-frame review places its peak at 12.479s. Source E is excluded from extension measurements because its frontal projection and timing do not clearly establish full extension.</p><div class="refs">${cards}</div><h2>What this can establish</h2><p>Pose direction, support-foot contact, broad counterbalance, gaze and joint limits can be checked. Hidden hip rotation, exact centre of mass, impact force and precise 3D angles cannot be measured from these uncalibrated images. The final pose is a constrained reconstruction, not captured motion or an instructor certification.</p></html>`,
);
console.log('Built seven-part Nidan 7 pose audit.');
