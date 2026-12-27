// Bewaart het hele spel op het toestel, zodat het de tweede keer snel start en ook zonder internet werkt.
// Verhoog VERSIE bij elke update.
const VERSIE = 'gaellemuun-8';
const BESTANDEN = ['./', 'index.html', 'engine.js', 'natuur.js', 'gebouwen.js', 'figuren-data.js', 'figuren.js', 'autos.js', 'wapens.js', 'binnen.js', 'wereld.js', 'spel.js', 'manifest.webmanifest', 'icoon-192.png', 'icoon-512.png', ...['agent', 'boer', 'man1', 'man2', 'man3', 'man4', 'man5', 'net1', 'net2', 'schipper', 'speler', 'vandaal', 'vrouw1', 'vrouw2', 'vrouw3', 'vrouw4', 'werker', 'werker2'].map(n => `mens/${n}.webp`), ...[0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 17, 18, 19, 20, 21].flatMap(n => [`tex/${n}k.webp`, `tex/${n}r.webp`])];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSIE).then(c => c.addAll(BESTANDEN.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('gaellemuun-') && k !== VERSIE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return; e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))); });
