// Funciona sin internet. Los datos pesados salen del caché; el resto intenta la red primero.
// Subir VERSION si cambian data/ o vendor/.
const VERSION = 'viajes-10'
const FILES = ['./', 'app.css', 'app.js', 'map.js', 'cloud.js', 'vendor/firebase.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'vendor/topojson-client.min.js', 'data/regiones.json', 'data/paises.json', 'data/ciudades.json']
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('viajes-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin) return
  e.respondWith((async () => {
    const c = await caches.open(VERSION), hit = await c.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' ? await c.match('./') : undefined)
    if (hit && /\/(data|vendor|icons)\//.test(u.pathname)) return hit
    const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(e.request, r.clone()); return r })
    if (!hit) return net
    return Promise.race([net.catch(() => hit), new Promise(r => setTimeout(r, 2500, hit))])
  })())
})
