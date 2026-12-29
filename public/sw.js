// Service worker de l'outil C-com : installation sur téléphone, ouverture rapide, page hors ligne, alertes.
// Les pages et les données ne sont jamais mises en cache (toujours à jour, aucune donnée client stockée sur l'appareil).
const SHELL_CACHE = "ccom-shell-v2", STATIC_CACHE = "ccom-static-v1", MAX_STATIC = 150;
const SHELL = ["/offline.html", "/icons/icon-192.png", "/logo.svg", "/sounds/notification-commande.mp3"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== SHELL_CACHE && k !== STATIC_CACHE) await caches.delete(k);
    // La page est demandée au serveur pendant que le service worker démarre, pas après.
    await self.registration.navigationPreload?.enable();
    await self.clients.claim();
  })());
});

// Navigation : réseau d'abord. Certains navigateurs intégrés refusent de rejouer la requête telle quelle : second essai par l'adresse avant la page « hors ligne ».
async function page(e) {
  try { return (await e.preloadResponse) || (await fetch(e.request)); } catch { /* second essai */ }
  try { return await fetch(e.request.url, { credentials: "include", redirect: "manual" }); } catch { return caches.match("/offline.html"); }
}

// Code, styles et polices : leur nom change à chaque version, ils se lisent donc sur l'appareil sans attendre le réseau.
async function asset(e) {
  const hit = await caches.match(e.request);
  if (hit) return hit;
  const res = await fetch(e.request);
  if (res.ok && res.headers.get("cache-control")?.includes("immutable")) {
    const copy = res.clone();
    e.waitUntil((async () => {
      const c = await caches.open(STATIC_CACHE);
      await c.put(e.request, copy);
      const keys = await c.keys();
      await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_STATIC)).map((k) => c.delete(k)));
    })().catch(() => {}));
  }
  return res;
}

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  if (e.request.mode === "navigate") return e.respondWith(page(e));
  const url = new URL(e.request.url);
  if (url.origin === self.location.origin && (url.pathname.startsWith("/_next/static/") || SHELL.includes(url.pathname))) e.respondWith(asset(e));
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

/** Demande à l'outil ouvert de jouer le son de C-com. Faux si aucune page n'a pu le jouer (outil fermé ou endormi). */
async function ring(id) {
  const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  if (!wins.length) return false;
  return new Promise((done) => {
    for (const w of wins) {
      const ch = new MessageChannel();
      ch.port1.onmessage = () => done(true);
      w.postMessage({ type: "ccom-note", id }, [ch.port2]);
    }
    setTimeout(() => done(false), 1000);
  });
}

// Même étiquette que l'alerte de l'outil ouvert : jamais deux fois la même à l'écran. Outil fermé : son du téléphone, un site ne peut pas en choisir un autre.
self.addEventListener("push", (e) => {
  let n = {};
  try { n = e.data.json(); } catch { /* contenu illisible : alerte générique */ }
  e.waitUntil(ring(n.id || 0).then((played) => self.registration.showNotification(n.title || "C-com", { body: n.body || "Ouvrez l'outil pour voir l'alerte.", tag: `nx-${n.id || "0"}`, icon: "/icons/icon-192.png", badge: "/icons/badge-96.png", data: { link: n.link || "/" }, silent: played })));
});
