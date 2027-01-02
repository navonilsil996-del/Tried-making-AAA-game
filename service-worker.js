const CACHE_NAME = 'final-verdict-3d-m1-v2';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './manifest.json',
  './src/main.js',
  './src/audio.js',
  './src/textures.js',
  './src/assetLoader.js',
  './src/world.js',
  './src/tracks.js',
  './src/player.js',
  './src/vehicle.js',
  './src/minigames.js',
  './src/hud.js'
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS).catch(() => {})));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const clone = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(e.request, clone)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
