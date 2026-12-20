// Çevrimdışı çalışma: önce ağı dener (güncel sürüm gelsin), ağ yoksa önbellekten verir.
const CACHE = 'etiket-yazici-v43';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css', 'css/fonts.css',
  'js/app.js', 'js/printer.js', 'js/protocol.js', 'js/models.js', 'js/drivers.js', 'js/ble-native.js', 'js/pdf.js', 'js/cuts.js', 'js/serial.js', 'js/raster.js', 'js/render.js', 'js/templates.js',
  'vendor/qrcode.js', 'vendor/JsBarcode.all.min.js',
  'icons/icon-192.png', 'icons/icon-512.png',
  'icons/lib/index.json', 'icons/lib/sablon.json',
  // Varsayılan yazı tipi çevrimdışı da hazır olsun; diğerleri ilk kullanımda önbelleğe girer.
  'fonts/inter-latin-400-normal.woff2', 'fonts/inter-latin-700-normal.woff2',
  'fonts/inter-latin-ext-400-normal.woff2', 'fonts/inter-latin-ext-700-normal.woff2',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  event.respondWith(
    // no-cache: her açılışta sunucuya sorar, değişmediyse önbellekteki kopyayı kullanır.
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('index.html'))),
  );
});
