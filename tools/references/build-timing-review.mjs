import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { KATA_CATALOG, KATA_DEFINITIONS } from '../../public/js/data/kata-catalog.js';
import { prepareKataMotion } from '../../public/js/core/kata-motion.js';
const root = new URL('../../', import.meta.url),
  output = new URL('references/timing/', root);
const target = JSON.parse(readFileSync(new URL('targets.json', output))),
  clips = JSON.parse(readFileSync(new URL('clips.json', output)));
const round = (n) => Math.round(n * 1000) / 1000,
  esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
const audit = {
  schemaVersion: 1,
  policy:
    'Source times are annotated estimates. Rig speed limits may extend actions; available idle time absorbs extensions before the rhythm drifts. No energy or force is measured.',
  kata: {},
};
let tables = '';
for (let ki = 0; ki < KATA_CATALOG.length; ki++) {
  const k = KATA_CATALOG[ki],
    m = k.model,
    raw = prepareKataMotion(KATA_DEFINITIONS[ki].model, k.id, { timing: false }),
    source = target.kata[k.id];
  const manifest = JSON.parse(readFileSync(new URL(`references/kata/${k.id}/manifest.json`, root)));
  const counts = source.counts.map((c) => {
    const step = m.steps[c.count],
      previous = m.frames[m.steps[c.count - 1].last],
      frame = m.frames[step.last];
    const authoredPrevious = raw.frames[raw.steps[c.count - 1].last];
    const active = step.tA - (previous.ta + previous.h),
      requested = raw.steps[c.count].tA - (authoredPrevious.ta + authoredPrevious.h);
    return {
      ...c,
      active: round(active),
      targetActive: round(requested),
      hold: round(frame.h),
      targetHold: c.hold,
      extension: round(active - requested),
      delivery: round(frame.t),
      kind: c.kind,
      appArrival: round(step.tA - m.steps[1].tA),
      sourceArrival: round(c.reference - source.counts[0].reference),
    };
  });
  audit.kata[k.id] = { name: k.name, source: source.url, total: m.total, counts };
  tables += `<section><h2>${esc(k.name)}</h2><p><a href="${source.url}">Primary timing video</a> · ${source.fps.toFixed(2)} fps · frame quantization ±${source.uncertaintySeconds}s, with additional annotation uncertainty. <a href="../kata/${k.id}/index.html">All angles and references</a></p><div class="scroll"><table><thead><tr><th>Count / technique</th><th>Source timestamp</th><th>Target action</th><th>App action</th><th>Target pause</th><th>App pause</th><th>Delivery</th><th>App delay from first count</th></tr></thead><tbody>`;
  for (const c of counts) {
    const label = k.info[c.count]?.rom || c.technique;
    tables += `<tr class="${c.extension > 0.4 ? 'extended' : ''}"><th>${c.count} · ${esc(label)}${c.kind === 'slow' ? ' (slow)' : ''}</th><td><a href="${source.url}&t=${c.reference}">${c.reference.toFixed(3)}s</a>${c.reviewed ? ' *' : ''}</td><td>${c.targetActive.toFixed(2)}s</td><td>${c.active.toFixed(2)}s</td><td>${c.targetHold.toFixed(2)}s</td><td>${c.hold.toFixed(2)}s</td><td>${c.delivery.toFixed(2)}s</td><td>${(c.appArrival - c.sourceArrival).toFixed(2)}s</td></tr>`;
  }
  tables += '</tbody></table></div></section>';
}
writeFileSync(new URL('audit.json', output), JSON.stringify(audit, null, 2) + '\n');
const csv = [
  'kata,count,source_timestamp,target_active,app_active,target_hold,app_hold,delivery,extension',
];
for (const [id, k] of Object.entries(audit.kata))
  for (const c of k.counts)
    csv.push(
      [
        id,
        c.count,
        c.reference,
        c.targetActive,
        c.active,
        c.targetHold,
        c.hold,
        c.delivery,
        c.extension,
      ].join(','),
    );
writeFileSync(new URL('audit.csv', output), csv.join('\n') + '\n');
const cards = clips
  .map((c) => {
    const source = target.kata[c.id],
      a = source.counts[c.first - 1],
      prev = source.counts[c.first - 2];
    const sourceStart = round(c.first === 1 ? a.reference - a.active : prev.reference + prev.hold),
      sourceEnd = round(source.counts[c.last - 1].reference + 0.3);
    c.source = { url: source.url, videoId: source.source, start: sourceStart, end: sourceEnd };
    return `<article><h2>${esc(audit.kata[c.id].name)} · ${c.first}–${c.last}</h2><div class="pair"><div><h3>App · 1× (${(c.frames / c.fps).toFixed(2)}s)</h3><video controls loop preload="none" poster="clips/${c.folder}/0000.jpg" src="clips/${c.folder}.mp4"></video></div><div><h3>Source · 1× (${(sourceEnd - sourceStart).toFixed(2)}s)</h3><video controls loop preload="none" src="clips/${c.folder}-source.mp4"></video><p><a href="${source.url}&t=${sourceStart}">Original video ${sourceStart}–${sourceEnd}s</a></p></div></div></article>`;
  })
  .join('');
writeFileSync(new URL('clips.json', output), JSON.stringify(clips, null, 2) + '\n');
writeFileSync(
  new URL('index.html', output),
  `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Heian timing review</title><style>body{font:16px/1.5 system-ui;background:#142034;color:#edf2fa;margin:2rem auto;max-width:1250px;padding:0 1rem}a{color:#7ed9f4}h1,h2,h3{line-height:1.2}.pair{display:grid;grid-template-columns:1fr 1fr;gap:1rem}video{width:100%;max-height:500px;background:#0a101d}.scroll{overflow:auto}table{border-collapse:collapse;width:100%;font-size:14px}th,td{padding:.65rem;text-align:left;border-bottom:1px solid #435066;white-space:nowrap}th:first-child{white-space:normal;min-width:190px}tr.extended{background:#473a2d}article,section{margin:3rem 0}p{max-width:95ch}@media(max-width:650px){.pair{grid-template-columns:1fr}}</style><h1>Heian rhythm, delivery and forearm timing</h1><p>All 117 counts have source timing targets. Native frames propose activity windows; curated reference intervals anchor the rhythm. Clothing, camera motion and held-pose anchors introduce uncertainty. Asterisks mark timestamps refined by visual review. This is authored animation informed by footage, not motion capture.</p><p>Attack curves build speed and settle over the final 16%; deliberate slow actions use a smooth profile. Punching and pulling fists turn on different schedules. Kick extension has no idle hold. The videos below play at actual speed, without normalization; app and source may have different durations.</p><p>Amber rows need more time than the target by over 0.4s. The app preserves its joint and continuity limits, uses available idle time, then accepts timing drift. These remaining differences are visible here and should guide further pose-path refinement. <a href="../../docs/kata-timing.md">Research and implementation notes</a> · <a href="audit.csv">Timing CSV</a> · <a href="targets.json">Authored targets</a> · <a href="observed.json">Unreviewed activity estimates</a></p>${cards}${tables}</html>`,
);
console.log('Built 117-count timing audit and real-time review gallery.');
