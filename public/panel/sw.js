// Service worker del panel: recibe los avisos de pedidos nuevos. No guarda nada
// en caché, así el panel siempre muestra los datos actuales.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data.json();
  } catch {
    // Aviso sin contenido: igual hay que mostrar algo.
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Hay novedades en el panel", {
      body: data.body || "",
      tag: data.tag,
      icon: "/panel/icon-192.png",
      badge: "/panel/badge-96.png",
      data: { url: data.url || "/admin" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data.url, self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window" });
      const open = windows.find((client) => new URL(client.url).pathname.startsWith("/admin"));
      if (open) {
        await open.focus();
        // navigate() puede fallar si la pestaña no la controla este service worker.
        if (await open.navigate(url).catch(() => null)) return;
      }
      await self.clients.openWindow(url);
    })(),
  );
});
