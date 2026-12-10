/* Vintage Searcher service worker — offline shell + runtime cache. */

// Bumped whenever the caching strategy changes: the activate step deletes every
// cache that does not start with the current version, so pages cached by an old
// strategy cannot outlive a deploy.
const VERSION = "vs-v2";
const SHELL_CACHE = `${VERSION}-shell`;
const ASSET_CACHE = `${VERSION}-assets`;
const PAGE_CACHE = `${VERSION}-pages`;

const SHELL = ["/offline"];
const NAV_TIMEOUT_MS = 8000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      // A single failed shell URL must not abort the whole install.
      .then((cache) => Promise.allSettled(SHELL.map((url) => cache.add(url))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      const stale = keys.filter((key) => !key.startsWith(VERSION));
      return Promise.all([
        ...stale.map((key) => caches.delete(key)),
        self.clients.claim(),
      ]);
    }),
  );
});

function isAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    /\.(?:css|js|woff2?|png|jpe?g|svg|webp|avif)$/i.test(url.pathname)
  );
}

// Only clean, complete, same-origin responses belong in a cache. Caching a
// redirect or an error page under a page URL would poison every later visit.
function isCacheable(response) {
  return Boolean(
    response &&
      response.status === 200 &&
      response.type === "basic" &&
      !response.redirected,
  );
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (isCacheable(response)) {
    const cache = await caches.open(ASSET_CACHE);
    cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

async function offlineFallback(request) {
  const cached = await caches.match(request, { ignoreSearch: true });
  if (cached) return cached;

  const shell = await caches.match("/offline");
  if (shell) return shell;

  return new Response("You are offline.", {
    status: 503,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

async function networkFirst(request) {
  const cache = await caches.open(PAGE_CACHE);
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve(null), NAV_TIMEOUT_MS);
  });

  try {
    const response = await Promise.race([fetch(request), timeout]);
    clearTimeout(timer);

    if (response === null) {
      // The server did not answer in time: show the cached copy, and keep the
      // in-flight request so a slow-but-working server still fills the cache.
      fetch(request)
        .then((late) => {
          if (isCacheable(late)) cache.put(request, late.clone()).catch(() => {});
        })
        .catch(() => {});
      return offlineFallback(request);
    }

    if (isCacheable(response)) {
      cache.put(request, response.clone()).catch(() => {});
    }
    // Non-200 responses (404, 500) are returned as-is — never disguised as
    // "you are offline".
    return response;
  } catch {
    clearTimeout(timer);
    return offlineFallback(request);
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  // Never let the offline shell masquerade as the site on a local server:
  // a stopped dev process should surface as a real connection error.
  if (["localhost", "127.0.0.1", "0.0.0.0", "[::1]"].includes(url.hostname)) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
    return;
  }

  if (isAsset(url)) {
    event.respondWith(cacheFirst(request));
  }
});
