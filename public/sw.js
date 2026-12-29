// Service worker de l'outil C-com : installation sur téléphone, page hors ligne, ouverture des notifications.
// Les pages et les données ne sont jamais mises en cache (toujours à jour, aucune donnée client stockée sur l'appareil).
const CACHE = "ccom-shell-v1";
const SHELL = ["/offline.html", "/icons/icon-192.png", "/logo.svg"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Navigation : réseau d'abord. Certains navigateurs intégrés refusent de rejouer la requête telle quelle : second essai par l'adresse avant la page « hors ligne ».
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate" || e.request.method !== "GET") return;
  e.respondWith(fetch(e.request).catch(() => fetch(e.request.url, { credentials: "include", redirect: "manual" })).catch(() => caches.match("/offline.html")));
});

// Toucher une notification : ouvre (ou ramène) l'application sur la bonne page.
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.link || "/", self.location.origin).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const win = wins.find((w) => new URL(w.url).origin === self.location.origin);
    if (win) { await win.focus(); return win.navigate(url); }
    return self.clients.openWindow(url);
  })());
});

// Alerte reçue outil fermé. Même étiquette que celle de l'outil ouvert : jamais deux fois la même à l'écran.
self.addEventListener("push", (e) => {
  let n = {};
  try { n = e.data.json(); } catch { /* contenu illisible : alerte générique */ }
  e.waitUntil(self.registration.showNotification(n.title || "C-com", { body: n.body || "Ouvrez l'outil pour voir l'alerte.", tag: `nx-${n.id || "0"}`, icon: "/icons/icon-192.png", badge: "/icons/badge-96.png", data: { link: n.link || "/" } }));
});
