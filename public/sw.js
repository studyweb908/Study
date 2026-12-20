// StudyWeb Service Worker — delivers background & closed-browser Web Push notifications
// and opens the relevant StudyWeb route when clicked.

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter((key) => /studyweb|studymind/i.test(key))
            .map((key) => caches.delete(key))
        );
      } catch {
        // Ignore cache cleanup errors
      }
      await self.clients.claim();
    })()
  );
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
