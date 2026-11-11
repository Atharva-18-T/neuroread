/**
 * E6 — offline support.
 *
 * Two payoffs, and the second is the one that matters on the day: a reader on
 * a poor connection can still open what they have already read, and a
 * demonstration cannot be killed by the room's Wi-Fi.
 *
 * The rule that shapes everything here: **API responses are never cached**.
 * They carry someone's reading, and a service worker cache is readable by
 * anything else running on this origin. Only the application's own static
 * files are stored.
 */

const VERSION = 'neuroread-v1';
const SHELL = `${VERSION}-shell`;
const ASSETS = `${VERSION}-assets`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(['/', '/manifest.webmanifest', '/icon.svg']))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache anything from the API: it is the reader's own data, and a
  // stale answer here would be worse than no answer.
  if (url.pathname.startsWith('/api/')) return;

  // Navigations: try the network so a deploy is picked up, fall back to the
  // cached shell so the app still opens with no connection.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          void caches.open(SHELL).then((cache) => cache.put('/', copy));
          return response;
        })
        .catch(async () => (await caches.match('/')) ?? Response.error()),
    );
    return;
  }

  // Static assets are content-hashed, so a cached one is never the wrong one.
  // Serve it immediately and refresh in the background.
  event.respondWith(
    caches.open(ASSETS).then(async (cache) => {
      const cached = await cache.match(request);

      const network = fetch(request)
        .then((response) => {
          if (response.ok) void cache.put(request, response.clone());
          return response;
        })
        .catch(() => cached ?? Response.error());

      return cached ?? network;
    }),
  );
});
