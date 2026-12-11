// Replaces any stale Service Worker left on this origin (such as StudyWeb),
// clears its caches, unregisters itself, and refreshes controlled tabs once.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      const hadStudyWebCache = keys.some((key) => /studyweb/i.test(key));
      await Promise.all(keys.map((key) => caches.delete(key)));
      await self.registration.unregister();
      if (hadStudyWebCache) {
        const windowClients = await self.clients.matchAll({ type: "window" });
        for (const client of windowClients) {
          if ("navigate" in client) {
            await client.navigate(client.url).catch(() => {});
          }
        }
      }
    })()
  );
});
