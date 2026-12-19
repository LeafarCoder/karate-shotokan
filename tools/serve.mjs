// Local-only static server. Production hosting serves public/ directly.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildManifest } from './precache.mjs';

const root = fileURLToPath(new URL('../public/', import.meta.url));
const port = Number(process.env.PORT || 8000);
const mime = {
  '.webmanifest': 'application/manifest+json',
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
};
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let path = resolve(root, '.' + decodeURIComponent(url.pathname));
    if (path !== root.slice(0, -1) && !path.startsWith(root)) {
      res.writeHead(403).end('Forbidden');
      return;
    }
    if ((await stat(path)).isDirectory()) path += sep + 'index.html';
    // Keep the local worker in sync with edits without changing the production manifest.
    const body =
      path === resolve(root, 'precache-manifest.js')
        ? `self.__PRECACHE = ${JSON.stringify(await buildManifest({ local: true }))};`
        : await readFile(path);
    res
      .writeHead(200, {
        'Content-Type': mime[extname(path)] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      })
      .end(body);
  } catch (error) {
    const status =
      error instanceof URIError
        ? 400
        : error.code === 'ENOENT' || error.code === 'ENOTDIR'
          ? 404
          : 500;
    res.writeHead(status).end(status === 404 ? 'Not found' : 'Request failed');
  }
});
server.listen(port, '127.0.0.1', () => console.log(`Embusen: http://127.0.0.1:${port}`));
