import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { buildManifest } from './precache.mjs';
import { needsOpening } from '../public/js/walkthrough.js';

const preferences = new Map([
  ['kihon3d.walkthrough.v1', 'seen'],
  ['kihon3d.env', 'vulcao'],
]);
const read = (key) => preferences.get(key);
assert.ok(needsOpening(read), 'an old tour and saved scene must not skip the new opening');
preferences.set('kihon3d.opening.v1', 'seen');
assert.equal(needsOpening(read), false, 'return to practice after the new opening');
preferences.clear();
assert.ok(needsOpening(read), 'clearing site data restores the opening');
assert.ok(
  needsOpening(() => {
    throw new Error('storage unavailable');
  }),
);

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
const html = await readFile(new URL('index.html', root), 'utf8');
for (const [, name] of html.matchAll(/<button data-env="([^"]+)"/g)) {
  assert(
    context.self.__PRECACHE.files.includes(`./images/scenes/${name}.webp`),
    `offline preview for ${name}`,
  );
}
const hash = createHash('sha256');
hash.update(await readFile(new URL('sw.js', root)));
for (const file of context.self.__PRECACHE.files) {
  hash.update(file.slice(2));
  hash.update(await readFile(new URL(file, root)));
}
assert.equal(
  context.self.__PRECACHE.revision,
  hash.digest('hex').slice(0, 16),
  'run npm run pwa:build after changing shell files',
);
const workerSource = await readFile(new URL('sw.js', root), 'utf8');
const scope = 'https://example.test/karate/';
const storage = new Map([
  ['kihon-shell-old', new Map()],
  ['other-app', new Map()],
]);
function worker(revision, manifest = context.self.__PRECACHE) {
  const handlers = {};
  const state = { skipped: false, claimed: false, failInstall: false, failStorage: false };
  const self = {
    __PRECACHE: { ...manifest, revision },
    registration: { scope },
    location: { origin: 'https://example.test' },
    skipWaiting: async () => {
      assert.equal(storage.get(`kihon-shell-${revision}`).size, self.__PRECACHE.files.length);
      state.skipped = true;
    },
    clients: { claim: async () => (state.claimed = true) },
    addEventListener: (name, fn) => (handlers[name] = fn),
  };
  vm.runInNewContext(workerSource, {
    self,
    importScripts: () => {},
    caches: {
      open: async (key) => {
        if (state.failStorage) throw new Error('storage unavailable');
        if (!storage.has(key)) storage.set(key, new Map());
        const entries = storage.get(key);
        return {
          addAll: async (requests) => {
            if (state.failInstall) throw new Error('download failed');
            for (const request of requests) {
              assert.equal(request.cache, 'reload', 'precache bypasses stale HTTP entries');
              entries.set(
                request.url,
                new Response(request.url, {
                  headers: {
                    'Content-Type': request.url.endsWith('.html') ? 'text/html' : 'text/javascript',
                  },
                }),
              );
            }
          },
          match: async (url) => {
            const stored = entries.get(url);
            if (!stored) return;
            const response = stored.clone();
            // Cache Storage preserves the followed-redirect flag from Pages' HTML responses.
            Object.defineProperty(response, 'redirected', { value: url.endsWith('.html') });
            return response;
          },
        };
      },
      keys: async () => [...storage.keys()],
      delete: async (key) => storage.delete(key),
    },
    URL,
    Request,
    Response,
    fetch: async (request) => {
      if (!state.online) throw new Error('offline');
      return new Response(`network: ${request.url}`);
    },
  });
  function lifecycle(name) {
    let pending;
    handlers[name]({ waitUntil: (promise) => (pending = promise) });
    return pending;
  }
  function request(path, options = {}) {
    let pending;
    handlers.fetch({
      request: { url: new URL(path, scope).href, method: 'GET', mode: 'navigate', ...options },
      respondWith: (promise) => (pending = promise),
    });
    return pending;
  }
  return { state, lifecycle, request };
}

const localManifest = await buildManifest({ local: true });
assert.notEqual(localManifest.revision, context.self.__PRECACHE.revision);
const local = worker(localManifest.revision, localManifest);
await local.lifecycle('install');
for (const name of ['mpfb-human', 'kento', 'karate-prototype', 'sensei']) {
  for (const ext of ['glb', 'json']) {
    const path = `models/${name}.${ext}`;
    assert(!context.self.__PRECACHE.files.includes('./' + path), 'models stay local');
    const response = await local.request(path, { mode: 'cors' });
    assert.equal(await response.text(), scope + path, 'local model is available offline');
  }
}

