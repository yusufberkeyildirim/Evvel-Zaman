// İçerik dosyalarındaki yanlışları yakalar: yanlış yazılmış ülke adı, eksik harita, bozuk koordinat...
// Yeni bir savaş ya da ülke yazısı ekleyince "npm test" çalıştır.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { adsizYerBul, adsizYerler, donemler, gorseller, tarihiYerler, ulkeYazilari, YILLAR } from '../src/model/depo';
import { GAZETE_GUNLERI, gazeteAl, gunAdi } from '../src/model/gazete';
import type { AdsizYer, Konum } from '../src/model/turler';
import { paragraflaraAyir } from '../src/arayuz/html';
import { yilAdi } from '../src/model/yil';

const veri = (dosya: string) => JSON.parse(readFileSync(`public/veri/${dosya}`, 'utf8'));
const haritadakiAdlar = new Map(YILLAR.map((yil) => [yil, new Set<string>(veri(`${yil}.json`).ulke.map((u: { ad: string }) => u.ad))]));
const dogruMu = ([lon, lat]: Konum) => Math.abs(lon) <= 180 && Math.abs(lat) <= 90;

it('bugünkü ülke sayfalarında listelenen eski savaşların ülke adı bugünkü haritada var', () => {
  const adlar = haritadakiAdlar.get(YILLAR[YILLAR.length - 1])!;
  const yazilan = donemler.flatMap((d) => d.savaslar).flatMap((s) => s.bugunkuDevletler ?? []);
  expect(yazilan.filter((ad) => !adlar.has(ad))).toEqual([]);
});

describe.each(donemler)('$yil dönemi', (donem) => {
  const adlar = haritadakiAdlar.get(donem.yil)!;

  it('savaşlardaki devlet adları haritada var', () => {
    const yazilan = donem.savaslar.flatMap((s) => [...s.devletler, ...s.taraflar.a.haritadakiAdlar, ...s.taraflar.b.haritadakiAdlar]);
    expect(yazilan.filter((ad) => !adlar.has(ad))).toEqual([]);
  });

  it('savaşın tarafları haritada birbirinin rengini almıyor', () => {
    const gecer = (ad: string, harita: string[]) => harita.some((h) => ad.includes(h.split(' ')[0]!));
    const ters = donem.savaslar.filter(({ taraflar: { a, b } }) =>
      [
        [a, b],
        [b, a]
      ].some(([biri, oteki]) => gecer(biri!.ad, oteki!.haritadakiAdlar) && !gecer(biri!.ad, biri!.haritadakiAdlar))
    );
    expect(ters.map((s) => s.ad)).toEqual([]);
  });

  it('savaş kimlikleri benzersiz', () => {
    const kimlikler = donem.savaslar.map((s) => s.id);
    expect(new Set(kimlikler).size).toBe(kimlikler.length);
  });

  it('koordinatlar dünya üzerinde', () => {
    for (const s of donem.savaslar) {
      const noktalar = [s.konum, ...s.evreler.flatMap((e) => [...e.oklar.flatMap((o) => [o.bas, o.son]), ...e.yerler.map((y) => y.konum)])];
      expect(
        noktalar.filter((n) => !dogruMu(n)),
        s.ad
      ).toEqual([]);
    }
  });
});

it('ülke sayfası için yazılan savaşların kaynağı ve evresi var', () => {
  const savaslar = donemler.flatMap((d) => d.savaslar).filter((s) => s.kaynaklar);
  expect(savaslar.length).toBeGreaterThan(0);
  for (const s of savaslar) {
    expect(s.kaynaklar!.length, s.ad).toBeGreaterThan(0);
    expect(
      s.kaynaklar!.filter((k) => k.adres && !k.adres.startsWith('https://')).map((k) => k.ad),
      s.ad
    ).toEqual([]);
    expect(s.evreler.length, s.ad).toBeGreaterThan(1);
  }
});

