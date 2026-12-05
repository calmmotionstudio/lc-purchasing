// Lightweight network-first service worker for PWA installability & instant updates
self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))).then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || event.request.url.includes('/api/')) return
  const isNav = event.request.mode === 'navigate' || event.request.destination === 'document'
  if (isNav) {
    event.respondWith(fetch(event.request, { cache: 'no-store' }))
    return
  }
  event.respondWith(fetch(event.request))
})
