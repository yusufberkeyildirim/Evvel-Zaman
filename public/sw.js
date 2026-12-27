/* Site telefona uygulama gibi kurulunca internetsiz de açılsın diye dosyaların kopyasını saklar.
   Sayfa her açılışta internetten istenir, yani güncelleme hemen görünür. İnternet yoksa kopya açılır.
   Haritalar ve yazı tipleri önce kopyadan gelir, yenisi arka planda iner. */
const DEPO = 'evvel-zaman-v1';
const YAZI_TIPLERI = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (olay) => {
  olay.waitUntil(
    (async () => {
      const depo = await caches.open(DEPO);
      const sayfa = await fetch('./', { cache: 'no-cache' });
      const html = await sayfa.clone().text();
      await depo.put('./', sayfa);
      const dosyalar = [...html.matchAll(/(?:href|src)="(\.\/[^"]+)"/g)].map((m) => m[1]);
      // Uygulama açılışta bunları ister. Öteki dönemler gezildikçe saklanır.
      const acilis = ['veri/2026.json', 'veri/2026.webp', 'veri/2026.id.webp', 'veri/yer.json', 'veri/iller.json'];
      await Promise.allSettled([...dosyalar, ...acilis].map((dosya) => depo.add(dosya)));
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (olay) => {
  olay.waitUntil(
    (async () => {
      const adlar = await caches.keys();
      await Promise.all(adlar.filter((ad) => ad.startsWith('evvel-zaman-') && ad !== DEPO).map((ad) => caches.delete(ad)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (olay) => {
  const istek = olay.request;
  const adres = new URL(istek.url);
  if (istek.method !== 'GET' || (adres.origin !== location.origin && !YAZI_TIPLERI.includes(adres.hostname))) return;
  olay.respondWith(istek.mode === 'navigate' ? sayfayiGetir(istek) : dosyayiGetir(olay));
});

async function sayfayiGetir(istek) {
  const depo = await caches.open(DEPO);
  try {
    const yanit = await fetch(istek);
    if (yanit.ok) {
      await depo.put('./', yanit.clone());
      await eskiSurumuSil(depo, await yanit.clone().text());
    }
    return yanit;
  } catch (hata) {
    const kopya = await depo.match('./');
    if (kopya) return kopya;
    throw hata;
  }
}

async function dosyayiGetir(olay) {
  const depo = await caches.open(DEPO);
  const kopya = await depo.match(olay.request);
  // assets içindekilerin adı her sürümde değişir, dağ kabartması ise hiç değişmez: kopyası varsa yeniden istemek gerekmez.
  // Kabartma yeniden üretilirse klasörünün adı da değişmeli.
  if (kopya && /\/(assets|kabartma)\//.test(olay.request.url)) return kopya;
  const yeni = fetch(olay.request).then(async (yanit) => {
    if (yanit.ok) await depo.put(olay.request, yanit.clone());
    return yanit;
  });
  if (!kopya) return yeni;
  olay.waitUntil(yeni.catch(() => {}));
  return kopya;
}

/** Her sürümde kod dosyalarının adı değişir. Sayfada artık geçmeyenler yer kaplamasın. */
async function eskiSurumuSil(depo, html) {
  for (const istek of await depo.keys()) {
    const ad = istek.url.match(/\/assets\/([^/]+)$/)?.[1];
    if (ad && !html.includes(ad)) await depo.delete(istek);
  }
}
