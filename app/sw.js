const CACHE = 'rg2027-v105';
const ASSET_CACHE = 'rg-assets-1'; // afgeschermde afbeeldingen; ophogen als de afbeeldingen veranderen
const KEEP = [CACHE, ASSET_CACHE, 'rg-auth'];
const STATIC = [
  './',
  './index.html',
  './config.js',
  './app.js',
  './style.css',
  './manifest.json',
  './icon.svg',
  './merge.js',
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

  // Afbeeldingen: uit de afgeschermde opslag met het token van de ingelogde gebruiker.
  // Lukt dat niet (nog niet geüpload, niet ingelogd), dan het bestand van de site zelf.
  if (url.origin === self.location.origin && url.pathname.includes('/images/') && e.request.method === 'GET') {
    e.respondWith(serveAsset(e.request, url));
    return;
  }

  // Eigen bestanden (HTML, JS, CSS, images): cache-first, update op achtergrond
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

async function serveAsset(request, url) {
  const cache = await caches.open(ASSET_CACHE);
  const key = url.origin + url.pathname;
  const cached = await cache.match(key);
  if (cached) return cached;
  try {
    const auth = await (await caches.open('rg-auth')).match('/__rg_asset_token');
    if (auth) {
      const { token, url: supaUrl, key: apiKey } = await auth.json();
      const path = decodeURIComponent(url.pathname.slice(url.pathname.indexOf('/images/') + 8));
      const objUrl = supaUrl + '/storage/v1/object/authenticated/rg-assets/' + path.split('/').map(encodeURIComponent).join('/');
      const res = await fetch(objUrl, { headers: { Authorization: 'Bearer ' + token, apikey: apiKey } });
      if (res.ok) { cache.put(key, res.clone()); return res; }
    }
  } catch (err) {}
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(key, res.clone());
    return res;
  } catch (err) {
    return new Response('', { status: 504 });
  }
}
