// ============================================================================
// [NS-TC-000001 / MODULE 55 — SERVICE WORKER BACKGROUND CIRCUIT]
// Provides:
//   - Lightweight same-origin app-shell cache (network-first for HTML/API)
//   - Background Sync event listener (`ekadonis-bg-sync`)
//   - Periodic Background Sync event listener (`ekadonis-bg-periodic`)
//   - Bidirectional client message bridge (`PING`, `QUEUE_FLUSH`, `GET_STATUS`)
// Zero third-party API caching or hardcoded secrets.
// ============================================================================

const CACHE_NAME = 'ekadonis-bg-circuit-v1';
const APP_SHELL = ['/', '/index.html'];

let swStats = {
  installedAtIso: new Date().toISOString(),
  syncEvents: 0,
  periodicSyncEvents: 0,
  fetchHandled: 0,
  lastSyncAtIso: null,
};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('ekadonis-bg-circuit-') && k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }
  // Only cache same-origin requests; skip external APIs (Maps, Open-Meteo, NOAA, USGS, Gmail)
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/sw-bg-circuit.js') || url.pathname.startsWith('/bg-circuit-worker.js')) {
    return;
  }

  swStats.fetchHandled += 1;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => undefined);
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match('/index.html')))
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => undefined);
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});

async function broadcastToClients(payload) {
  const clientsList = await self.clients.matchAll({ includeUncontrolled: true, type: 'window' });
  for (const client of clientsList) {
    client.postMessage(payload);
  }
}

self.addEventListener('sync', (event) => {
  if (event.tag === 'ekadonis-bg-sync') {
    swStats.syncEvents += 1;
    swStats.lastSyncAtIso = new Date().toISOString();
    event.waitUntil(
      broadcastToClients({
        type: 'SW_BG_SYNC',
        tag: event.tag,
        stats: swStats,
        timestampIso: swStats.lastSyncAtIso,
      })
    );
  }
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'ekadonis-bg-periodic') {
    swStats.periodicSyncEvents += 1;
    swStats.lastSyncAtIso = new Date().toISOString();
    event.waitUntil(
      broadcastToClients({
        type: 'SW_PERIODIC_SYNC',
        tag: event.tag,
        stats: swStats,
        timestampIso: swStats.lastSyncAtIso,
      })
    );
  }
});

self.addEventListener('message', (event) => {
  const msg = event?.data || {};
  if (msg.type === 'PING' || msg.type === 'GET_STATUS') {
    const reply = {
      type: 'SW_STATUS',
      cacheName: CACHE_NAME,
      stats: swStats,
      timestampIso: new Date().toISOString(),
    };
    if (event.source && typeof event.source.postMessage === 'function') {
      event.source.postMessage(reply);
    } else {
      event.waitUntil(broadcastToClients(reply));
    }
  } else if (msg.type === 'QUEUE_FLUSH') {
    swStats.syncEvents += 1;
    swStats.lastSyncAtIso = new Date().toISOString();
    event.waitUntil(
      broadcastToClients({
        type: 'SW_BG_SYNC',
        tag: 'manual-flush',
        stats: swStats,
        timestampIso: swStats.lastSyncAtIso,
      })
    );
  }
});
