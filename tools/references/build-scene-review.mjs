import { readFile, writeFile, mkdir } from 'node:fs/promises';
const out = new URL('../../references/scene-review/', import.meta.url);
const scenes = [
  [
    'natureza',
    'Forest',
    'Visible branching trunks, smaller layered leaves, airy mixed canopy, low ferns, grass and leaf litter.',
  ],
  ['dojo', 'Dojo', 'A small side-wall bench and folded towel, outside the practice floor.'],
  ['praia', 'Beach', 'Two small shoreline pockets of shells and weathered seaweed stems.'],
  ['vulcao', 'Volcano', 'Muted mineral crust at existing rocky outcrops.'],
  ['neve', 'Snow sanctuary', 'A sparse approach trail and small icicles beneath the shrine eave.'],
];
await mkdir(out, { recursive: true });
let html =
  '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Scene detail review · Embusen</title><style>body{background:#142133;color:#edf0fa;font:17px/1.5 system-ui;max-width:1500px;margin:auto;padding:28px}a{color:#8ce0d4}.pair{display:grid;grid-template-columns:1fr 1fr;gap:14px}figure{margin:0}img{width:100%;display:block}figcaption{padding:8px}section{margin:40px 0}table{border-collapse:collapse}td,th{padding:6px 16px;text-align:left;border-bottom:1px solid #35445a}@media(max-width:700px){.pair{grid-template-columns:1fr}}</style><a href="../index.html">Reference library</a><h1>Scene detail review</h1><p>Fixed cameras and the same human model compare the scene revisions. Details stay around the edges so the kata area remains clear. Forest foliage uses instancing; individual leaves add geometric detail while reducing the number of drawing batches.</p>';
const audit = [];
for (const [id, title, note] of scenes) {
  html += `<section><h2>${title}</h2><p>${note}</p>`;
  for (const view of ['practice', 'landscape']) {
    html += '<div class="pair">';
    for (const stage of ['before', 'after'])
      html += `<figure><img loading="lazy" src="${stage}/${id}-${view}.jpg" alt="${title}, ${stage}, ${view} camera"><figcaption>${stage} · ${view} camera</figcaption></figure>`;
    html += '</div>';
  }
  const before = JSON.parse(await readFile(new URL(`before/${id}-practice.json`, out))),
    after = JSON.parse(await readFile(new URL(`after/${id}-practice.json`, out)));
  audit.push({ id, before, after });
  html += '<table><tr><th>Fixed-view renderer counter</th><th>Before</th><th>After</th></tr>';
  for (const key of ['calls', 'triangles', 'geometries'])
    html += `<tr><td>${key}</td><td>${before[key]}</td><td>${after[key]}</td></tr>`;
  html += '</table></section>';
}
html +=
  '<p>These are renderer counters from the saved desktop view, including the human model and shadows. They are not phone frame-rate measurements. The foliage increases triangle detail; instancing reduces draw calls. Procedural animation respects the existing reduced-motion preference.</p>';
await writeFile(new URL('index.html', out), html);
await writeFile(new URL('audit.json', out), JSON.stringify(audit, null, 2) + '\n');
console.log('Built five-scene before/after gallery.');
