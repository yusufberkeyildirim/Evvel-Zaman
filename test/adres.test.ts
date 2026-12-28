// Paylaşılan bağlantılar kırılmasın diye her sayfanın adresi yazılıp geri okunur.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { adresOku, adresYaz, ESKI_ADLAR, sade, savasAdlari, SEKMELER } from '../src/model/adres';
import { BUGUN, donemler, ulkeYazilari, YILLAR } from '../src/model/depo';
import { GAZETE_GUNLERI } from '../src/model/gazete';

const haritadakiAdlar = (yil: number): string[] => [
  ...new Set<string>(JSON.parse(readFileSync(`public/veri/${yil}.json`, 'utf8')).ulke.map((u: { ad: string }) => u.ad))
];

it('adlar Türkçe harfsiz ve kısa çizgiyle yazılır', () => {
  expect(sade('Osmanlı İmparatorluğu')).toBe('osmanli-imparatorlugu');
  expect(sade('İstanbul’un Fethi')).toBe('istanbulun-fethi');
  expect(sade('Kongo (Léopoldville)')).toBe('kongo-leopoldville');
  expect(sade('IRAK')).toBe('irak');
});

describe.each(YILLAR)('%i haritası', (yil) => {
  it('iki ülkenin adresi aynı değil', () => {
    const adlar = haritadakiAdlar(yil).map(sade);
    expect(adlar.filter((ad, i) => !ad || adlar.indexOf(ad) !== i)).toEqual([]);
  });
});

it('bütün ülke yazıları adresinden açılır, sekmesi de korunur', () => {
  for (const { yil, ad, sekmeler } of ulkeYazilari) {
    const okunan = adresOku(adresYaz({ yil, ulke: ad }));
    expect(okunan).toEqual({ yil, ulke: sade(ad) });
    expect(haritadakiAdlar(yil).filter((a) => sade(a) === okunan.ulke)).toEqual([ad]);
    for (const sekme of Object.keys(sekmeler).filter((s) => s !== 'Özet'))
      expect(adresOku(adresYaz({ yil, ulke: ad, sekme })).sekme, `${yil} ${ad}`).toBe(sekme);
  }
});

it('bütün savaşlar adresinden açılır', () => {
  for (const { yil, savaslar } of donemler)
    for (const { id } of savaslar) expect(adresOku(adresYaz({ yil, savasId: id }))).toEqual({ yil, savasId: id });
});

it('aynı dönemdeki aynı adlı savaşlar karışmaz, ilkinin adresi değişmez', () => {
  const savas = (id: string, tarih: string) => ({ id, ad: 'Kosova Savaşı', tarih });
  expect([...savasAdlari([savas('a', '1389'), savas('b', '1448'), savas('c', '1448')])]).toEqual([
    ['kosova-savasi', 'a'],
    ['kosova-savasi-1448', 'b'],
    ['kosova-savasi-1448-2', 'c']
  ]);
});

it('dünya, dönem, gazete ve devleti olmayan yer adresinden açılır', () => {
  expect(adresYaz({ yil: BUGUN })).toBe('');
  const adresler = [
    { yil: BUGUN },
    { yil: -500 },
    { yil: 1530, sekme: 'Dönem' },
    { yil: 1530, sekme: 'Gündelik hayat' },
    { yil: BUGUN, sekme: 'Savaşlar' },
    { yil: 1530, yer: [-61.25, -3.5] as [number, number] },
    { yil: BUGUN, sekme: 'Gazete', gazeteGunu: GAZETE_GUNLERI[0] }
  ];
  for (const adres of adresler) expect(adresOku(adresYaz(adres))).toEqual(adres);
});

it('bozuk adres hata vermez', () => {
  expect(adresOku('?yil=abc')).toEqual({ yil: BUGUN });
  expect(adresOku('?yil=1532&sekme=yok&utm_source=x')).toEqual({ yil: 1530 });
  expect(adresOku('?yil=1530&savas=yok')).toEqual({ yil: 1530 });
  expect(adresOku('?yil=1530&yer=12')).toEqual({ yil: 1530 });
  expect(adresOku('?yil=1530&yer=999,5')).toEqual({ yil: 1530 });
  expect(adresOku('?gazete=1999-01-01').gazeteGunu).toBe(GAZETE_GUNLERI[GAZETE_GUNLERI.length - 1]);
  expect(adresOku('?yil=1530&ulke=Osmanlı İmparatorluğu').ulke).toBe('osmanli-imparatorlugu');
  expect(adresOku('?savas=mohac-savasi').yil).toBe(1530);
});

it('eski adlar tablosundaki her ad bugün var', () => {
  for (const [eski, yeni] of Object.entries(ESKI_ADLAR.ulke)) expect(haritadakiAdlar(Number(eski.split('/')[0])), eski).toContain(yeni);
  for (const [eski, yeni] of Object.entries(ESKI_ADLAR.savas)) {
    const donem = donemler.find((d) => d.yil === Number(eski.split('/')[0]))!;
    expect(
      donem.savaslar.map((s) => s.ad),
      eski
    ).toContain(yeni);
  }
});

it('sekmelerin adresteki adları karışmaz', () => {
  expect(new Set(SEKMELER.map(sade)).size).toBe(SEKMELER.length);
});
