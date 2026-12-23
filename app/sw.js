const CACHE = 'rg2027-v146';
// Sleutel voor de afbeeldingen: alleen aanwezig na inloggen (zie storeImageKey in app.js)
const KEY_CACHE = 'rg-key';
const KEY_URL = '/__rg_image_key';
// Versleutelde afbeeldingen in een eigen cache die blijft bestaan bij een nieuwe versie
const IMG_CACHE = 'rg-img';
const KEEP = [CACHE, KEY_CACHE, IMG_CACHE];
const STATIC = [
  './',
  './index.html',
  './config.js',
  './app.js',
  './style.css',
  './rg27.css',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './apple-touch-icon.png',
  './merge.js',
  './phases.js',
];

// Install: cache de app shell
self.addEventListener('install', e => {
  e.waitUntil(
    // 'reload' slaat de browsercache over, zodat een update nooit oude bestanden bewaart
    caches.open(CACHE).then(c => c.addAll(STATIC.map(u => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

// Activate: verwijder oude caches
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => !KEEP.includes(k)).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Push: toon notificatie ook als app dicht is
self.addEventListener('push', e => {
  let data = { title: 'RG 2027', body: 'Nieuwe overdracht geschreven' };
  try { data = e.data.json(); } catch {}
  e.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: './icon.svg',
      badge: './icon.svg',
      tag: 'rg-overdracht',
      renotify: true,
      vibrate: [200, 100, 200],
    })
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      const existing = list.find(c => c.url.includes(self.location.origin));
      if (existing) { existing.focus(); existing.postMessage({ type: 'open-overdracht' }); }
      else clients.openWindow('/?page=overdracht');
    })
  );
});

// Fetch: cache-first voor eigen bestanden, network-first voor Supabase
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);

  // Supabase API + realtime: altijd via netwerk
  if (url.hostname.includes('supabase.co') || url.hostname.includes('supabase.io')) {
    return;
  }

  // Google Fonts: cache na eerste keer
  if (url.hostname.includes('fonts.googleapis.com') || url.hostname.includes('fonts.gstatic.com')) {
    e.respondWith(
      caches.open(CACHE).then(async c => {
        const cached = await c.match(e.request);
        if (cached) return cached;
        const fresh = await fetch(e.request);
        c.put(e.request, fresh.clone());
        return fresh;
      }).catch(() => caches.match(e.request))
    );
    return;
  }

  // CDN scripts (xlsx, supabase-js): cache na eerste keer
  if (url.hostname.includes('cdn.jsdelivr.net')) {
    e.respondWith(
      caches.open(CACHE).then(async c => {
        const cached = await c.match(e.request);
        if (cached) return cached;
        const fresh = await fetch(e.request);
        c.put(e.request, fresh.clone());
        return fresh;
      }).catch(() => caches.match(e.request))
    );
    return;
  }

  // Afbeeldingen staan versleuteld op de site (images/<pad>.enc) en worden hier
  // pas ontsleuteld als het apparaat de sleutel heeft, dus na inloggen.
  if (url.origin === self.location.origin && url.pathname.includes('/images/')
      && !url.pathname.endsWith('.enc') && e.request.method === 'GET') {
    e.respondWith(serveEncrypted(url));
    return;
  }

  // Eigen bestanden (HTML, JS, CSS, overig): cache-first, update op achtergrond
  if (url.origin === self.location.origin) {
    e.respondWith(
      caches.open(CACHE).then(async c => {
        const cached = await c.match(e.request);
        const fetchPromise = fetch(e.request).then(fresh => {
          if (fresh.ok) c.put(e.request, fresh.clone());
          return fresh;
        }).catch(() => null);
        return cached || fetchPromise;
      })
    );
    return;
  }
});

// ── Versleutelde afbeeldingen ──
// Na inloggen stuurt de app een lijst; die bestanden worden alvast opgehaald (nog versleuteld),
// zodat ze later direct verschijnen, ook bij slechte wifi.
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'warm-images') e.waitUntil(warmImages(e.data.paths || []));
});
async function warmImages(paths){
  const c = await caches.open(IMG_CACHE);
  for (const p of paths) {
    try {
      const u = new URL(p, self.registration.scope);
      if (u.origin !== self.location.origin || !u.pathname.includes('/images/')) continue;
      const encUrl = u.origin + u.pathname + '.enc';
      if (await c.match(encUrl)) continue;
      const r = await fetch(encUrl);
      if (r.ok) await c.put(encUrl, r);
    } catch (err) {}
  }
}
const MIME = { png:'image/png', jpg:'image/jpeg', jpeg:'image/jpeg', webp:'image/webp', gif:'image/gif' };
let _key = null, _keyB64 = null;

async function imageKey(){
  const r = await (await caches.open(KEY_CACHE)).match(KEY_URL);
  if (!r) { _key = _keyB64 = null; return null; }
  const b64 = (await r.text()).trim();
  if (b64 !== _keyB64) {
    const raw = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    _key = await crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['decrypt']);
    _keyB64 = b64;
  }
  return _key;
}

async function encBytes(encUrl){
  const c = await caches.open(IMG_CACHE);
  const req = new Request(encUrl);
  const get = async () => {
    try { const r = await fetch(req, { cache: 'no-cache' }); if (r.ok) { await c.put(req, r.clone()); return r; } }
    catch (err) {}
    return null;
  };
  const cached = await c.match(req);
  if (cached) { get(); return new Uint8Array(await cached.arrayBuffer()); }   // update op achtergrond
  const res = await get() || await new Promise(r => setTimeout(r, 600)).then(get);  // één keer opnieuw bij slecht netwerk
  return res ? new Uint8Array(await res.arrayBuffer()) : null;
}

async function serveEncrypted(url){
  try {
    const key = await imageKey();
    if (!key) return new Response('', { status: 401, statusText: 'Niet ingelogd' });
    const buf = await encBytes(url.origin + url.pathname + '.enc');
    if (!buf || buf.length < 32 || String.fromCharCode(...buf.slice(0, 4)) !== 'RGE1')
      return new Response('', { status: 404 });
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(4, 16) }, key, buf.slice(16));
    const ext = (url.pathname.split('.').pop() || '').toLowerCase();
    return new Response(plain, { headers: { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' } });
  } catch (err) {
    return new Response('', { status: 403 });
  }
}
