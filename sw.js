// Lightweight network-first service worker for PWA installability
self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('fetch', (event) => {
  // Always use network for API calls and live data
  if (event.request.url.includes('/api/')) return
  event.respondWith(fetch(event.request))
})
