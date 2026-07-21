// Deprecated compatibility worker. New clients register /sw.js at root scope.
// Browser service workers must be served as JavaScript files. This tiny
// runtime exists only to display task-completion notifications and focus
// the existing 淘龙 tab when the user clicks one.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const data = event.notification.data || {};
  let targetUrl = self.location.origin;
  if (typeof data.url === 'string') {
    try {
      const candidate = new URL(data.url, self.location.origin);
      if (candidate.origin === self.location.origin) targetUrl = candidate.href;
    } catch {
      // Keep the safe same-origin fallback for malformed legacy payloads.
    }
  }

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({
      type: 'window',
      includeUncontrolled: true,
    });
    const sameOrigin = windows.find((client) => {
      try {
        return new URL(client.url).origin === self.location.origin;
      } catch {
        return false;
      }
    });

    if (sameOrigin) {
      if ('navigate' in sameOrigin) {
        try {
          await sameOrigin.navigate(targetUrl);
        } catch {
          /* focus the existing tab below */
        }
      }
      return sameOrigin.focus();
    }

    if (self.clients.openWindow) {
      return self.clients.openWindow(targetUrl);
    }
    return undefined;
  })());
});
