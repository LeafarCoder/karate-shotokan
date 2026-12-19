import { readdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const root = new URL('../public/', import.meta.url);
async function walk(dir) {
  const entries = await readdir(new URL(dir, root), { withFileTypes: true });
  return (
    await Promise.all(
      entries.map((e) => (e.isDirectory() ? walk(`${dir}${e.name}/`) : `${dir}${e.name}`)),
    )
  ).flat();
}
export async function buildManifest({ local = false } = {}) {
  const files = [
    // The local model picker must keep working when the dev server stops.
    ...(local ? (await walk('models/')).filter((name) => /\.(glb|json)$/.test(name)) : []),
    'index.html',
    'library.html',
    'manifest.webmanifest',
    'images/dojo/founder.png',
    'images/ferroviarios/club-crest.png',
    'images/ferroviarios/karate-chart.png',
    'images/ferroviarios/sports-mural.png',
    ...(await walk('images/scenes/')),
    ...(await walk('images/materials/')),
    ...(await walk('js/')),
    ...(await walk('css/')),
    ...(await walk('icons/')),
    'vendor/three/three.min.js',
    'vendor/three/GLTFLoader.js',
  ].sort();
  const hash = createHash('sha256');
  // Worker-only changes need a separate cache too, so installation stays atomic.
  hash.update(await readFile(new URL('sw.js', root)));
  for (const file of files) {
    hash.update(file);
    hash.update(await readFile(new URL(file, root)));
  }
  return { revision: hash.digest('hex').slice(0, 16), files: files.map((f) => `./${f}`) };
}
