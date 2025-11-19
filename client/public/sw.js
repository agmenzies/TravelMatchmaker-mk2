// Enhanced service worker with better cache management
const CACHE_NAME = 'high-flyve-v2';
const urlsToCache = [
  '/',
  '/manifest.json'
];

// Install event
self.addEventListener('install', event => {
  console.log('SW: Installing service worker');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('SW: Caching app shell');
        return cache.addAll(urlsToCache);
      })
      .then(() => {
        console.log('SW: Skip waiting');
        return self.skipWaiting();
      })
  );
});

// Activate event
self.addEventListener('activate', event => {
  console.log('SW: Activating service worker');
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) {
            console.log('SW: Deleting old cache', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => {
      console.log('SW: Claiming clients');
      return self.clients.claim();
    })
  );
});

// Fetch event with network-first strategy for JS/CSS assets
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // Network-first strategy for critical assets (JS, CSS, HTML)
  if (request.destination === 'script' || 
      request.destination === 'style' || 
      request.destination === 'document' ||
      url.pathname.includes('/assets/')) {

    event.respondWith(
      fetch(request)
        .then(response => {
          // If fetch succeeds, update cache and return response
          if (response.ok) {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then(cache => {
              cache.put(request, responseClone);
            });
          }
          return response;
        })
        .catch(() => {
          // If fetch fails, try cache as fallback
          return caches.match(request).then(cachedResponse => {
            if (cachedResponse) {
              console.log('SW: Serving from cache (network failed):', request.url);
              return cachedResponse;
            }
            // If no cache, return basic error response
            if (request.destination === 'document') {
              return new Response(`
                <!DOCTYPE html>
                <html>
                <head><title>Offline</title></head>
                <body>
                  <div style="text-align: center; padding: 50px; font-family: system-ui;">
                    <h1>You're offline</h1>
                    <p>Please check your internet connection and try again.</p>
                    <button onclick="location.reload()">Retry</button>
                  </div>
                </body>
                </html>
              `, {
                headers: { 'Content-Type': 'text/html' }
              });
            }
            throw new Error('No cache available');
          });
        })
    );
  } else {
    // Cache-first for other resources
    event.respondWith(
      caches.match(request).then(response => {
        return response || fetch(request);
      })
    );
  }
});