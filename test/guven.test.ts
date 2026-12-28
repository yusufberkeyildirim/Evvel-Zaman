// Okuyan kişi bir bilginin kaynağı olup olmadığını görebiliyor ve yanlışı bildirebiliyor mu?
import { expect, it } from 'vitest';
import { satirlar } from '../src/arayuz/html';
import { bosSecim, type Durum } from '../src/arayuz/durum';
import { bildirimAdresi, sayfaCiz } from '../src/arayuz/sayfalar';
import type { YilHaritasi } from '../src/kure/veri';
import { donemler, ulkeYazilari } from '../src/model/depo';

const bosHarita = { ulkeler: [], buyuktenKucuge: [] } as unknown as YilHaritasi;
const ciz = (secim: Partial<Durum> & { yil: number }) => sayfaCiz({ ...bosSecim(), ...secim }, bosHarita);
const BILDIR = 'Yanlış mı gördün?';

it('kaynağı olmayan savaş "Kayıtlı" demez, kaynağının eksik olduğunu söyler', () => {
  for (const { yil, savaslar } of donemler) {
    for (const s of savaslar) {
      const sayfa = ciz({ yil, savasId: s.id });
      const kaynaksiz = !s.kaynaklar?.length && s.kesinlik !== 'guncel';
      expect(sayfa.includes('Kaynağı henüz eklenmedi.'), s.ad).toBe(kaynaksiz);
      expect(sayfa.includes('<p>Kayıtlı. '), s.ad).toBe(s.kesinlik === 'kayitli' && !kaynaksiz);
      expect(sayfa.includes('Tartışmalı. '), s.ad).toBe(s.kesinlik === 'tartismali');
      expect(sayfa, s.ad).toContain(BILDIR);
    }
  }
});

it('yazısı olan ülkede kaynaklar her sekmeden açılır', () => {
  const { yil, ad } = ulkeYazilari[0];
  for (const sekme of ['Özet', 'Savaşlar', 'Siyaset', 'Ekonomi', 'Toplum', 'Coğrafya'])
    expect(ciz({ yil, ulke: ad, sekme }).split('Kaynakları gör').length - 1, sekme).toBe(1);
  expect(ciz({ yil, ulke: ad, sekme: 'Kaynaklar' })).not.toContain('Kaynakları gör');
});

it('yanlış bildirme bağlantısı her sayfada var, gazetede yok', () => {
  const { yil, ad } = ulkeYazilari[0];
  for (const secim of [
    { donemAcik: true },
    { ulke: ad },
    { ulke: 'Yazısı olmayan ülke' },
    { adsizYer: true, nokta: [0, 0] as [number, number] }
  ])
    expect(ciz({ yil, ...secim }).split(BILDIR).length - 1).toBe(1);
  expect(ciz({ yil: 2026, donemAcik: true, sekme: 'Gazete' })).not.toContain(BILDIR);
});

it('bildirim sayfanın adını, yılını ve kaynak sorusunu hazır yazar', () => {
  const adres = new URL(bildirimAdresi('Büyük & Küçük “Savaş”', 'MÖ 500', 'Siyaset'));
  expect(adres.origin + adres.pathname).toBe('https://github.com/yusufberkeyildirim/Evvel-Zaman/issues/new');
  expect(adres.searchParams.get('title')).toBe('Yanlış bilgi: Büyük & Küçük “Savaş”, MÖ 500, Siyaset');
  expect(adres.searchParams.get('body')).toContain('Sayfa: Büyük & Küçük “Savaş”, MÖ 500, Siyaset');
  expect(adres.searchParams.get('body')).toContain('Hangi kaynağa göre yanlış?');
});

it('savaş bildirimi haritanın yılını değil savaşın tarihini yazar', () => {
  const donem = donemler.find((d) => d.yil === 1530)!;
  const savas = donem.savaslar.find((s) => s.ad.startsWith('Mohaç'))!;
  expect(decodeURIComponent(ciz({ yil: 1530, savasId: savas.id }))).toContain(`Sayfa: ${savas.ad}, ${savas.tarih}`);
});

it('karşılaştırılmamış bilgiye "Kayıtlı" demez', () => {
  const satir = { ad: 'Spor', deger: 'Futbol', kaynak: 'Genel bilgi, karşılaştırılmadı' };
  expect(satirlar([satir])).not.toContain('Kayıtlı bilgi');
  expect(satirlar([{ ...satir, kaynak: 'Vikipedi' }])).toContain('Kayıtlı bilgi: Vikipedi');
});
