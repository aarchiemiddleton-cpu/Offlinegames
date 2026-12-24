const VERSION = 'blackjack-f904e319ec';
const FILES = [
  "./",
  "fonts/spartan-bold.woff2",
  "fonts/spartan.woff2",
  "icon-180.png",
  "icon-192.png",
  "icon-512.png",
  "js/art.js",
  "js/blackjack.js",
  "js/bout.js",
  "js/cards.js",
  "js/club.js",
  "js/paint.js",
  "js/room.js",
  "js/sumo.js",
  "js/table.js",
  "manifest.webmanifest",
  "style.css"
];
// Save every file on the first visit
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
// Clear out older versions of this game only
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('blackjack-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
// Open from the phone first, and use the network only for anything not saved
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async (c) => (await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })) || fetch(e.request)));
});
