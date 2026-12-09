import { readFile, writeFile } from 'node:fs/promises';
const out = new URL('../../references/forest-review/', import.meta.url);
const views = [
  ['practice', 'Clear training area'],
  ['landscape', 'Fuller, layered woodland'],
  ['river', 'River continuation'],
  ['river-reverse', 'River in the opposite direction'],
];
let html =
  '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fuller forest and river · Embusen</title><style>body{background:#142133;color:#edf0fa;font:17px/1.5 system-ui;max-width:1500px;margin:auto;padding:28px}a{color:#8ce0d4}.pair{display:grid;grid-template-columns:1fr 1fr;gap:14px}figure{margin:0}img{width:100%;display:block}figcaption{padding:8px}section{margin:36px 0}table{border-collapse:collapse}th,td{padding:8px 16px;border-bottom:1px solid #35445a;text-align:left}@media(max-width:700px){.pair{grid-template-columns:1fr}}</style><a href="../scene-review/index.html">Earlier five-scene review</a><h1>Fuller woodland and longer river</h1><p>Overlapping near and distant crowns replace the sparse tree spacing. Ferns, grasses, broad-leaf rosettes, low shrubs and moss grow around tree roots and stream banks, with a clear training glade. Water and irregular banks continue for 200 metres, with both ends beyond the fog horizon. Ripple spacing is preserved.</p><p>Same fixed cameras and model before and after. The river views also show how the water continues between trees rather than stopping at a visible cap.</p>';
for (const [view, title] of views) {
  html += `<section><h2>${title}</h2><div class="pair">`;
  for (const stage of ['before', 'after'])
    html += `<figure><img loading="lazy" src="${stage}/natureza-${view}.jpg" alt="${stage}, ${title}"><figcaption>${stage}</figcaption></figure>`;
  html += '</div></section>';
}
const audit = {
  before: JSON.parse(await readFile(new URL('before/natureza-practice.json', out))),
  after: JSON.parse(await readFile(new URL('after/natureza-practice.json', out))),
};
html +=
  '<h2>Fixed-view renderer counters</h2><table><tr><th>Counter</th><th>Before</th><th>After</th></tr>';
for (const key of ['calls', 'triangles', 'geometries'])
  html += `<tr><td>${key}</td><td>${audit.before[key]}</td><td>${audit.after[key]}</td></tr>`;
html +=
  '</table><p>The fuller canopy adds triangle detail. Vegetation and bank stones use instancing to keep draw calls bounded. These counters include the model and shadows and are not measurements of phone frame rate. Reduced motion keeps the foliage static.</p>';
await writeFile(new URL('index.html', out), html);
await writeFile(new URL('audit.json', out), JSON.stringify(audit, null, 2) + '\n');
console.log('Built four-view forest and river review.');
