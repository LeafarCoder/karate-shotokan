// Render all counted poses and open-hand close-ups with the actual human mesh.
// node tools/references/render-poses.mjs [--baseline /snapshot/root] [--stage before]
// A baseline root must contain js/ copied before the changes under review.
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (key) => {
  const i = process.argv.indexOf(key);
  return i < 0 ? undefined : process.argv[i + 1];
};
const only = arg('--only');
const selectedViews = (arg('--views') || '').split(',').filter(Boolean);
const angles = (arg('--angles') || '15,90').split(',').map(Number);
const sceneReview = process.argv.includes('--scenes');
const postureReview = process.argv.includes('--postures');
const headReview = process.argv.includes('--head');
const timingClips = process.argv.includes('--timing');
const baseline = arg('--baseline'),
  stage = arg('--stage') || 'after';
if (!['before', 'after'].includes(stage)) throw new Error('Stage must be before or after');
const output = resolve(
  root,
  arg('--output') ||
    (sceneReview
      ? 'references/scene-review'
      : postureReview
        ? 'references/posture-review'
        : headReview
          ? 'references/head-review'
          : 'references/pose-review/renders'),
  stage,
);
await mkdir(output, { recursive: true });
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.glb': 'model/gltf-binary',
};
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  let base = resolve(root, 'public'),
    relative = path.slice(1);
  if (path === '/review.html') {
    base = resolve(root, 'tools/references');
    relative = 'review-scene.html';
  }
  if (path.startsWith('/before/') && baseline) {
    base = resolve(baseline);
    relative = path.slice('/before/'.length);
  }
  const file = resolve(base, relative);
  if (!file.startsWith(base + sep)) {
    res.writeHead(403).end();
    return;
  }
  try {
    const data = await readFile(file);
    res
      .writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' })
      .end(data);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const profile = await mkdtemp(resolve(tmpdir(), 'kata-pose-review-'));
const browser = spawn(
  process.env.KATA_REVIEW_BROWSER || '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  [
    '--headless',
    '--no-sandbox',
    '--no-first-run',
    '--disable-extensions',
    '--disable-background-networking',
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
    '--remote-debugging-port=0',
    '--user-data-dir=' + profile,
    'about:blank',
  ],
  { stdio: 'ignore' },
);
let ws;
try {
  let port;
  for (let n = 0; n < 100; n++) {
    try {
      port = (await readFile(resolve(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0];
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  if (!port)
    throw new Error('Browser did not start; set KATA_REVIEW_BROWSER to a Chromium executable');
  const tabs = await fetch('http://127.0.0.1:' + port + '/json').then((r) => r.json());
  ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let serial = 0;
  const waiting = new Map(),
    errors = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) {
      const p = waiting.get(m.id);
      waiting.delete(m.id);
      m.error ? p.reject(m.error) : p.resolve(m.result);
    }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
      errors.push(m.params.args);
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++serial;
      waiting.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
    return r.result.value;
  };
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.navigate', {
    url: `http://127.0.0.1:${server.address().port}/review.html` + (baseline ? '?before=1' : ''),
  });
  let ready = false;
  for (let n = 0; n < 150; n++) {
    ready = await evaluate('Boolean(window.ready)');
    if (ready) break;
    if (errors.length) throw new Error(JSON.stringify(errors));
    await new Promise((r) => setTimeout(r, 100));
  }
  if (!ready) throw new Error('Review scene failed to load');
  const catalog = await evaluate('window.catalog');
  if (sceneReview) {
    for (const kind of ['dojo', 'ferroviarios', 'natureza', 'praia', 'vulcao', 'neve']) {
      if (only && only !== kind) continue;
      for (const view of kind === 'natureza'
        ? ['practice', 'landscape', 'river', 'river-reverse']
        : kind === 'dojo'
          ? [
              'practice',
              'landscape',
              'equipment',
              'garden-entry',
              'garden',
              'garden-depth',
              'floor',
              'students',
              'students-later',
              'mat-corner',
              'partners',
              'partners-later',
            ]
          : kind === 'ferroviarios'
            ? [
                'practice',
                'floor',
                'landscape',
                'stage-crest',
                'stage-crest-low',
                'entrance',
                'entrance-corner',
                'entrance-wall',
                'waiting-seats',
                'mural',
                'windows',
                'founder',
                'side-exit',
                'equipment',
                'kicking-planks',
                'stage-storage',
                'ceiling',
                'overhead',
                'zoom-ladders',
                'zoom-windows',
                'whiteboard',
                'seat-detail',
                'wooden-door',
                'window-detail',
                'floor-corner',
              ]
            : kind === 'praia'
              ? ['practice', 'landscape', 'beacon', 'beacon-quarter']
              : kind === 'vulcao'
                ? [
                    'practice',
                    'landscape',
                    'lava-join',
                    'lava-join-later',
                    'reverse',
                    'low',
                    'mobile',
                  ]
                : ['practice', 'landscape']) {
        if (selectedViews.length && !selectedViews.includes(view)) continue;
        const r = await evaluate(
          `window.captureEnvironment('${kind}','${view}',${view === 'beacon-quarter' ? 7.5 : view === 'partners-later' ? 2.1 : view.endsWith('-later') ? 1.3 : 0})`,
        );
        await writeFile(resolve(output, `${kind}-${view}.jpg`), Buffer.from(r.image, 'base64'));
        await writeFile(
          resolve(output, `${kind}-${view}.json`),
          JSON.stringify(r.stats, null, 2) + '\n',
        );
      }
      console.log('Rendered environment', stage, kind);
    }
  } else if (postureReview) {
    const cases = [
      ['gyaku', 0, 'gyaku-kamae', 0],
      ['gyaku', 1, 'gyaku-finish', 0],
      ['zenkutsu', 1, 'zenkutsu', 0],
      ['oi', 2, 'oi-finish', 0],
      ['gedan_barai', 2, 'gedan-finish', 0],
      ['age_uke', 2, 'age-finish', 0],
      ['kata:heian-nidan', 21, 'nidan-21', 180],
      ['kata:heian-shodan', 1, 'shodan-1', 90],
    ];
    for (const [id, index, label, heading] of cases)
      for (const angle of angles) {
        const data = await evaluate(`window.capturePosture('${id}',${index},${angle},${heading})`);
        await writeFile(resolve(output, `${label}-${angle}.jpg`), Buffer.from(data, 'base64'));
      }
    console.log('Rendered shared-posture review', stage);
  } else if (headReview) {
    for (const [id, count] of [
      ['heian-nidan', 7],
      ['heian-yondan', 6],
      ['heian-yondan', 9],
    ])
      for (const angle of [20, 90]) {
        const data = await evaluate(`window.captureHead('${id}',${count},${angle})`);
        await writeFile(
          resolve(output, `${id}-${count}-${angle}.jpg`),
          Buffer.from(data, 'base64'),
        );
      }
    console.log('Rendered neck/head review', stage);
  } else if (timingClips) {
    const clips = [
      ['heian-shodan', 15, 17, 160],
      ['heian-nidan', 6, 8, 90],
      ['heian-sandan', 17, 18, 160],
      ['heian-yondan', 1, 2, 90],
      ['heian-godan', 8, 12, 15],
      ['heian-godan', 15, 16, 90],
    ];
    const oldClips = only
      ? JSON.parse(await readFile(resolve(root, 'references/timing/clips.json'), 'utf8'))
      : [];
    const manifest = oldClips.filter((c) => only !== c.id + ':' + c.first);
    for (const [id, first, last, angle] of clips) {
      if (only && only !== id + ':' + first) continue;
      const kata = catalog.find((k) => k.id === id),
        start = kata.steps.find((s) => s.n === first).start;
      const end = kata.steps.find((s) => s.n === last).time + 0.3,
        folder = resolve(root, 'references/timing/clips', id + '-' + first + '-' + last);
      await rm(folder, { recursive: true, force: true });
      await mkdir(folder, { recursive: true });
      const fps = 24,
        total = Math.ceil((end - start) * fps);
      for (let f = 0; f < total; f++) {
        const result = await evaluate(
          `window.capture('${id}',${first},${angle},${start + f / fps})`,
        );
        await writeFile(
          resolve(folder, `${String(f).padStart(4, '0')}.jpg`),
          Buffer.from(result.image, 'base64'),
        );
      }
      manifest.push({
        id,
        first,
        last,
        angle,
        start,
        end,
        fps,
        frames: total,
        folder: folder.split('/').at(-1),
      });
      console.log('Rendered real-time clip', id, first, last, total, 'frames');
    }
    await writeFile(
      resolve(root, 'references/timing/clips.json'),
      JSON.stringify(manifest, null, 2) + '\n',
    );
  } else {
    for (const k of catalog) {
      for (const step of k.steps.filter((s) => !only || only === k.id + ':' + s.n))
        for (const angle of angles) {
          const result = await evaluate(`window.capture('${k.id}',${step.n},${angle})`);
          await writeFile(
            resolve(output, `${k.id}-${String(step.n).padStart(2, '0')}-${angle}.jpg`),
            Buffer.from(result.image, 'base64'),
          );
        }
      const captured = k.steps.filter((s) => !only || only === k.id + ':' + s.n).length;
      if (captured) console.log('Rendered', stage, k.id, captured, 'counts');
    }
    if (!baseline) {
      const phaseDir = resolve(root, 'references/pose-review/phases');
      await mkdir(phaseDir, { recursive: true });
      for (const [id, count] of [
        ['heian-sandan', 9],
        ['heian-sandan', 12],
        ['heian-yondan', 11],
        ['heian-yondan', 25],
        ['heian-godan', 15],
        ['heian-godan', 19],
      ]) {
        if (only && only !== id + ':' + count) continue;
        const folder = resolve(phaseDir, id + '-' + count);
        await mkdir(folder, { recursive: true });
        const step = catalog.find((k) => k.id === id).steps.find((s) => s.n === count);
        for (let f = 0; f < 36; f++) {
          const time = step.start + ((step.time - step.start + 0.2) * f) / 35;
          const result = await evaluate(`window.capture('${id}',${count},90,${time})`);
          await writeFile(
            resolve(folder, `${String(f).padStart(3, '0')}.jpg`),
            Buffer.from(result.image, 'base64'),
          );
        }
      }
    }
    for (const [id, n, side] of [
      ['heian-shodan', 18, 'L'],
      ['heian-nidan', 11, 'R'],
      ['heian-yondan', 1, 'L'],
    ]) {
      const data = await evaluate(`window.captureHand('${id}',${n},'${side}')`);
      await writeFile(resolve(output, `hand-${id}-${n}.jpg`), Buffer.from(data, 'base64'));
    }
  }
  if (errors.length) throw new Error(JSON.stringify(errors));
  await send('Browser.close');
} finally {
  ws?.close();
  browser.kill('SIGTERM');
  server.close();
  await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
