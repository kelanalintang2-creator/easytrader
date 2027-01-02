/* Service Worker EasyTrader PWA (Cache aset statis saja; API GAS & Market tidak pernah di-cache SW) */
var CACHE_NAME = 'easytrader-pwa-v1.3.10';
var STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './css/style.css',
  './js/config.js',
  './js/ikon.js',
  './js/qris.js',
  './js/api.js',
  './js/data.js',
  './js/chart.js',
  './js/livefeed.js',
  './js/demo.js',
  './js/pages-auth.js',
  './js/pages-dashboard.js',
  './js/pages-analysis.js',
  './js/pages-portfolio.js',
  './js/pages-admin.js',
  './js/app.js'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== CACHE_NAME) return caches.delete(k);
      }));
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  var url = new URL(event.request.url);

  // Jangan pernah cache API backend, Supabase, atau feed bursa
  if (
    url.origin.indexOf('script.google.com') > -1 ||
    url.origin.indexOf('supabase.co') > -1 ||
    url.origin.indexOf('binance.com') > -1 ||
    url.origin.indexOf('yahoo.com') > -1 ||
    url.pathname.indexOf('/exec') > -1 ||
    url.pathname.indexOf('/api/') > -1
  ) {
    return;
  }

  // Navigasi HTML: network-first dengan cadangan cache offline
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(function () { return caches.match('./index.html'); })
    );
    return;
  }

  // Aset statis: stale-while-revalidate
  event.respondWith(
    caches.match(event.request).then(function (cached) {
      var net = fetch(event.request).then(function (resp) {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          var clone = resp.clone();
          caches.open(CACHE_NAME).then(function (c) { c.put(event.request, clone); });
        }
        return resp;
      }).catch(function () { return cached; });
      return cached || net;
    })
  );
});
