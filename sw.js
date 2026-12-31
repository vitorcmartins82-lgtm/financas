// Service worker: deixa o app abrir rápido e instalável. Nunca guarda dados do Supabase.
const CACHE = 'fin-v139';
const SHELL = ['./', 'app.css', 'app.js', 'bichim.js', 'config.js', 'vendor/supabase-2.49.4.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/cruz.svg', 'icons/icon-192.png', 'icons/goiaba.svg', 'icons/goiaba-m.svg', 'icons/mascote.svg', 'icons/mascote-seria.svg', 'icons/mascote-festa.svg', 'icons/bichim.svg', 'icons/bichim-zz.svg', 'icons/bichim-atk.svg', 'icons/bichim-hold.svg', 'icons/goiaba-inteira.svg', 'icons/goiaba-mordida.svg', 'icons/goiaba-oca.svg', 'icons/marcas/adidas.svg', 'icons/marcas/airbnb.svg', 'icons/marcas/aliexpress.svg', 'icons/marcas/apple.svg', 'icons/marcas/audible.svg', 'icons/marcas/booking.svg', 'icons/marcas/burgerking.svg', 'icons/marcas/carrefour.svg', 'icons/marcas/claude.svg', 'icons/marcas/google.svg', 'icons/marcas/hbomax.svg', 'icons/marcas/ikea.svg', 'icons/marcas/kfc.svg', 'icons/marcas/mcdonalds.svg', 'icons/marcas/mercadolivre.webp', 'icons/marcas/netflix.svg', 'icons/marcas/nike.svg', 'icons/marcas/paypal.svg', 'icons/marcas/pix.svg', 'icons/marcas/playstation.svg', 'icons/marcas/priner.webp', 'icons/marcas/shell.svg', 'icons/marcas/shopee.svg', 'icons/marcas/spotify.svg', 'icons/marcas/starbucks.svg', 'icons/marcas/steam.svg', 'icons/marcas/supabase.svg', 'icons/marcas/uber.svg', 'icons/marcas/udemy.svg', 'icons/marcas/youtube.svg', 'icons/marcas/zara.svg', 'icons/bancos/binance.webp', 'icons/bancos/btg.webp', 'icons/bancos/c6.webp', 'icons/bancos/caixa.webp', 'icons/bancos/ifood.svg', 'icons/bancos/inter.svg', 'icons/bancos/itau.webp', 'icons/bancos/mercadopago.webp', 'icons/bancos/nubank.svg', 'icons/bancos/okx.webp', 'icons/bancos/pagbank.svg', 'icons/bancos/picpay.svg'];
// a Cloudflare desvia jogo.html para /jogo, e o navegador recusa abrir uma tela com resposta desviada: refaz a resposta sem o desvio
const limpa = r => r && r.redirected ? new Response(r.body, { status: r.status, statusText: r.statusText, headers: r.headers }) : r;
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== 'fin-letras').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) { if (e.request.method === 'GET' && /^fonts\.(googleapis|gstatic)\.com$/.test(url.host)) e.respondWith(letra(e.request)); return; } // Supabase: direto na rede
  // rede primeiro (sempre a versão nova). Sem internet, ou com sinal muito fraco, abre o que está guardado
  // no-cache: confere com o servidor (o GitHub Pages deixa o navegador guardar por 10 min)
  const nav = e.request.mode === 'navigate';
  const req = nav ? new Request(url.href, { cache: 'no-cache', credentials: 'same-origin' }) : new Request(e.request, { cache: 'no-cache' });
  const rede = fetch(req).then(limpa).then(r => { if (r.ok && !(nav && url.search)) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; });
  const guardado = exato => caches.match(e.request, { ignoreSearch: !exato }).then(limpa);
  const lento = new Promise(ok => setTimeout(ok, 4000)).then(() => guardado(!nav)).then(r => r || rede);
  e.respondWith(Promise.race([rede, lento]).catch(() => guardado(false).then(r => r || Response.error())));
});
// letras do app: guardadas para a tela não mudar de cara sem internet
async function letra(req) {
  const c = await caches.open('fin-letras'), tem = await c.match(req);
  const nova = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; });
  if (tem) { nova.catch(() => {}); return tem; }
  return nova.catch(() => Response.error());
}
// aviso das contas (v2.73): o texto vem pronto e cifrado do servidor
self.addEventListener('push', e => {
  let n = {}; try { n = e.data.json().notification || {}; } catch (x) {}
  e.waitUntil(self.registration.showNotification(n.title || 'Bichim', { body: n.body || 'Tem conta para ver na sua agenda.', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: n.tag || 'contas', lang: 'pt-BR' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async cs => {
    const c = cs.find(x => x.url.startsWith(self.registration.scope));
    if (c) { await c.focus(); c.postMessage({ ir: 'agenda' }); } else await clients.openWindow('./#agenda');
  }));
});
