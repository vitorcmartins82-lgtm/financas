// Service worker: deixa o app abrir rápido e instalável. Nunca guarda dados do Supabase.
const CACHE = 'fin-v76';
const SHELL = ['./', 'index.html', 'app.css', 'app.js', 'config.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/cruz.svg', 'icons/icon-192.png', 'icons/goiaba.svg', 'icons/goiaba-m.svg', 'icons/mascote.svg', 'icons/mascote-seria.svg', 'icons/mascote-festa.svg', 'icons/bichim.svg', 'icons/bichim-zz.svg', 'icons/bichim-atk.svg', 'icons/bichim-hold.svg', 'icons/goiaba-inteira.svg', 'icons/goiaba-mordida.svg', 'icons/goiaba-oca.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Supabase/CDN: direto na rede
  // rede primeiro (sempre a versão nova), cache se estiver offline
  // no-cache: confere com o servidor (o GitHub Pages deixa o navegador guardar por 10 min)
  const req = e.request.mode === 'navigate' ? new Request(url.href, { cache: 'no-cache', credentials: 'same-origin' }) : new Request(e.request, { cache: 'no-cache' });
  e.respondWith(fetch(req).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
