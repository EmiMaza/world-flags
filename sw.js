// Offline support: keeps every file of the app on the device.
const V = 'wfa-4';
const FILES = ['./', 'index.html', 'lib.js', 'countries.json', 'flags.json', 'world.json', 'manifest.webmanifest',
  'fonts/archivo-latin.woff2', 'fonts/archivo-latin-ext.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => {
  // cache: 'reload' skips the browser's own cache so a new version never saves old files.
  e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const timeout = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('timeout')), ms))]);
const keyOf = u => { const x = new URL(u); x.search = ''; return x.href; };
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;
  const page = r.mode === 'navigate' || u.pathname.endsWith('/') || u.pathname.endsWith('.html');
  if (page) {
    // Page: try the network briefly for updates, fall back to the saved copy.
    e.respondWith(timeout(fetch(r, {cache: 'no-cache'}), 3000).then(res => {
      if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put('index.html', cp)); }
      return res;
    }).catch(() => caches.match('index.html')));
    return;
  }
  // Everything else: answer from the saved copy right away, refresh it in the background.
  const k = keyOf(r.url);
  e.respondWith(caches.open(V).then(c => c.match(k).then(m => {
    const net = fetch(k, {cache: 'no-cache'}).then(res => { if (res.ok) c.put(k, res.clone()); return res; });
    if (m) { e.waitUntil(net.catch(() => {})); return m; }
    return net;
  })));
});
