/* EDURA service worker — cache the app shell, serve static assets from cache,
   network-first for navigation so a new deploy is picked up on the next visit. */
const VERSION = "edura-v10";
const SHELL = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/assets/sdn-cb-logo.svg",
  "/assets/awa-mark.svg",
  "/assets/awa-logo.svg",
  "/assets/InterVariable.woff2",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(SHELL).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() =>
        self.clients.matchAll({ type: "window" }).then((clients) => {
          for (const client of clients) client.postMessage({ type: "EDURA_UPDATE_READY", version: VERSION });
        })
      )
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // API calls: always network, never cache (offline queue in the app handles writes)
  if (url.pathname.startsWith("/api/")) return;
  // Cross-origin (API host, gallery photos): leave to the browser, never cache
  if (url.origin !== self.location.origin) return;
  // version.json must stay fresh so idle tabs can detect a new deploy
  if (url.pathname === "/version.json") return;

  // Navigations: network first, fall back to cached shell
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((cache) => cache.put("/index.html", copy)).catch(() => undefined);
          return res;
        })
        .catch(() => caches.match("/index.html").then((cached) => cached || Response.error()))
    );
    return;
  }

  // Hashed assets: cache first
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(VERSION).then((cache) => cache.put(req, copy)).catch(() => undefined);
            return res;
          })
      )
    );
    return;
  }

  // Everything else: stale-while-revalidate
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((cache) => cache.put(req, copy)).catch(() => undefined);
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});

/* Web Push (PWA notifications) */
self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: "EDURA", body: event.data ? event.data.text() : "" };
  }
  const title = payload.title || "EDURA";
  const options = {
    body: payload.body || "",
    icon: "/assets/awa-mark.svg",
    badge: "/assets/awa-mark.svg",
    tag: payload.tag || "edura-notif",
    data: { url: payload.url || "/notifikasi" },
    renotify: true,
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "/notifikasi";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) {
          client.navigate(target).catch(() => {});
          return client.focus();
        }
      }
      return self.clients.openWindow(target);
    })
  );
});
