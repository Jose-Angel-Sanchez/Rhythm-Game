const CACHE = 'rhythm-circles-v44';
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'src/style.css',
  'src/game.js',
  'src/logic.js',
  'src/localRecords.js',
  'src/pets.js',
  'src/states.js',
  'assets/fonts/orbitron.woff2',
  'assets/ui/chest-closed.png',
  'assets/ui/chest-open.png',
  'assets/ui/star.png',
  'assets/ui/star-outline.png',
  'assets/sfx/coin.mp3',
  'assets/sfx/combo.mp3',
  'assets/sfx/error.mp3',
  'assets/sfx/fanfare.mp3',
  'assets/sfx/jackpot.mp3',
  'assets/sfx/select.mp3',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || request.headers.has('range') || new URL(request.url).origin !== location.origin) return;
  const { pathname } = new URL(request.url);
  const isShell = request.mode === 'navigate' || pathname.includes('/assets/charts/') || /\.(html|css|js|webmanifest)$/.test(pathname);
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(request, { ignoreSearch: true });
      const network = fetch(request)
        .then((response) => {
          if (response.ok) cache.put(request, response.clone());
          return response;
        })
        .catch(() => cached);
      return isShell ? network.then((response) => response || cached) : cached || network;
    }),
  );
});
