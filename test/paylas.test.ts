// Paylaşılan metin sayfayı anlatıyor mu, adresi aynı sayfayı açıyor mu, paylaşma penceresi yoksa ne oluyor?
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bosSecim, type Durum } from '../src/arayuz/durum';
import { paylas, paylasilacak, sayfaninAdi } from '../src/arayuz/paylas';
import { sayfaCiz } from '../src/arayuz/sayfalar';
import type { YilHaritasi } from '../src/kure/veri';
import { adresOku, SITE } from '../src/model/adres';
import { BUGUN, donemBul } from '../src/model/depo';
import { GAZETE_GUNLERI, gunAdi } from '../src/model/gazete';

const durum = (secim: Partial<Durum> & { yil: number }): Durum => ({ ...bosSecim(), ...secim });
const savasId = (yil: number, ad: string) => donemBul(yil).savaslar.find((s) => s.ad === ad)!.id;
const oku = (url: string) => adresOku(new URL(url).search);

describe('paylaşılan metin ve adres', () => {
  it('ülke: adı ve yılı', () => {
    const { text, url } = paylasilacak(durum({ yil: 1530, ulke: 'Osmanlı İmparatorluğu' }));
    expect(text).toBe('Osmanlı İmparatorluğu, 1530');
    expect(url).toBe(`${SITE}?yil=1530&ulke=osmanli-imparatorlugu`);
    expect(paylasilacak(durum({ yil: -500, ulke: 'Kartaca' })).text).toBe('Kartaca, MÖ 500');
  });

  it('bugünkü sayfada "Bugün" yerine yıl yazar, sekme başlığında yazmaz', () => {
    expect(paylasilacak(durum({ yil: BUGUN, ulke: 'Türkiye' })).text).toBe(`Türkiye, ${BUGUN}`);
    expect(paylasilacak(durum({ yil: BUGUN, donemAcik: true })).text).toBe(`${donemBul(BUGUN).baslik}, ${BUGUN}`);
    expect(sayfaninAdi(durum({ yil: BUGUN, ulke: 'Türkiye' }))).toBe('Türkiye');
  });

  it('savaş: ülkenin listesinden açılsa da savaşın adı ve tarihi', () => {
    const id = savasId(1530, 'Mohaç Savaşı');
    const { text, url } = paylasilacak(durum({ yil: 1530, ulke: 'Osmanlı İmparatorluğu', savasId: id, evre: 2 }));
    expect(text).toBe('Mohaç Savaşı, 1526');
    expect(url).toBe(`${SITE}?yil=1530&savas=mohac-savasi`); // evre gitmez
    expect(oku(url)).toEqual({ yil: 1530, savasId: id });
  });

  it('kesme işareti metinde kalır', () => {
    const { text, url } = paylasilacak(durum({ yil: 1530, savasId: savasId(1530, 'İstanbul’un Fethi') }));
    expect(text).toBe('İstanbul’un Fethi, 1453');
    expect(url).toMatch(/^[!-~]+$/); // adreste boşluk ve Türkçe harf yok
  });

  it('dönem: açık sekme adreste gider', () => {
    const { text, url } = paylasilacak(durum({ yil: 1530, donemAcik: true, sekme: 'Gündelik hayat' }));
    expect(text).toBe(`${donemBul(1530).baslik}, 1530`);
    expect(oku(url)).toEqual({ yil: 1530, sekme: 'Gündelik hayat' });
  });

  it('gazete: okunan gün, seçilmediyse en yenisi', () => {
    const sayfa = { yil: BUGUN, donemAcik: true, sekme: 'Gazete' };
    for (const gun of [GAZETE_GUNLERI[0], null]) {
      const beklenen = gun ?? GAZETE_GUNLERI[GAZETE_GUNLERI.length - 1];
      const { text, url } = paylasilacak(durum({ ...sayfa, gazeteGunu: gun }));
      expect(text).toBe(`Günün gazetesi, ${gunAdi(beklenen)} ${beklenen.slice(0, 4)}`);
      expect(oku(url).gazeteGunu).toBe(beklenen);
    }
  });

  it('adsız yer: adı yoksa sayfanın başlığı', () => {
    const { text, url } = paylasilacak(durum({ yil: 1530, adsizYer: true, nokta: [10.123, -75] }));
    expect(text).toBe('Antarktika, 1530');
    expect(oku(url).yer).toEqual([10.12, -75]);
    expect(paylasilacak(durum({ yil: 1530, adsizYer: true, nokta: [0, 0] })).text).toBe('Sınırı çizilmemiş topraklar, 1530');
  });

  it('title ile text aynıdır, sitenin adı eklenmez', () => {
    const { title, text } = paylasilacak(durum({ yil: 1530, ulke: 'Fransa' }));
    expect(title).toBe(text);
    expect(text).not.toContain('Evvel Zaman');
  });
});

