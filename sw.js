/* VE Course Tracker – service worker (works offline) */
var VERSION = 'vct-v2.3.0';
var SHELL = ['./', 'index.html', 'config.js', 'css/app.css', 'js/engine.js', 'js/stats.js', 'js/app.js', 'js/more.js', 'js/past.js', 'vctupdate.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'data/jobroles.json', 'data/vtps.json', 'data/schools.json'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(SHELL.map(function (u) { return new Request(u, { cache: 'reload' }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) { return Promise.all(keys.filter(function (k) { return k !== VERSION && k.indexOf('vct-') === 0; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;                                   // API calls (POST) go straight to the network
  if (/script\.google|googleusercontent|drive\.google/.test(url.hostname)) return;
  var same = url.origin === self.location.origin;
  if (same && /\/(admin|dashboard)\//.test(url.pathname)) return;   // Admin & Dashboard have their own service workers
  if (same || /fonts\.(googleapis|gstatic)\.com/.test(url.hostname)) {
    // cache first, refresh in the background; curriculum files are cached the first time they are opened
    e.respondWith(caches.open(VERSION).then(function (c) {
      return c.match(req, { ignoreSearch: same }).then(function (hit) {
        var net = fetch(req).then(function (res) { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }).catch(function () { return hit; });
        return hit || net;
      });
    }));
  }
});
