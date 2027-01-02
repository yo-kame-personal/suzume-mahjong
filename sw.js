// 圏外でも遊べるようにする。つながる時は常に最新を取り、つながらない・遅い時だけ保存ずみを使う
const APP = 'suzume-app-v3', FONT = 'suzume-font-v1';
const FILES = ['./', 'style.css', 'js/engine.js', 'js/near.js', 'js/game.js', 'js/data.js', 'js/guide.js', 'js/art.js', 'js/app.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
const isFont = u => u.startsWith('https://fonts.googleapis.com/') || u.startsWith('https://fonts.gstatic.com/');

self.addEventListener('install', e => e.waitUntil(
  caches.open(APP).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));

// 同じ住所（github.io）のほかのゲームの保存は消さない
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('suzume-') && k !== APP && k !== FONT).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('message', e => {
  if (!Array.isArray(e.data)) return;
  e.waitUntil(caches.open(FONT).then(c => Promise.all(e.data.filter(isFont).map(async u => { if (!await c.match(u)) await c.add(u).catch(() => {}); }))));
});

async function app(e) {
  const c = await caches.open(APP), key = e.request.mode === 'navigate' ? './' : e.request;
  const net = fetch(e.request.url, { cache: 'no-cache' }).then(async r => { if (r.ok) await c.put(key, r.clone()); return r; });
  e.waitUntil(net.catch(() => {}));
  const old = await c.match(key);
  if (!old) return net;
  return Promise.race([net.catch(() => old), new Promise(r => setTimeout(r, 4000, old))]);
}
async function font(e) {
  const c = await caches.open(FONT), old = await c.match(e.request.url);
  if (old) return old;
  const r = await fetch(e.request); if (r.ok) e.waitUntil(c.put(e.request.url, r.clone())); return r;
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = e.request.url;
  if (isFont(u)) e.respondWith(font(e));
  else if (u.startsWith(self.registration.scope)) e.respondWith(app(e));
});
