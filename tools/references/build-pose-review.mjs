// Build the offline count-by-count app/reference review from saved renders.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { KATA_CATALOG } from '../../public/js/data/kata-catalog.js';
const root = new URL('../../references/', import.meta.url),
  output = new URL('pose-review/', root);
const notes = {
  'heian-shodan': [
    [
      [1, 3, 6, 10, 12, 14],
      'Lower front stance, extended rear leg, knee-line block and rib-level hikite with rearward elbow.',
    ],
    [[4], 'Short withdrawn-foot hammer-fist finish.'],
    [[18, 19, 20, 21], 'Upright knife-hand and joined fingers.'],
  ],
  'heian-nidan': [
    [[1, 4], 'Vertical front forearm and opposite forehead guard.'],
    [[2, 5], 'Across-body action with retained high guard.'],
    [
      [7],
      'Support foot turned 105°, nearly vertical support leg, slight forward torso lean, 15° sideways face offset and extended kick/backfist.',
    ],
    [[11], 'Spear-hand and supporting palm.'],
    [[16, 19], 'Reverse hanmi inside block.'],
    [[17, 20], 'Retained guard and explicit knee chamber/retraction.'],
  ],
  'heian-sandan': [
    [[2, 3, 5, 6, 11], 'Rise to straight-legged closed stance.'],
    [[9], 'Behind-back wrist escape, turn and extended lateral hammer-fist.'],
    [[12, 14, 16], 'Knee lift beside support leg before stamp/elbow.'],
    [[13, 15, 17], 'Sideward gaze and looping backfist.'],
    [[19, 20], 'Over-shoulder action with opposite rear elbow.'],
  ],
  'heian-yondan': [
    [[1, 2], 'Open double guard with joined fingers.'],
    [[3], 'Low crossed guard.'],
    [[5, 8], 'Both fists at the opposite hip; sole beside supporting knee.'],
    [[6, 9], 'Rebuilt side-kick pelvic tilt, foot frame and lean.'],
    [[7, 10], 'Elbow meets receiving palm.'],
    [[11], 'Low open preparation precedes high knife-hand action.'],
    [[12, 15, 19], 'Head-level front kick with retained guard and pelvic adjustment.'],
    [[14, 18], 'Crossed wedge preparation.'],
    [[25], 'Overhead grab followed by hand pull and knee strike.'],
  ],
  'heian-godan': [
    [[3, 6], 'Closed feet and sideward gaze.'],
    [[8, 9, 10], 'Crossed wrists; open high guard; lower directly.'],
    [[11], 'Closed sliding-punch variant; source D shows open-hand alternative.'],
    [[15], 'Crescent arc with pelvic turn into the receiving palm.'],
    [[16], 'Elbow/palm contact and lateral body direction.'],
    [[17], 'Crossed-stance block faces the next action.'],
    [[19], '270-degree turning jump, tucked knees and low crossed landing.'],
    [[21, 23], 'Open front-stance sweep followed by back-stance manji.'],
    [[22], 'Close feet while retaining upper-body combination.'],
  ],
};
const rows = KATA_CATALOG.map((k) => {
  const m = JSON.parse(readFileSync(new URL('kata/' + k.id + '/manifest.json', root)));
  return {
    id: k.id,
    name: k.name,
    counts: k.info.slice(1, -1).map((info) => {
      const note =
        notes[k.id].find(([ns]) => ns.includes(info.n))?.[1] ||
        'Shared stance, hip/chest coordination and hand-form corrections; technique retained.';
      const selected = Object.keys(m.sources)
        .map((source) => {
          const shots = m.shots.filter((s) => s.movement === info.n && s.source === source);
          return ['reference', 'extension', 'kick sequence']
            .map((phase) => shots.find((s) => s.phase === phase))
            .find(Boolean);
        })
        .filter(Boolean);
      const refs = selected.map((s) => ({
        source: s.source,
        time: s.time,
        phase: s.phase,
        image: '../kata/' + k.id + '/' + s.preview,
        original: '../kata/' + k.id + '/' + s.file,
        video: m.sources[s.source].url + '&t=' + Math.floor(s.time) + 's',
        flags: s.flags,
      }));
      const renders = Object.fromEntries(
        ['before', 'after'].map((stage) => [
          stage,
          Object.fromEntries(
            [15, 90].map((angle) => [
              angle,
              `renders/${stage}/${k.id}-${String(info.n).padStart(2, '0')}-${angle}.jpg`,
            ]),
          ),
        ]),
      );
      for (const path of [
        ...refs.flatMap((r) => [r.image, r.original]),
        ...Object.values(renders).flatMap(Object.values),
      ])
        if (!existsSync(new URL(path, output))) throw new Error('Missing review asset: ' + path);
      return { count: info.n, technique: info.rom, note, references: refs, renders };
    }),
  };
});
const data = {
  reviewed: '2026-12-09',
  scope:
    '117 counted poses; video endpoints and key technique phases; uncalibrated visual authoring, not motion capture',
  kata: rows,
};
writeFileSync(new URL('audit.json', output), JSON.stringify(data, null, 2) + '\n');
const page = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Heian pose review</title><style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0 auto;padding:24px;max-width:1500px;background:#142034;color:#f0f3f8;font:16px/1.5 system-ui}a{color:#8be2d5}p{max-width:95ch;color:#bac9df}nav{display:flex;gap:18px;flex-wrap:wrap}label{display:inline-block;margin:12px 24px 12px 0}select{font:inherit;padding:8px}article{border-top:1px solid #536079;padding:22px 0}h1{font-size:38px}h2{font-size:23px;margin:6px 0}.comparison{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.comparison img{width:100%;max-height:430px;object-fit:contain;background:#142034}.refs{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px}.refs img{width:100%;height:220px;object-fit:contain;background:#101827}figure{margin:0}figcaption{color:#bac9df}.hands{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));max-width:750px;gap:12px}.hands img{width:100%}.phase{display:flex;flex-wrap:wrap;gap:16px}.phase video{width:250px;max-width:100%}details{margin:18px 0}summary{cursor:pointer}button,select{background:#1d2c43;color:white;border:1px solid #788ba9}a:focus-visible,select:focus-visible,summary:focus-visible{outline:3px solid #8be2d5}@media(min-width:1000px){.comparison{max-width:950px}}@media(max-width:600px){body{padding:14px}.refs{grid-template-columns:repeat(2,minmax(0,1fr))}.refs img{height:170px}}
</style><h1>Heian pose review</h1><p>All 117 counts: original and revised app poses, two fixed camera angles and the linked source images. Notes describe the authored correction. Video perspective, body proportions and style differences prevent exact 3D angle inference.</p><nav><a href="../posture-review/index.html">Shared technique/kata postures</a><a href="../nidan7-review/index.html">Nidan 7 body/head audit</a><a href="../stance-review/index.html">Latest front stance correction</a><a href="../timing/index.html">Actual-speed comparisons</a><a href="../index.html">Video reference library</a><a href="../../docs/kata-pose-corrections.md">Technique decisions and validation</a><a href="audit.json">Count-by-count audit data</a></nav><details open><summary>Open hand: joined fingers and tucked thumb</summary><div class="hands"><figure><img src="renders/before/hand-heian-shodan-18.jpg" alt="Original spread fingers"><figcaption>Before · Shodan 18, shutō-uke</figcaption></figure><figure><img src="renders/after/hand-heian-shodan-18.jpg" alt="Revised joined fingers and tucked thumb"><figcaption>After · same technique and view</figcaption></figure></div></details><details><summary>Authored animation phases</summary><p>Each silent clip resamples one counted action into three seconds for inspection. App playback uses its authored timing.</p><div class="phase">${[
  ['heian-sandan', 9],
  ['heian-sandan', 12],
  ['heian-yondan', 11],
  ['heian-yondan', 25],
  ['heian-godan', 15],
  ['heian-godan', 19],
]
  .map(
    ([id, n]) =>
      `<figure><video controls loop muted playsinline preload="none" src="phases/${id}-${n}.mp4"></video><figcaption>${id.replaceAll('-', ' ')} · ${n}</figcaption></figure>`,
  )
  .join(
    '',
  )}</div></details><label>Kata <select id="kata">${rows.map((k) => `<option value="${k.id}">${k.name}</option>`).join('')}</select></label><label>Camera angle <select id="angle"><option value="15">Oblique (15°)</option><option value="90">Side (90°)</option></select></label><main id="gallery"></main><script id="data" type="application/json">${JSON.stringify(data).replaceAll('</', '<\\/')}</script><script>
