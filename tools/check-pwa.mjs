import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
const root = new URL('../public/', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('manifest.webmanifest', root)));
assert.equal(manifest.display, 'standalone');
assert.equal(manifest.lang, 'pt-PT');
for (const icon of manifest.icons) {
  const png = await readFile(new URL(icon.src, root));
  assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.sizes);
}
const context = { self: {} };
vm.runInNewContext(await readFile(new URL('precache-manifest.js', root), 'utf8'), context);
const hash = createHash('sha256');
for (const file of context.self.__PRECACHE.files) {
  hash.update(file.slice(2));
  hash.update(await readFile(new URL(file, root)));
}
assert.equal(
  context.self.__PRECACHE.revision,
  hash.digest('hex').slice(0, 16),
  'run npm run pwa:build after changing shell files',
);
const handlers = {},
  storage = new Map();
const scope = 'https://example.test/karate/';
const cache = {
  addAll: async (files) => {
    for (const file of files) storage.set(new URL(file, scope).href, new Response(file));
  },
  match: async (request) =>
    storage.get(typeof request === 'string' ? request : request.url)?.clone(),
};
const self = {
  __PRECACHE: context.self.__PRECACHE,
  registration: { scope },
  location: { origin: 'https://example.test' },
  clients: { claim: async () => {} },
  addEventListener: (name, fn) => (handlers[name] = fn),
};
vm.runInNewContext(await readFile(new URL('sw.js', root), 'utf8'), {
  self,
  importScripts: () => {},
  caches: { open: async () => cache, keys: async () => [], delete: async () => {} },
  URL,
  fetch: () => {
    throw new Error('offline');
  },
});
let pending;
handlers.install({ waitUntil: (p) => (pending = p) });
await pending;
let response;
handlers.fetch({
  request: { url: scope, method: 'GET', mode: 'navigate' },
  respondWith: (p) => (response = p),
});
assert.equal(await (await response).text(), './index.html');
for (const path of ['library.html', 'library.html?source=app', 'index.html?source=library']) {
  response = undefined;
  handlers.fetch({
    request: { url: scope + path, method: 'GET', mode: 'navigate' },
    respondWith: (p) => (response = p),
  });
  assert.equal(
    await (await response).text(),
    './' + path.split('?')[0],
    'offline navigation preserves the requested page',
  );
}
response = undefined;
handlers.fetch({
  request: { url: scope + 'models/mpfb-human.glb', method: 'GET', mode: 'cors' },
  respondWith: (p) => (response = p),
});
assert.equal(response, undefined, 'large assets are not precached');
handlers.fetch({
  request: { url: scope + 'index.html', method: 'POST' },
  respondWith: () => assert.fail('must ignore writes'),
});
console.log('Install manifest, icon dimensions, cache revision and offline shell checks passed');
