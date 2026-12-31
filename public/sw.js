// StudyWeb Service Worker — delivers background & closed-browser Web Push notifications,
// opens the relevant StudyWeb route when clicked, and provides offline PWA shell & asset caching.

const CACHE_NAME = "studyweb-pwa-v2";
const PRECACHE_ROUTES = [
  "/flashcards",
  "/summariser",
  "/dashboard",
  "/manifest.webmanifest",
  "/favicon.ico",
  "/theme-init.js",
  "/assets/logo-sm.png",
  "/assets/icon-192.png",
];

function isStaticAssetRequest(request, url) {
  const pathname = url.pathname;
  if (pathname.startsWith("/_next/static/")) return true;
  if (
    pathname === "/manifest.webmanifest" ||
    pathname === "/favicon.ico" ||
    pathname === "/theme-init.js"
  ) {
    return true;
  }
  if (pathname.startsWith("/assets/")) return true;
  const destination = request.destination;
  if (
    destination === "font" ||
    destination === "image" ||
    destination === "style" ||
    destination === "script"
  ) {
    return true;
  }
  return /\.(?:woff2?|ttf|otf|eot|png|jpe?g|gif|svg|webp|ico|css|js)$/i.test(pathname);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(CACHE_NAME);
        const discoveredStaticAssets = new Set();

        await Promise.allSettled(
          PRECACHE_ROUTES.map(async (route) => {
            try {
              const response = await fetch(route, { cache: "reload" });
              if (!response || !response.ok) return;
              await cache.put(route, response.clone());
              const contentType = response.headers.get("content-type") || "";
              if (contentType.includes("text/html")) {
                const html = await response.text();
                const matches = html.match(/\/_next\/static\/[^"'\\\s<>]+/g) || [];
                for (const assetPath of matches) {
                  discoveredStaticAssets.add(assetPath);
                }
              }
            } catch {
              // Keep install resilient if an optional shell route fails transiently
            }
          })
        );

        if (discoveredStaticAssets.size > 0) {
          await Promise.allSettled(
            Array.from(discoveredStaticAssets).map(async (assetPath) => {
              try {
                const existing = await cache.match(assetPath);
                if (existing) return;
                const res = await fetch(assetPath);
                if (res && res.ok) {
                  await cache.put(assetPath, res);
                }
              } catch {
                // Ignore individual static chunk precache errors
              }
            })
          );
        }
      } catch {
        // Ignore cache precache errors
      }
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME && /studyweb|studymind/i.test(key))
            .map((key) => caches.delete(key))
        );
      } catch {
        // Ignore cache cleanup errors
      }
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) return;
  if (url.pathname === "/sw.js") return;

  const acceptHeader = request.headers.get("accept") || "";
  const isRscRequest =
    request.headers.get("rsc") === "1" || url.searchParams.has("_rsc");
  const isHtmlNavigation =
    !isRscRequest &&
    (request.mode === "navigate" ||
      request.destination === "document" ||
      acceptHeader.includes("text/html"));

  if (isHtmlNavigation) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        try {
          const networkResponse = await fetch(request);
          if (networkResponse && networkResponse.ok && networkResponse.type === "basic") {
            await cache.put(request, networkResponse.clone()).catch(() => {});
            if (url.search) {
              await cache.put(url.pathname, networkResponse.clone()).catch(() => {});
            }
          }
          return networkResponse;
        } catch {
          const cachedExact = await cache.match(request);
          if (cachedExact) return cachedExact;
          const cachedPath = await cache.match(url.pathname);
          if (cachedPath) return cachedPath;
          const fallbackShell =
            (await cache.match("/flashcards")) ||
            (await cache.match("/summariser")) ||
            (await cache.match("/dashboard"));
          if (fallbackShell) return fallbackShell;
          return new Response("Offline — cached StudyWeb shell unavailable.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          });
        }
      })()
    );
    return;
  }

  if (isStaticAssetRequest(request, url)) {
    const isImmutableNextChunk = url.pathname.startsWith("/_next/static/");
    const cacheAndRevalidate = (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (isImmutableNextChunk && cached) {
        return { cached, networkPromise: Promise.resolve(cached) };
      }
      const networkPromise = fetch(request)
        .then(async (networkResponse) => {
          if (
            networkResponse &&
            networkResponse.ok &&
            (networkResponse.type === "basic" || networkResponse.type === "cors")
          ) {
            await cache.put(request, networkResponse.clone()).catch(() => {});
          }
          return networkResponse;
        })
        .catch(() => null);
      return { cached, networkPromise };
    })();

    if (!isImmutableNextChunk) {
      event.waitUntil(
        cacheAndRevalidate.then(({ networkPromise }) => networkPromise).catch(() => {})
      );
    }
    event.respondWith(
      cacheAndRevalidate.then(async ({ cached, networkPromise }) => {
        if (cached) return cached;
        const fresh = await networkPromise;
        if (fresh) return fresh;
        return new Response("", { status: 504, statusText: "Offline" });
      })
    );
  }
});

