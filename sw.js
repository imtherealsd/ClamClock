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

// ============================================================
// INSTALL — Pre-cache core assets
// ============================================================
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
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

  event.respondWith(cacheFirst(event.request));
});

/**
 * Cache-first strategy with network fallback.
 * On network success for uncached assets, adds to cache.
 * On network failure for uncached assets, returns 503.
 * @param {Request} request
 * @returns {Promise<Response>}
 */
async function cacheFirst(request) {
  const cache  = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);

  if (cached) {
    return cached;
  }

  try {
    const response = await fetch(request);
    if (response.ok) {
      cache.put(request, response.clone());
    }
    return response;
  } catch (_) {
    return new Response('Offline — resource not in cache', {
      status:  503,
      headers: { 'Content-Type': 'text/plain' },
    });
  }
}
