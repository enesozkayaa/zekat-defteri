// =============================================================
// Zekât Defteri - servis çalışanı (ana ekrana ekleme + çevrimdışı kopya)
// Uygulamayı güncelleyip yüklerken ONBELLEK numarasını 1 artır.
// Fiyatlar burada saklanmaz (uygulama son fiyatı kendisi hatırlar).
// =============================================================

const ONBELLEK = 'zekat-defteri-v2';
const DOSYALAR = [
  './', 'index.html', 'style.css', 'app.js', 'zekat-hesap.js',
  'manifest.webmanifest', 'ikonlar/ikon-192.png', 'ikonlar/ikon-512.png',
];

self.addEventListener('install', olay => {
  olay.waitUntil(caches.open(ONBELLEK).then(o => o.addAll(DOSYALAR.map(d => new Request(d, { cache: 'reload' })))));
  self.skipWaiting();
});
self.addEventListener('activate', olay => {
  olay.waitUntil(caches.keys().then(adlar => Promise.all(adlar.filter(a => a.startsWith('zekat-defteri-') && a !== ONBELLEK).map(a => caches.delete(a)))));
  self.clients.claim();
});
self.addEventListener('fetch', olay => {
  if (olay.request.method !== 'GET') return;
  const url = new URL(olay.request.url);
  // Kendi dosyalarımız: önce internet (en yeni sürüm), olmazsa kayıtlı kopya
  const kapsam = new URL(self.registration.scope);
  if (url.origin !== kapsam.origin || !url.pathname.startsWith(kapsam.pathname)) return;
  olay.respondWith(
    fetch(olay.request.url, { cache: 'no-cache' })
      .then(cevap => { if (cevap.ok) { const k = cevap.clone(); caches.open(ONBELLEK).then(o => o.put(olay.request, k)); } return cevap; })
      .catch(() => caches.match(olay.request)),
  );
});
