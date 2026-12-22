/* global self, URL */
// Separate scope from the PWA cache so registration never replaces the app shell.
self.addEventListener('push', (event) => {
  event.waitUntil(
    self.registration.showNotification("I'm Hear", {
      body: '새 알림이 도착했어요. 로그인 후 알림 내역을 확인하세요.',
      icon: '/pwa/icon-192.png',
      tag: 'imhear-inbox',
      lang: 'ko',
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    (async () => {
      const url = new URL('/notifications', self.location.origin)
      const windows = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      })
      const inbox = windows.find((client) => client.url === url.href)
      if (inbox) return inbox.focus()
      return self.clients.openWindow(url.href)
    })(),
  )
})