describe('paylaşma', () => {
  const bilgi = { title: 'Fransa, 1530', text: 'Fransa, 1530', url: `${SITE}?yil=1530&ulke=fransa` };
  const kur = (share?: () => Promise<void>, writeText?: (yazi: string) => Promise<void>) =>
    vi.stubGlobal('navigator', { share, clipboard: writeText && { writeText } });
  const hata = (ad: string) => () => Promise.reject(new DOMException('', ad));
  afterEach(() => vi.unstubAllGlobals());

  it('pencere varsa beklemeden açılır, bağlantı kopyalanmaz', async () => {
    const [share, kopyala] = [vi.fn(() => Promise.resolve()), vi.fn(() => Promise.resolve())];
    kur(share, kopyala);
    const sonuc = paylas(bilgi);
    expect(share).toHaveBeenCalledExactlyOnceWith(bilgi); // sonraya kalırsa Safari dokunuşu saymaz
    expect(await sonuc).toBe('pencere');
    expect(kopyala).not.toHaveBeenCalled();
  });

  it.each(['AbortError', 'InvalidStateError'])('vazgeçilince ya da pencere zaten açıkken sessiz kalır: %s', async (ad) => {
    const kopyala = vi.fn(() => Promise.resolve());
    kur(hata(ad), kopyala);
    expect(await paylas(bilgi)).toBe('pencere');
    expect(kopyala).not.toHaveBeenCalled();
  });

  it.each([
    ['pencere yoksa', undefined],
    ['pencere açılamazsa', hata('NotAllowedError')]
  ])('%s yalnız bağlantı kopyalanır', async (_, share) => {
    const kopyala = vi.fn(() => Promise.resolve());
    kur(share, kopyala);
    expect(await paylas(bilgi)).toBe('kopyalandi');
    expect(kopyala).toHaveBeenCalledExactlyOnceWith(bilgi.url);
  });

  it('kopyalama da olmazsa bunu söyler', async () => {
    kur(undefined, hata('NotAllowedError'));
    expect(await paylas(bilgi)).toBe('olmadi');
    kur(); // güvenli olmayan bağlantıda ikisi de yoktur
    expect(await paylas(bilgi)).toBe('olmadi');
  });
});

it('düğme beş sayfa türünde de Kapat’tan hemen önce', () => {
  const harita = { ulkeler: [], buyuktenKucuge: [] } as unknown as YilHaritasi;
  for (const secim of [
    { yil: 1530, ulke: 'Osmanlı İmparatorluğu' },
    { yil: 1530, savasId: savasId(1530, 'Mohaç Savaşı') },
    { yil: 1530, donemAcik: true },
    { yil: BUGUN, donemAcik: true, sekme: 'Gazete' },
    { yil: 1530, adsizYer: true, nokta: [0, 0] as [number, number] }
  ]) {
    const dugmeler = [...sayfaCiz(durum(secim), harita).matchAll(/<button[^>]*(?:data-git="paylas"|class="kapat")[^>]*>/g)].map(
      (m) => m[0]
    );
    expect(dugmeler).toHaveLength(2);
    expect(dugmeler[0]).toContain('aria-label="Bu sayfayı paylaş"');
  }
});

it('kart, alt sayfaları ana sayfaya bağlamaz', () => {
  const html = readFileSync('index.html', 'utf8');
  expect(html).not.toContain('property="og:url"');
  expect(html).toContain('og:image');
});
