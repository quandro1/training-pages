
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (ev) { ev.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (ev) {
  var u = new URL(ev.request.url);
  if (ev.request.method !== 'GET' || u.origin !== self.location.origin) return;
  ev.respondWith(caches.open('training-team').then(function (c) {
    function fresh(how) {
      return fetch(ev.request, how).then(function (r) { if (r.ok) c.put(ev.request, r.clone()); return r; });
    }
    if (/\/d\/[0-9a-f]{24}\.bin$/.test(u.pathname)) return c.match(ev.request).then(function (hit) { return hit || fresh(); });
    return fresh({ cache: 'no-cache' }).catch(function () { return c.match(ev.request, { ignoreSearch: true }).then(function (hit) { return hit || Response.error(); }); });
  }));
});
