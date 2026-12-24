self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// Biar data Supabase & file terbaru nggak nyangkut di cache lama
self.addEventListener("fetch", (event) => {
  event.respondWith(fetch(event.request));
});