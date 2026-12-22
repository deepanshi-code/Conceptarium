// Service worker: makes Conceptarium installable and lets it work offline.
//   • The site's own files: network first (always the latest when online), the saved copy when offline. Only a
//     page load (navigation) falls back to the saved copy when the network is very slow; scripts and styles always
//     wait for the network, because mixing one old ES module with new ones after a deploy breaks the app.
//     Every page you open is saved as you go, so concepts you have visited open offline.
//   • three.js from the CDN: a fixed version, so it is saved once and reused.
//   • Google Fonts: the saved copy straight away, refreshed in the background.
// Bump VERSION on every deploy (and whenever the list below changes): a new VERSION makes browsers install a fresh
// copy and delete the old caches on activation. tests/routes.test.mjs checks that every file listed here exists.
const VERSION = 'v12';
const CACHE = `conceptarium-${VERSION}`;

// The home page and everything it needs, saved at install so the app opens offline right away. This includes the
// Ask search engine and the practice problems (with the solvers they import), which are loaded on demand.
const CORE = [
  './', './index.html', './css/style.css', './manifest.webmanifest',
  './icons/favicon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './js/boot.js', './js/main.js', './js/welcome.js', './js/tour.js', './js/catalog.js', './js/courses.js',
  './js/home.js', './js/sky.js', './js/stardust.js', './js/stage.js', './js/stepper.js', './js/interact.js', './js/coach.js', './js/toolbar.js',
  './js/quiz.js', './js/progress.js', './js/palette.js', './js/share.js', './js/ask.js', './js/ui.js',
  './js/format.js', './js/motion.js', './js/predict.js', './js/predict-data.js', './js/model-actions.js', './js/nebula.js',
  './js/ask/engine.js', './js/ask/general.js',
  './js/practice.js', './js/practice/paths.js', './js/practice/problems.js', './js/practice/more.js',
  // Solvers imported by the practice problems.
  './js/elec/circuits.js', './js/elec/machines.js', './js/elec/pid.js',
  './js/os/schedule.js', './js/os/paging.js',
  './js/chem/electrochem.js', './js/chem/acidbase.js', './js/chem/gas.js', './js/chem/orbitals.js', './js/chem/crystal.js',
  './js/ece/signals.js', './js/civil/fluid.js', './js/bio/dna.js', './js/mech/material.js',
  'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js',
  'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js',
  'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/renderers/CSS2DRenderer.js',
];

const SLOW_NETWORK_MS = 3500;

self.addEventListener('install', (event) => {
  // cache: 'reload' skips the browser's HTTP cache, so a new VERSION really stores the new files, not stale copies.
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(CORE.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('conceptarium-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin === self.location.origin) event.respondWith(networkFirst(request));
  else if (url.hostname === 'cdn.jsdelivr.net') event.respondWith(cacheFirst(request));
  else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') event.respondWith(staleWhileRevalidate(request));
  // Anything else (GitHub links, etc.) goes straight to the network.
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  const isPage = request.mode === 'navigate';
  // cache: 'no-cache' makes the browser revalidate with the server, so GitHub Pages' 10-minute HTTP cache
  // can't hand us an old module next to new ones. A Request with mode 'navigate' can't be copied with new
  // options, so a page gets a fresh Request for its URL; redirect: 'manual' keeps a redirect (e.g. /Conceptarium
  // to /Conceptarium/) as the browser expects for a navigation.
  const fresh = isPage
    ? new Request(request.url, { cache: 'no-cache', redirect: 'manual', credentials: 'same-origin' })
    : new Request(request, { cache: 'no-cache' });
  const network = fetch(fresh).then((response) => {
    if (response.ok) cache.put(request, response.clone());
    return response;
  });
  const saved = await cache.match(request, { ignoreSearch: isPage });
  if (!saved) {
    try {
      return await network;
    } catch {
      // Offline and never saved: for a page, fall back to the app itself (its router shows a friendly message).
      return (isPage && (await cache.match('./index.html'))) || Response.error();
    }
  }
  // Scripts, styles and data: wait for the network and use the saved copy only if it fails (offline).
  if (!isPage) return network.catch(() => saved);
  // A page: use the network if it answers in time, otherwise the saved copy. The page's modules then still come
  // from the network (above), so a slow connection can't mix versions.
  const timeout = new Promise((resolve) => setTimeout(() => resolve(saved), SLOW_NETWORK_MS));
  return Promise.race([network.catch(() => saved), timeout]);
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok || response.type === 'opaque') cache.put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request);
  const network = fetch(request).then((response) => {
    if (response.ok || response.type === 'opaque') cache.put(request, response.clone());
    return response;
  }).catch(() => saved);
  return saved ?? network;
}
