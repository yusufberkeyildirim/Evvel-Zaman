/* Site telefona uygulama gibi kurulunca internetsiz de açılsın diye dosyaların kopyasını saklar.
   Sayfa her açılışta internetten istenir, yani güncelleme hemen görünür. İnternet yoksa kopya açılır.
   Haritalar ve yazı tipleri önce kopyadan gelir, yenisi arka planda iner. */
const DEPO = 'evvel-zaman-v2';
const YAZI_TIPLERI = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (olay) => {
  olay.waitUntil(
    (async () => {
      const depo = await caches.open(DEPO);
      const sayfa = await fetch('./', { cache: 'no-cache' });
      const html = await sayfa.clone().text();
      await depo.put('./', sayfa);
      const dosyalar = [...html.matchAll(/(?:href|src)="(\.\/[^"]+)"/g)].map((m) => m[1]);
      await Promise.allSettled(dosyalar.map((dosya) => depo.add(dosya)));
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
    const yanit = await fetch(istek.url, { cache: 'no-cache' }); // yoksa tarayıcı on dakikaya kadar eski sayfayı gösterir
    if (yanit.ok) {
      await depo.put('./', yanit.clone());
      await eskiSurumuSil(depo, await yanit.clone().text());
    }
    return yanit;
  } catch (hata) {
    const kopya = await depo.match('./', { ignoreVary: true });
    if (kopya) return kopya;
    throw hata;
  }
}

async function dosyayiGetir(olay) {
  const depo = await caches.open(DEPO);
  const kopya = await depo.match(olay.request, { ignoreVary: true });
  // Bunların adresi içerikleri değişince değişir, kopyası varsa yeniden istemek gerekmez
  if (kopya && /\/assets\/|\?v=/.test(olay.request.url)) return kopya;
  const yeni = fetch(olay.request).then(async (yanit) => {
    if (yanit.ok) {
      await depo.put(olay.request, yanit.clone());
      await oncekiniSil(depo, olay.request.url);
    }
    return yanit;
  });
  if (!kopya) return yeni;
  olay.waitUntil(yeni.catch(() => {}));
  return kopya;
}

/** Aynı dosyanın önceki sürümü yer kaplamasın. */
async function oncekiniSil(depo, adres) {
  if (!adres.includes('?v=')) return;
  for (const istek of await depo.keys(adres, { ignoreSearch: true })) if (istek.url !== adres) await depo.delete(istek);
}

/** Her sürümde kod dosyalarının adı değişir. Sayfada artık geçmeyenler yer kaplamasın.
    Gazete gibi sonradan inenlerin adı sayfanın "sonradan-inenler" satırında yazar, onlar kalır. */
async function eskiSurumuSil(depo, html) {
  for (const istek of await depo.keys()) {
    const ad = istek.url.match(/\/assets\/([^/]+)$/)?.[1];
    if (ad && !html.includes(ad)) await depo.delete(istek);
  }
}
