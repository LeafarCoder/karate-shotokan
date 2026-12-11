/* The shell updates atomically on the next visit, without interrupting a kata. */
importScripts('./precache-manifest.js');
const shell = `kihon-shell-${self.__PRECACHE.revision}`;
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(shell).then((cache) => cache.addAll(self.__PRECACHE.files)));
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
  if (
    !self.__PRECACHE.files.some(
      (file) => new URL(file, self.registration.scope).href === url.href,
    ) &&
    request.mode !== 'navigate'
  )
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(shell);
      const navigationUrl = new URL(url);
      navigationUrl.search = '';
      navigationUrl.hash = '';
      const requestedPath = url.pathname.endsWith('/')
        ? new URL('./index.html', self.registration.scope).href
        : navigationUrl.href;
      return (
        (await cache.match(request.mode === 'navigate' ? requestedPath : request)) || fetch(request)
      );
    })(),
  );
});
