// Keep notification text private on locked devices.
self.addEventListener('push', (event) => {
  const { url, thread } = event.data.json();
  const target = new URL(url, self.location.origin);
  if (target.origin !== self.location.origin) return;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      if (
        windows.some(
          (client) =>
            client.focused &&
            (target.pathname.startsWith('/portal/')
              ? new URL(client.url).pathname === target.pathname
              : new URL(client.url).pathname.startsWith(
                  target.pathname.slice(0, 7),
                )),
        )
      )
        return;
      await self.registration.showNotification('Humbites', {
        body: url.startsWith('/en/')
          ? 'You have a new message'
          : 'Du har fått en ny melding',
        tag: 'chat-' + thread,
        data: target.href,
        icon: '/humbites-mark.png',
      });
    })(),
  );
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow(event.notification.data));
});
