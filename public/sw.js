/* Prepare the entire shell before activating an update and reloading open pages. */
importScripts('./precache-manifest.js');
const shell = `kihon-shell-${self.__PRECACHE.revision}`;
const shellUrls = new Set(
  self.__PRECACHE.files.map((file) => new URL(file, self.registration.scope).href),
);
const pages = new Map();
for (const href of shellUrls) {
  if (!href.endsWith('.html')) continue;
  pages.set(href, href);
  // Pages redirects index.html to / and other HTML pages to extensionless URLs.
  pages.set(href.replace(/(?:index)?\.html$/, ''), href);
}
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(shell);
      await cache.addAll([...shellUrls].map((url) => new Request(url, { cache: 'reload' })));
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith('kihon-shell-') && key !== shell) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Large models and audio remain network resources rather than filling phone storage.
  const navigation = request.mode === 'navigate';
  const cacheKey = navigation ? pages.get(url.origin + url.pathname) : url.href;
  if (navigation ? !cacheKey : !shellUrls.has(cacheKey)) return;
  event.respondWith(
    (async () => {
      let response;
      try {
        response = await (await caches.open(shell)).match(cacheKey);
      } catch {
        // A storage failure must not prevent an online launch.
      }
      response ||= await fetch(request);
      // A cached, followed redirect is invalid for a navigation's manual redirect
      // mode (notably on iOS). Return the HTML without its redirect history.
      return navigation && response.redirected
        ? new Response(response.body, {
            status: response.status,
            statusText: response.statusText,
            headers: response.headers,
          })
        : response;
    })(),
  );
});
