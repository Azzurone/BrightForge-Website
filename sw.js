const CACHE_NAME = "brightforge-shell-v13";
const CORE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./bf-app-icon.svg",
  "./style.css",
  "./navigation.css",
  "./homepage-vibe.css",
  "./bottom-nav.css",
  "./script.js",
  "./pwa.js",
  "./members.html",
  "./members.js",
  "./chat.html",
  "./chat.js",
  "./chat.css",
  "./chat-migration.sql",
  "./presence.js",
  "./bottom-nav.js"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(CORE.map(async path => {
      try {
        const response = await fetch(path, { cache: "reload" });
        if (response && response.ok) await cache.put(path, response);
      } catch (error) {
        console.warn("BrightForge: skipped offline asset", path, error);
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key.startsWith("brightforge-shell-") && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Always check the network first for pages and code so deployed fixes appear
  // promptly. Fall back to the cached response only when offline.
  const isUpdateSensitive = request.mode === "navigate" ||
    /\\.(?:html|js|css)(?:$|\\?)/i.test(url.pathname + url.search);

  event.respondWith((async () => {
    if (isUpdateSensitive) {
      try {
        const response = await fetch(request, { cache: "no-cache" });
        if (response && response.ok && response.type === "basic") {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {});
        }
        return response;
      } catch (error) {
        const cached = await caches.match(request);
        if (cached) return cached;
        return new Response("You are offline. Reconnect to the internet and try again.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      }
    }

    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && response.ok && response.type === "basic") {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {});
      }
      return response;
    } catch (error) {
      return new Response("You are offline. Reconnect to the internet and try again.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    }
  })());
});

self.addEventListener("push", event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch (_) {}
  const title = payload.title || "BrightForge";
  const options = {
    body: payload.body || "You have a new direct message.",
    icon: "./bf-app-icon.svg",
    badge: "./bf-app-icon.svg",
    tag: payload.tag || "brightforge-dm",
    renotify: true,
    data: { url: payload.url || "./chat.html" }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "./chat.html", self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (new URL(client.url).origin === self.location.origin) {
        await client.focus();
        if ("navigate" in client) await client.navigate(target);
        return;
      }
    }
    if (clients.openWindow) await clients.openWindow(target);
  })());
});