self.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      let payload = {
        id: `push-${Date.now()}`,
        title: "StudyWeb",
        action: "StudyWeb",
        body: "You have a new study notification.",
        subject: "Open StudyWeb to view details.",
        href: "/dashboard",
        kind: "default",
        ctaLabel: "Open",
        time: new Date().toISOString(),
        tag: "studyweb-notification",
      };

      if (event.data) {
        try {
          const parsed = event.data.json();
          if (parsed && typeof parsed === "object") {
            payload = { ...payload, ...parsed };
          }
        } catch {
          try {
            const text = event.data.text();
            if (text) {
              payload.body = text;
              payload.subject = text;
            }
          } catch {
            // Keep default payload
          }
        }
      }

      const title = payload.title || payload.action || "StudyWeb";
      const body =
        payload.body || payload.subject || "Open StudyWeb to view your update.";
      const targetUrl =
        typeof payload.href === "string" && payload.href.startsWith("/")
          ? payload.href
          : "/dashboard";

      await self.registration.showNotification(title, {
        body,
        icon: "/assets/aistudio/logo3_df1df4b8.png",
        badge: "/assets/aistudio/logo3_df1df4b8.png",
        tag: payload.tag || payload.id || "studyweb-notification",
        renotify: true,
        requireInteraction: payload.kind === "reminder",
        data: {
          url: targetUrl,
          id: payload.id,
          action: title,
          subject: body,
          kind: payload.kind || "default",
          ctaLabel: payload.ctaLabel,
          time: payload.time || new Date().toISOString(),
        },
      });

      const windowClients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const client of windowClients) {
        client.postMessage({
          type: "STUDYWEB_PUSH_RECEIVED",
          notification: {
            id: payload.id || `push-${Date.now()}`,
            action: title,
            subject: body,
            href: targetUrl,
            kind: payload.kind || "default",
            ctaLabel: payload.ctaLabel,
            time: payload.time || new Date().toISOString(),
          },
        });
      }
    })()
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const rawUrl = typeof data.url === "string" ? data.url : "/dashboard";
  const targetPath = rawUrl.startsWith("/") ? rawUrl : "/dashboard";
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    (async () => {
      const windowClients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      for (const client of windowClients) {
        if ("focus" in client) {
          await client.focus();
          if ("navigate" in client && client.url !== targetUrl) {
            await client.navigate(targetUrl).catch(() => {});
          }
          client.postMessage({
            type: "STUDYWEB_NOTIFICATION_OPENED",
            notification: {
              id: data.id || `notif-${Date.now()}`,
              action: data.action || event.notification.title || "StudyWeb",
              subject: data.subject || event.notification.body || "",
              href: targetPath,
              kind: data.kind || "default",
              ctaLabel: data.ctaLabel,
              time: data.time || new Date().toISOString(),
            },
          });
          return;
        }
      }

      if (self.clients.openWindow) {
        await self.clients.openWindow(targetUrl);
      }
    })()
  );
});
