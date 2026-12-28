/* eslint-disable no-restricted-globals */
/**
 * THE GRAND MINIATURE — Production Offline PWA Service Worker (Subpath-Safe).
 * Works seamlessly under both root (/) and GitHub Pages subpaths (/the-grand-miniature/).
 * Caching policy:
 *  - version.json: Network-only (cache: 'no-store') so UpdateCheckControl always sees live builds
 *  - manifests, puzzle JSONs, HTML navigations: Network-first with subpath-safe offline cache fallback
 *  - immutable art, fonts, audio, & hashed JS/CSS assets: Cache-first for instant offline play
 */

const CACHE_PREFIX = 'grand-miniature-offline-';
const CACHE_NAME = `${CACHE_PREFIX}v6`;
const MAX_CACHED_ASSETS = 220;

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function getBasename(pathname) {
  const idx = pathname.lastIndexOf('/');
  return idx >= 0 ? pathname.slice(idx + 1) : pathname;
}

function isVersionEndpoint(pathname) {
  return getBasename(pathname) === 'version.json';
}

function isNetworkFirstData(request, pathname) {
  if (request.mode === 'navigate') return true;
  if (pathname.endsWith('.webmanifest')) return true;
  if (pathname.endsWith('manifest.json')) return true;
  if (pathname.endsWith('.json')) return true;
  return false;
}

function isImmutableAsset(pathname) {
  if (getBasename(pathname) === 'sw.js') return false;
  return /\.(?:png|webp|jpg|jpeg|svg|ogg|mp3|wav|woff2?|js|css)$/i.test(pathname);
}

async function networkFirstWithCache(request, bypassHttpCache) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const fetchInit = bypassHttpCache
      ? { cache: 'no-store' }
      : { cache: 'no-cache' };
    const fresh = await fetch(request, fetchInit);
    if (fresh && fresh.ok && fresh.type === 'basic' && !bypassHttpCache) {
      cache.put(request, fresh.clone()).catch(() => {});
    }
    return fresh;
  } catch (err) {
    if (!bypassHttpCache) {
      const cached = await cache.match(request);
      if (cached) return cached;
      if (request.mode === 'navigate') {
        const indexFallback = await cache.match(new URL('./index.html', self.registration.scope));
        if (indexFallback) return indexFallback;
      }
    }
    throw err;
  }
}

function isProtectedShellEntry(url) {
  const path = url.pathname;
  const base = getBasename(path);
  return (
    path.endsWith('/') ||
    base === 'index.html' ||
    path.endsWith('.webmanifest') ||
    /(?:^|\/)assets\/index-[^/]+\.(?:js|css)$/i.test(path)
  );
}

/** Non-blocking LRU cache trim so 7–12 volume play sessions never bloat mobile CacheStorage beyond 220 entries */
async function trimCacheLru(cache, maxEntries) {
  try {
    const keys = await cache.keys();
    if (keys.length <= maxEntries) return;
    let excess = keys.length - maxEntries;
    for (const req of keys) {
      if (excess <= 0) break;
      try {
        const u = new URL(req.url);
        if (isProtectedShellEntry(u)) continue;
      } catch {
        // Proceed with evicting malformed entry
      }
      await cache.delete(req);
      excess -= 1;
    }
  } catch {
    // Non-blocking best-effort cleanup
  }
}

async function cacheFirstWithNetwork(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) {
    return cached;
  }
  const response = await fetch(request);
  if (response && response.ok && response.type === 'basic') {
    cache
      .put(request, response.clone())
      .then(() => trimCacheLru(cache, MAX_CACHED_ASSETS))
      .catch(() => {});
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (isVersionEndpoint(url.pathname)) {
    event.respondWith(networkFirstWithCache(request, true));
    return;
  }

  if (isNetworkFirstData(request, url.pathname)) {
    event.respondWith(networkFirstWithCache(request, false));
    return;
  }

  if (isImmutableAsset(url.pathname)) {
    event.respondWith(cacheFirstWithNetwork(request));
  }
});