const data=JSON.parse(document.getElementById('data').textContent),select=document.getElementById('kata'),angle=document.getElementById('angle');
function render(){const kata=data.kata.find(k=>k.id===select.value);document.getElementById('gallery').innerHTML=kata.counts.map(c=>'<article id="count-'+c.count+'"><h2>'+c.count+' · '+c.technique+'</h2><p>'+c.note+'</p><div class="comparison">'+['before','after'].map(stage=>'<figure><a href="'+c.renders[stage][angle.value]+'"><img loading="lazy" src="'+c.renders[stage][angle.value]+'" alt="'+stage+' count '+c.count+'"></a><figcaption>'+stage+'</figcaption></figure>').join('')+'</div><details><summary>'+c.references.length+' video reference images</summary><div class="refs">'+c.references.map(r=>'<figure><a href="'+r.original+'"><img loading="lazy" src="'+r.image+'" alt="Count '+c.count+' source '+r.source+'"></a><figcaption><a href="'+r.video+'">Source '+r.source+' · '+r.time.toFixed(3)+'s</a></figcaption><small>'+r.flags.join(' ')+'</small></figure>').join('')+'</div></details></article>').join('');}
select.onchange=angle.onchange=render;render();
</script></html>`;
writeFileSync(new URL('index.html', output), page);
console.log(
  'Built review:',
  rows.reduce((n, k) => n + k.counts.length, 0),
  'counts',
);