it('ülke yazılarının adı o yılın haritasında var', () => {
  for (const u of ulkeYazilari) expect(haritadakiAdlar.get(u.yil)?.has(u.ad), `${u.yil} ${u.ad}`).toBe(true);
});

it('ülke yazılarında her sekme dolu, her bilginin kaynağı var', () => {
  for (const u of ulkeYazilari) {
    const yer = `${u.yil} ${u.ad}`;
    expect(Object.keys(u.sekmeler), yer).toEqual(['Özet', 'Siyaset', 'Ekonomi', 'Toplum', 'Coğrafya']);
    expect(u.kaynaklar.length, yer).toBeGreaterThan(0);
    expect(
      u.kaynaklar.filter((k) => k.adres && !k.adres.startsWith('https://')).map((k) => k.ad),
      yer
    ).toEqual([]);
    for (const blok of Object.values(u.sekmeler).flatMap((bloklar) => bloklar ?? [])) {
      if (blok.tur !== 'rakam' && blok.tur !== 'satir') continue;
      expect(
        blok.satirlar.filter((s) => !s.kaynak || !s.kesinlik).map((s) => s.ad),
        yer
      ).toEqual([]);
    }
  }
});

it('tarihî yerlerin yılları ve koordinatları doğru', () => {
  for (const y of [...tarihiYerler.sehirler, ...tarihiYerler.bolgeler]) {
    expect(y.ilkYil, y.ad).toBeLessThanOrEqual(y.sonYil);
    expect(dogruMu(y.konum), y.ad).toBe(true);
  }
});

it('savaşların yakın plan haritasının hem ayrıntılısı hem hızlı açılan küçüğü var', () => {
  for (const [dosya] of Object.values(veri('savas.json')) as [string][]) {
    expect(existsSync(`public/veri/savas/${dosya}.webp`), dosya).toBe(true);
    expect(existsSync(`public/veri/savas/on/${dosya}.webp`), dosya).toBe(true);
  }
});

it.each(GAZETE_GUNLERI)('%s gazetesi: tarihi doğru, her haberin iki kaynağı var', async (gun) => {
  const { tarih, haberler } = await gazeteAl(gun);
  expect(tarih).toBe(gun);
  expect(new Date(`${gun}T00:00:00Z`).toISOString().slice(0, 10)).toBe(gun);
  expect(haberler.length).toBeGreaterThan(0);
  for (const h of haberler) {
    expect(h.baslik && h.metin, h.baslik).toBeTruthy();
    const siteler = h.kaynaklar.map((k) => new URL(k.adres));
    expect(new Set(siteler.map((s) => s.hostname)).size, h.baslik).toBeGreaterThanOrEqual(2);
    expect(
      siteler.every((s) => s.protocol === 'https:'),
      h.baslik
    ).toBe(true);
    if (h.yer) expect(dogruMu(h.yer.konum), h.baslik).toBe(true);
  }
});

it('gün adları', () => {
  expect(gunAdi('2026-12-26')).toBe('26 Aralık');
  expect(gunAdi('2026-12-26', true)).toBe('26 Aralık 2026 Cumartesi');
});

it('yıl adları', () => {
  expect([-500, 100, 1530, 2026].map(yilAdi)).toEqual(['MÖ 500', 'MS 100', '1530', 'Bugün']);
});

it('gündelik hayat yazılarının kaynağı var', () => {
  for (const { yil, gundelikHayat: g } of donemler) {
    if (!g) continue;
    expect(g.bolumler.length, String(yil)).toBeGreaterThan(0);
    expect(g.kaynaklar.length, String(yil)).toBeGreaterThan(0);
    expect(g.kaynaklar.filter((k) => k.adres && !k.adres.startsWith('https://'))).toEqual([]);
  }
});

it('olayların yeri haritanın içinde', () => {
  for (const d of donemler)
    for (const { yer, metin } of d.gelismeler)
      if (yer) expect(Math.abs(yer.konum[0]) <= 180 && Math.abs(yer.konum[1]) <= 85, metin).toBe(true);
});

