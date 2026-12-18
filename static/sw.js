// Network first, so a new version and the login always apply. The cache is for a weak connection.
const NAME = 'foh-academy-1', ok = r => r && r.ok && !r.redirected && r.type === 'basic';
addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== NAME).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || /^\/(api|login|healthz|admin)/.test(u.pathname) || /\/(admin|editor)\.js$/.test(u.pathname)) return;
  e.respondWith(fetch(e.request).then(r => { if (ok(r)) { const c = r.clone(); e.waitUntil(caches.open(NAME).then(s => s.put(e.request, c))); } return r; }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
