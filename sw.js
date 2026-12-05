// Keeps a copy of the app and every deck on the phone, so the app opens, and the reading and
// quizzes work, on a bad connection. The videos themselves always come from YouTube.
// Everything is fetched fresh when the network answers within a few seconds; the saved copy is
// the fallback, so new decks show up as soon as they are published.
const CACHE = 'studytime-v4';
const SHELL = ['./', 'index.html', 'app.js', 'player.js', 'timeline.js', 'memory.js', 'test.js', 'guide.js', 'shelf.js',
  'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'feeds/index.json'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(SHELL);
    // Every deck too, so any of them opens offline.
    try {
      const list = await (await fetch('feeds/index.json', { cache: 'no-store' })).json();
      await c.addAll(list.map(d => 'feeds/' + encodeURIComponent(d.file)));
    } catch (err) { /* decks get saved the first time they are opened instead */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  // Only this site's own files. YouTube, fonts and the PC's api/ calls pass straight through.
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  e.respondWith(freshOrSaved(r));
});

async function freshOrSaved(r) {
  const c = await caches.open(CACHE);
  const net = fetch(r).then(res => {
    if (res.ok) c.put(r, res.clone());
    return res;
  });
  net.catch(() => {});
  try {
    const res = await Promise.race([net, new Promise(ok => setTimeout(ok, 4000, null))]);
    if (res) return res;
  } catch (err) { /* offline: use the saved copy */ }
  const saved = await c.match(r, { ignoreSearch: true }) || (r.mode === 'navigate' ? await c.match('./') : null);
  return saved || net;
}
