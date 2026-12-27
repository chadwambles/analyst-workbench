// Takes the place of worker.js when the site is published with WORKS_OFFLINE off in
// vite.config.js. It removes every copy of the site and then itself. Saved work is not
// in a copy, so it stays.
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const all = await caches.keys();
        await Promise.all(
          all
            .filter((name) => name.startsWith('aw-copy-'))
            .map((name) => caches.delete(name)),
        );
      } finally {
        await self.registration.unregister();
      }
    })(),
  );
});
