const SHELL_CACHE = "amar-school-shell-v2";
const PUBLIC_CACHE = "amar-school-public-v2";
const FONT_CACHE = "amar-school-fonts-v2";
const KNOWN_CACHES = new Set([SHELL_CACHE, PUBLIC_CACHE, FONT_CACHE]);

const PRECACHE_URLS = [
  "/",
  "/manifest.webmanifest",
  "/favicon.ico",
  "/pwa-192x192.png",
  "/pwa-512x512.png",
  "/apple-touch-icon.png",
];

function isDevOrInternalRequest(url) {
  if (
    url.pathname.startsWith("/@") ||
    url.pathname.startsWith("/node_modules/") ||
    url.pathname.startsWith("/src/") ||
    url.pathname === "/sw.js"
  ) {
    return true;
  }
  if (url.search && /[?&](?:v|t|import|raw|direct|url)=?/i.test(url.search)) {
    return true;
  }
  return false;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(PRECACHE_URLS)).catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => !KNOWN_CACHES.has(k)).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  // Google Fonts: Cache-First so Bengali fonts render cleanly offline
  if (url.origin === "https://fonts.googleapis.com" || url.origin === "https://fonts.gstatic.com") {
    event.respondWith(
      caches.open(FONT_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const fresh = await fetch(req);
          if (fresh && (fresh.status === 200 || fresh.type === "opaque")) {
            cache.put(req, fresh.clone()).catch(() => {});
          }
          return fresh;
        } catch {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  // Only handle same-origin requests from here on
  if (url.origin !== self.location.origin) return;

  // STRICT: Never cache Vite dev modules, node_modules, or /src/
  if (isDevOrInternalRequest(url)) return;

  // Public school snapshot: Network-First with cache fallback (NO auth/private data cached)
  if (url.pathname === "/api/school/public") {
    event.respondWith(
      caches.open(PUBLIC_CACHE).then(async (cache) => {
        try {
          const fresh = await fetch(req);
          if (fresh && fresh.status === 200) {
            cache.put(req, fresh.clone()).catch(() => {});
          }
          return fresh;
        } catch {
          const cached = await cache.match(req);
          return cached || new Response(JSON.stringify({ ok: false, offline: true, data: null }), {
            status: 503,
            headers: { "Content-Type": "application/json" },
          });
        }
      })
    );
    return;
  }

  // STRICT: Never cache private/auth/sync/events API routes
  if (url.pathname.startsWith("/api/")) {
    return;
  }

  // Navigation requests: Network-First, fallback to cached app shell when offline
  if (req.mode === "navigate") {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        try {
          const fresh = await fetch(req);
          if (fresh && fresh.status === 200) {
            cache.put("/", fresh.clone()).catch(() => {});
          }
          return fresh;
        } catch {
          const cached = (await cache.match("/")) || (await cache.match(req));
          return cached || Response.error();
        }
      })
    );
    return;
  }

  // Hashed production bundles (/assets/*) & static icons/images: Cache-First
  if (
    url.pathname.startsWith("/assets/") ||
    /\.(?:png|jpg|jpeg|webp|svg|ico|woff2?|webmanifest)$/i.test(url.pathname)
  ) {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const fresh = await fetch(req);
          if (fresh && fresh.status === 200) {
            cache.put(req, fresh.clone()).catch(() => {});
          }
          return fresh;
        } catch {
          return Response.error();
        }
      })
    );
  }
});
