/* Kiosk shifts test: service worker. Network first, cache as backup, plus notification clicks. */
var CACHE = 'kshift-test-2026-12-18.2';
var FONTS = ['400', '500', '600', '700'].reduce(function (a, w) {
  return a.concat(['fonts/ibm-plex-sans-hebrew-hebrew-' + w + '-normal.woff2?v=1', 'fonts/ibm-plex-sans-hebrew-latin-' + w + '-normal.woff2?v=1']);
}, ['fonts/ibm-plex-sans-condensed-latin-500-normal.woff2?v=1', 'fonts/ibm-plex-sans-condensed-latin-600-normal.woff2?v=1']);
var SHELL = ['./', 'index.html', 'style.css?v=6', 'app.js?v=7', 'manifest.webmanifest?v=4', 'icons/icon-192.png?v=4', 'icons/icon-512.png?v=4', 'icons/apple-touch-icon.png?v=4'].concat(FONTS);

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(fetch(req, { cache: 'no-cache' }).then(function (res) {
    var copy = res.clone();
    caches.open(CACHE).then(function (c) { c.put(req, copy); });
    return res;
  }).catch(function () {
    return caches.match(req, { ignoreSearch: true }).then(function (hit) { return hit || caches.match('index.html'); });
  }));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var target = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if ('focus' in list[i]) { list[i].postMessage({ type: 'notif-click' }); return list[i].focus(); }
    }
    return self.clients.openWindow ? self.clients.openWindow(target) : null;
  }));
});

/* Ready for real push later: shows whatever the server sends. */
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'משמרות', {
    body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', dir: 'rtl', lang: 'he', data: { url: d.url || './' }
  }));
});
