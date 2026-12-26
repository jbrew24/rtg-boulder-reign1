const CACHE_NAME = "lowtech-j88-shell-v11-story-engine";
const APP_SHELL = [
  "./",
  "./index.html",
  "./lockscreen.css",
  "./lockscreen.js",
  "./story-clock.js",
  "./story-engine.js",
  "./story-engine-starter.js",
  "./story-engine-adapter.js",
  "./manifest.webmanifest",
  "./grid-1.jpeg",
  "./grid-2.jpeg",
  "./og_grid-1.jpeg",
  "./RTG_BR1.png",
  "./phone1.jpg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/favicon-32.png"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(key => key.startsWith("lowtech-j88-shell-") && key !== CACHE_NAME)
        .map(key => caches.delete(key))
    ))
  );
  self.clients.claim();
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cached = await caches.match(request);
    const isPage = request.mode === "navigate" || request.destination === "document";
    if (isPage) {
      try {
        const fresh = await fetch(request);
        if (fresh && fresh.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(request, fresh.clone());
        }
        return fresh;
      } catch (error) {
        return cached || caches.match("./index.html");
      }
    }
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && response.ok && (response.type === "basic" || response.type === "cors")) {
        const cache = await caches.open(CACHE_NAME);
        cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      return cached || Response.error();
    }
  })());
});
