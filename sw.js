// Service worker: o app abre sem internet. 726137e2c175 e __ARQUIVOS__ são preenchidos no build.
const VERSAO = '__VERSAO__'
const CASCA = `casca-${VERSAO}`
const FOTOS = 'eurotrip-fotos'
const DADOS = 'eurotrip-dados'
const MAPA = 'eurotrip-mapa'
const ARQUIVOS = ["assets/html2canvas-KS6CUzNX.js","assets/index-CzsiD9eI.css","assets/index-DJum9z2N.js","assets/index.es-O_NxVv9Z.js","assets/node.browser-C2fABF6_.js","assets/node.browser-DVJyrUf3.js","assets/node.browser-xeDuzJSh.js","assets/pdf-Dn7JGCMw.js","assets/purify.es-tjoRqKlB.js","assets/sdk-BmzDvoez.js","assets/values-C81WqIoa.js","assets/zod-Cry2MKUK.js","icones/apple-touch-icon.png","icones/icone-192.png","icones/icone-512.png","icones/icone-mascara-512.png","manifest.webmanifest"]

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CASCA).then(c => c.addAll(['./', ...ARQUIVOS].map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()))
})
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    // Guarda a casca anterior: uma página ainda aberta pode pedir arquivos antigos
    .then(ks => Promise.all(ks.filter(k => k.startsWith('casca-') && k !== CASCA).slice(0, -1).map(k => caches.delete(k))))
    .then(() => self.clients.claim()))
})

async function primeiroCache(req, nome) {
  const cache = await caches.open(nome)
  const salvo = await cache.match(req, { ignoreVary: true })
  if (salvo) return salvo
  const r = await fetch(req)
  if (r.ok) cache.put(req, r.clone())
  return r
}
async function primeiroRede(req, nome) {
  const cache = await caches.open(nome)
  try {
    const r = await fetch(req)
    if (r.ok) cache.put(req, r.clone())
    return r
  } catch (e) {
    const salvo = await cache.match(req, { ignoreVary: true })
    if (salvo) return salvo
    throw e
  }
}
// Mapa: guarda só o que foi visto há pouco (limite pequeno, respeitando o uso do OpenStreetMap)
async function bloco(req) {
  const cache = await caches.open(MAPA)
  const salvo = await cache.match(req)
  if (salvo) return salvo
  const r = await fetch(req)
  if (r.ok) { // respostas opacas pesam vários MB cada na cota
    await cache.put(req, r.clone())
    const ks = await cache.keys()
    if (ks.length > 250) await Promise.all(ks.slice(0, ks.length - 250).map(k => cache.delete(k)))
  }
  return r
}

self.addEventListener('fetch', e => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.hostname === 'tile.openstreetmap.org') return e.respondWith(bloco(req))
  if (url.origin !== location.origin) return // APIs externas passam direto, sem cache
  if (url.pathname.includes('/pacote/fotos/')) return e.respondWith(primeiroCache(req, FOTOS))
  if (url.pathname.endsWith('/pacote/conteudo.json')) return e.respondWith(primeiroRede(req, DADOS))
  // Abre na hora pelo que está salvo; a versão nova entra pelo próximo service worker
  if (req.mode === 'navigate') return e.respondWith(caches.match('./', { cacheName: CASCA }).then(r => r || fetch(req)))
  e.respondWith(caches.match(req, { cacheName: CASCA, ignoreVary: true }).then(r => r || caches.match(req, { ignoreVary: true })).then(r => r || fetch(req)))
})