it('uzun yazılar boş satırlardan paragraflara ayrılır', () => {
  expect(paragraflaraAyir('Birinci.\n\nİkinci.')).toEqual(['Birinci.', 'İkinci.']);
  expect(paragraflaraAyir('Tek paragraf.')).toEqual(['Tek paragraf.']);
});

it('her görselin dosyası, açıklaması, sahibi ve lisansı var', () => {
  for (const g of gorseller) {
    expect(existsSync(`public/gorsel/${g.dosya}`), g.dosya).toBe(true);
    expect(
      [g.alt, g.aciklama, g.yapan, g.lisans].filter((yazi) => !yazi.trim()),
      g.dosya
    ).toEqual([]);
    expect(g.adres.startsWith('https://commons.wikimedia.org/wiki/File:'), g.dosya).toBe(true);
    // Creative Commons lisansları, lisans metnine bağlantı verilmesini ister
    if (g.lisans.startsWith('CC')) expect(g.lisansAdresi, g.dosya).toMatch(/^https:\/\/creativecommons\.org\//);
    expect(YILLAR, g.dosya).toContain(g.yil);
    if (g.ulke) expect(haritadakiAdlar.get(g.yil)!.has(g.ulke), g.dosya).toBe(true);
  }
  const sayfalar = gorseller.map((g) => `${g.yil} ${g.ulke ?? ''}`);
  expect(new Set(sayfalar).size).toBe(sayfalar.length);
});

it('devleti olmayan yerlerin yazısı, sınırı ve kaynağı var', () => {
  for (const y of adsizYerler) {
    expect(y.ad.trim() && y.metin.length, y.ad).toBeTruthy();
    expect(
      y.yillar.filter((yil) => !YILLAR.includes(yil)),
      y.ad
    ).toEqual([]);
    expect(y.yillar.length, y.ad).toBeGreaterThan(0);
    expect(y.sinir.length, y.ad).toBeGreaterThan(2);
    expect(y.sinir.every(dogruMu), y.ad).toBe(true);
    expect(y.kaynaklar.length, y.ad).toBeGreaterThan(0);
    expect(y.kaynaklar.filter((k) => k.adres && !k.adres.startsWith('https://'))).toEqual([]);
  }
});

it('devleti olmayan yer, yıla ve noktaya göre bulunur', () => {
  const kare = (ad: string, yillar: number[], boy: number): AdsizYer => ({
    ad,
    yillar,
    sinir: [
      [0, 0],
      [boy, 0],
      [boy, boy],
      [0, boy]
    ],
    metin: [''],
    kaynaklar: []
  });
  const liste = [kare('küçük', [1530], 10), kare('büyük', [1530, 1700], 20)];
  expect(adsizYerBul(1530, [5, 5], liste)?.ad).toBe('küçük');
  expect(adsizYerBul(1530, [15, 5], liste)?.ad).toBe('büyük');
  expect(adsizYerBul(1700, [5, 5], liste)?.ad).toBe('büyük');
  expect(adsizYerBul(1815, [5, 5], liste)).toBeUndefined();
});

it('listedeki her kabartma karosunun dosyası var', () => {
  const eksik = Object.entries(veri('kabartma/liste.json') as Record<string, number[]>).flatMap(([boy, siralar]) => {
    const en = 8 << Number(boy);
    return siralar.map((s) => `${boy}/${s % en}_${Math.floor(s / en)}`).filter((ad) => !existsSync(`public/veri/kabartma/${ad}.webp`));
  });
  expect(eksik).toEqual([]);
});

it('kıyı çizgileri dolu ve dünya üzerinde', () => {
  const kiyi = veri('kiyi.json') as number[][];
  expect(kiyi.length).toBeGreaterThan(500);
  expect(kiyi.every((c) => c[0] === 1 && c.length > 4 && c.slice(1).every((s, i) => Math.abs(s) <= (i % 2 ? 9000 : 18000)))).toBe(true);
});
