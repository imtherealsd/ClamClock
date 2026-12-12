'use strict';

// ============================================================
// CACHE CONFIGURATION
// Bump CACHE_VERSION to invalidate old caches on deploy.
// ============================================================
const CACHE_VERSION   = 'v1';
const CACHE_NAME      = `calmclock-${CACHE_VERSION}`;
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './sw.js',
];

/**
 * Strips the Fetch `.redirected` flag so clean-URL static servers (like `serve`
 * or GitHub Pages) never fail browser navigation requests with net::ERR_FAILED.
 * @param {Response} response
 * @returns {Response}
 */
function stripRedirectFlag(response) {
  if (!response || !response.redirected) return response;
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: new Headers(response.headers),
  });
}

// ============================================================
// INSTALL — Pre-cache core assets cleanly (non-redirected)
// ============================================================
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async (cache) => {
        await Promise.all(
          PRECACHE_ASSETS.map(async (asset) => {
            const res = await fetch(asset, { cache: 'reload', redirect: 'follow' });
            if (res.ok) {
              await cache.put(asset, stripRedirectFlag(res));
            }
          })
        );
      })
      .then(() => self.skipWaiting())
  );
});

// ============================================================
// ACTIVATE — Clean up stale caches and claim clients
// ============================================================
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith('calmclock-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

// ============================================================
// FETCH — Cache-first with network fallback
// ============================================================
self.addEventListener('fetch', (event) => {
  // Only intercept same-origin GET requests
  if (event.request.method !== 'GET') return;

  // Ignore chrome-extension and non-http(s) requests
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Do not intercept or cache large audio streams; allow native HTTP 206 Range streaming
  if (url.pathname.includes('/sounds/') || event.request.destination === 'audio') return;

  event.respondWith(cacheFirst(event.request));
});

/**
 * Cache-first strategy with network fallback.
 * Sanitizes redirected navigation responses so clean-URL hosts always succeed.
 * @param {Request} request
 * @returns {Promise<Response>}
 */
async function cacheFirst(request) {
  const cache  = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);

  if (cached) {
    return request.mode === 'navigate' ? stripRedirectFlag(cached) : cached;
  }

  try {
    const response = await fetch(request, { redirect: 'follow' });
    const clean = response.redirected ? stripRedirectFlag(response) : response;
    if (clean.ok) {
      cache.put(request, clean.clone());
    }
    return clean;
  } catch (_) {
    return new Response('Offline — resource not in cache', {
      status:  503,
      headers: { 'Content-Type': 'text/plain' },
    });
  }
}
