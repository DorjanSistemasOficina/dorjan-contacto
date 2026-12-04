/* Dorjan · app de contacto — guarda en el móvil lo necesario para abrir la pantalla del QR sin cobertura.
   Estrategia: primero la red (siempre la última versión); si no hay conexión, lo guardado. */
const CACHE = 'dorjan-app-v1';
const PERMITIDOS = (u) => u.origin === self.location.origin || u.hostname === 'api.github.com' ||
  u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

function conLimite(promesa, ms) {
  return new Promise((ok, mal) => { const t = setTimeout(() => mal(new Error('lento')), ms); promesa.then((r) => { clearTimeout(t); ok(r); }, (e) => { clearTimeout(t); mal(e); }); });
}

async function red(req) {
  const c = await caches.open(CACHE);
  try {
    const res = await conLimite(fetch(req), 5000);
    if (res && res.ok) c.put(req, res.clone());
    return res;
  } catch (err) {
    const guardada = await c.match(req, { ignoreVary: true }) || await c.match(req.url, { ignoreVary: true });
    if (guardada) return guardada;
    throw err;
  }
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (!PERMITIDOS(new URL(e.request.url))) return;
  e.respondWith(red(e.request));
});

/* La app avisa de lo que usa para que quede guardado desde el primer día (incluida la tipografía Inter). */
self.addEventListener('message', (e) => {
  const lista = (e.data && e.data.guardar) || [];
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    for (const url of lista) {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) continue;
        await c.put(url, res.clone());
        if (url.indexOf('fonts.googleapis.com') > -1) {
          const css = await res.text();
          for (const m of css.matchAll(/url\((https:[^)]+)\)/g)) { try { const f = await fetch(m[1]); if (f.ok) await c.put(m[1], f); } catch (x) {} }
        }
      } catch (x) {}
    }
  })());
});
