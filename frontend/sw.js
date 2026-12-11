// Service worker: network-first (i dati restano sempre freschi) con
// fallback sulla cache, così l'app si apre anche offline.
const VERSIONE = "giro-v4";
const ASSET = ["/", "/favicon.svg", "/img/logo-corsa.svg", "/manifest.webmanifest"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSIONE).then((c) => c.addAll(ASSET)));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      const chiavi = await caches.keys();
      await Promise.all(
        chiavi.filter((k) => k !== VERSIONE).map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (e) => {
  const { request } = e;
  const url = new URL(request.url);
  const daIgnorare =
    request.method !== "GET" ||
    url.origin !== location.origin ||
    url.pathname.startsWith("/api") ||
    url.pathname.startsWith("/socket.io");
  if (daIgnorare) return;

  e.respondWith(
    (async () => {
      try {
        const risposta = await fetch(request);
        if (risposta.ok) {
          const copia = risposta.clone();
          caches.open(VERSIONE).then((c) => c.put(request, copia));
        }
        return risposta;
      } catch {
        return (await caches.match(request)) ?? Response.error();
      }
    })(),
  );
});