const current = worker(context.self.__PRECACHE.revision);
await current.lifecycle('install');
assert.equal(current.state.skipped, true, 'a completely cached update activates immediately');
assert.ok(storage.has('kihon-shell-old'), 'installation leaves the active cache intact');
await current.lifecycle('activate');
assert.equal(current.state.claimed, true);
assert.equal(storage.has('kihon-shell-old'), false);
assert.ok(storage.has('other-app'), 'cleanup preserves unrelated caches');
for (const [path, page] of [
  ['', 'index.html'],
  ['?source=home', 'index.html'],
  ['index.html?source=library', 'index.html'],
  ['library.html', 'library.html'],
  ['library.html?source=app', 'library.html'],
  ['library?kata=heian-shodan', 'library.html'],
]) {
  const response = await current.request(path);
  assert.equal(await response.text(), scope + page, 'offline navigation preserves the page');
  assert.equal(response.redirected, false, 'cached HTML is valid for manual-redirect navigation');
  assert.equal(response.headers.get('Content-Type'), 'text/html');
}
const asset = await current.request('js/app.js', { mode: 'cors' });
assert.equal(await asset.text(), scope + 'js/app.js');
for (const [path, options] of [
  ['models/mpfb-human.glb', { mode: 'cors' }],
  ['missing/', {}],
  ['/outside/', {}],
  ['https://other.test/', {}],
  ['index.html', { method: 'POST' }],
])
  assert.equal(current.request(path, options), undefined, 'unhandled requests use the browser');

const failed = worker('failed');
failed.state.failInstall = true;
await assert.rejects(failed.lifecycle('install'), /download failed/);
assert.equal(failed.state.skipped, false, 'an incomplete shell never replaces the working worker');
assert.ok(storage.has(`kihon-shell-${context.self.__PRECACHE.revision}`));

current.state.online = true;
storage.get(`kihon-shell-${context.self.__PRECACHE.revision}`).delete(scope + 'index.html');
assert.equal(
  await (await current.request('')).text(),
  `network: ${scope}`,
  'evicted HTML uses network',
);
current.state.failStorage = true;
assert.equal(
  await (await current.request('')).text(),
  `network: ${scope}`,
  'storage failure uses network',
);

const pwaSource = await readFile(new URL('js/pwa.js', root), 'utf8');
async function page(initiallyControlled, secure = true) {
  const events = {},
    windowEvents = {},
    documentEvents = {};
  const state = { reloads: 0, checks: 0, registrations: 0, warnings: 0 };
  const document = {
    visibilityState: 'visible',
    addEventListener: (name, handler) => (documentEvents[name] = handler),
  };
  const serviceWorker = {
    controller: initiallyControlled ? {} : null,
    addEventListener: (name, handler) => (events[name] = handler),
    register: async (url, options) => {
      state.registrations++;
      assert.equal(url, './sw.js', 'the worker URL stays stable for existing installations');
      assert.equal(options.updateViaCache, 'none');
      return {
        update: async () => {
          state.checks++;
          if (state.offline) throw new Error('offline');
        },
      };
    },
  };
  vm.runInNewContext(pwaSource, {
    navigator: { serviceWorker },
    window: {
      isSecureContext: secure,
      location: { reload: () => state.reloads++ },
      addEventListener: (name, handler) => (windowEvents[name] = handler),
    },
    document,
    console: { warn: () => state.warnings++ },
  });
  await new Promise((resolve) => setImmediate(resolve));
  return { state, events, windowEvents, documentEvents, document };
}
const returning = await page(true);
assert.equal(returning.state.checks, 1);
returning.events.controllerchange();
returning.events.controllerchange();
assert.equal(returning.state.reloads, 1, 'an update reloads an existing session exactly once');
returning.document.visibilityState = 'hidden';
returning.documentEvents.visibilitychange();
assert.equal(returning.state.checks, 1, 'backgrounding does not check for updates');
returning.document.visibilityState = 'visible';
returning.documentEvents.visibilitychange();
returning.windowEvents.pageshow();
returning.windowEvents.online();
assert.equal(
  returning.state.checks,
  4,
  'resume, restored pages and reconnection check for updates',
);
returning.state.offline = true;
returning.windowEvents.online();
await new Promise((resolve) => setImmediate(resolve));
assert.equal(returning.state.warnings, 1, 'offline update failures are caught');
const firstVisit = await page(false);
firstVisit.events.controllerchange();
assert.equal(firstVisit.state.reloads, 0, 'first installation does not reload');
firstVisit.events.controllerchange();
assert.equal(
  firstVisit.state.reloads,
  1,
  'a later update reloads even on a long-lived first visit',
);
assert.equal((await page(true, false)).state.registrations, 0);
for (const file of ['index.html', 'library.html']) {
  assert.match(await readFile(new URL(file, root), 'utf8'), /src="\.\/js\/pwa\.js"/);
}
console.log(
  'PWA manifest, atomic updates, redirected/offline navigation and automatic reload checks passed',
);
