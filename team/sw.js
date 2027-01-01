
var STORE = 'training-team', HOME = self.registration.scope, WAIT = 3000, STOP = 60000, going = null;
function words(page) { var m = /data-page="(p[0-9a-f]{24})"/.exec(page); return m ? HOME + 'd/' + m[1] + '.bin' : ''; }
function file(r) { return r.ok && !/html/.test(r.headers.get('Content-Type')); }
function html(page) { return page ? new Response(page, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }) : Response.error(); }
async function ask(what) {
  var stop = new AbortController(), parts = [], timer, r, from, x;
  function calm() { clearTimeout(timer); timer = setTimeout(function () { stop.abort(); }, STOP); }
  calm();
  try {
    r = await fetch(what, { signal: stop.signal, cache: 'no-cache' });
    from = r.body.getReader();
    while (!(x = await from.read()).done) { parts.push(x.value); calm(); }
    return new Response(new Blob(parts), { status: r.status, headers: { 'Content-Type': r.headers.get('Content-Type') } });
  } finally { clearTimeout(timer); }
}
function renew() {
  if (!going) going = (async function () {
    var c = await caches.open(STORE), page = await (await ask(HOME)).text(), f = words(page), w;
    if (!f) throw new Error('not our page');
    if (!await c.match(f)) {
      w = await ask(f);
      if (!file(w)) throw new Error('not its words');
    }
    try {
      if (w) await c.put(f, w);
      await c.put(HOME, html(page));
    } catch (e) { return page; }
    return page;
  })().finally(function () { going = null; });
  return going;
}
async function show(r, now) {
  var c = await caches.open(STORE), hit = await c.match(HOME), copy = hit ? await hit.text() : '', f = words(copy), opens = r.mode === 'navigate';
  if (!f || !await c.match(f)) copy = '';
  if (opens && !copy) return fetch(r);
  if (opens) now = Promise.race([now, new Promise(function (ok) { setTimeout(ok, WAIT, copy); })]);
  return html(await now.catch(function () { return copy; }));
}

async function paper(ev) {
  var c = await caches.open(STORE), r = await c.match(ev.request);
  if (r) return r;
  r = await fetch(ev.request);
  if (file(r)) ev.waitUntil(c.put(ev.request, r.clone()).catch(function () {}));
  return r;
}

self.addEventListener('install', function (ev) { self.skipWaiting(); ev.waitUntil(renew()); });
self.addEventListener('activate', function (ev) { ev.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (ev) {
  var r = ev.request, name = r.url.split(/[?#]/)[0].replace(HOME, ''), now;
  if (r.method !== 'GET') return;
  if (/^d\/p?[0-9a-f]{24}\.bin$/.test(name)) ev.respondWith(paper(ev));
  if (name === '' || name === 'index.html') {
    now = renew();
    ev.waitUntil(now.catch(function () {}));
    ev.respondWith(show(r, now));
  }
});
