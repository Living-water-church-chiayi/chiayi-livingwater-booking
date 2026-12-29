// Vite supplies the exact HTML and hashed assets for this release.
const BUILD = /* precache manifest */ null;
const CACHE_PREFIX = 'chiayi-livingwater-booking:';
const CACHE_NAME = CACHE_PREFIX + BUILD.id;
const CORE_FILES = [
  'manifest.webmanifest', 'logo.svg', 'favicon.svg', 'apple-touch-icon.png',
  'icon-192.png', 'icon-512.png',
];
const scope = self.registration.scope;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const requests = [...BUILD.files, ...CORE_FILES].map((file) =>
      new Request(new URL(file, scope), { cache: 'reload' })
    );
    // A partial download must not replace the last working offline version.
    await cache.addAll(requests);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    const obsolete = names.filter((name) =>
      name === 'chiayi-livingwater-pwa-v1' || (name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
    );
    await Promise.all(obsolete.map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

function offlinePage() {
  return new Response(BUILD.html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

async function loadCalendar(request) {
  try {
    // An old HTML shell can still load the client that wrote directly to Firestore.
    // Revalidate it even if the browser considers the cached response fresh.
    const response = await fetch(request, { cache: 'no-cache' });
    if (response.status >= 500) return offlinePage();
    if (response.ok && !(await response.clone().text()).includes('name="booking-api"')) {
      return offlinePage();
    }
    return response;
  } catch {
    return offlinePage();
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;

  const url = new URL(request.url);
  const file = url.pathname.slice(new URL(scope).pathname.length);
  if (request.mode === 'navigate' && (!file || file === 'index.html')) {
    event.respondWith(loadCalendar(request));
    return;
  }

  // Only answer for files belonging to this build. New releases can load their
  // own assets directly while a previous worker still controls the open page.
  if (!BUILD.files.includes(file) && !CORE_FILES.includes(file)) return;
  event.respondWith((async () => {
    try {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;
    } catch {
      // Storage may be unavailable even though the device is online.
    }
    return fetch(request);
  })());
});
