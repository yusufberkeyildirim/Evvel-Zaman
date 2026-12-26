// İçerik dosyalarındaki yanlışları yakalar: yanlış yazılmış ülke adı, eksik harita, bozuk koordinat...
// Yeni bir savaş ya da ülke yazısı ekleyince "npm test" çalıştır.
import { existsSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { donemler, tarihiYerler, ulkeYazilari, YILLAR } from '../src/model/depo';
import type { Konum } from '../src/model/turler';
import { paragraflaraAyir } from '../src/arayuz/html';
import { yilAdi } from '../src/model/yil';

const veri = (dosya: string) => JSON.parse(readFileSync(`public/veri/${dosya}`, 'utf8'));
const haritadakiAdlar = new Map(YILLAR.map((yil) => [yil, new Set<string>(veri(`${yil}.json`).ulke.map((u: { ad: string }) => u.ad))]));
const dogruMu = ([lon, lat]: Konum) => Math.abs(lon) <= 180 && Math.abs(lat) <= 90;

describe.each(donemler)('$yil dönemi', (donem) => {
  const adlar = haritadakiAdlar.get(donem.yil)!;

  it('savaşlardaki devlet adları haritada var', () => {
    const yazilan = donem.savaslar.flatMap((s) => [...s.devletler, ...s.taraflar.a.haritadakiAdlar, ...s.taraflar.b.haritadakiAdlar]);
    expect(yazilan.filter((ad) => !adlar.has(ad))).toEqual([]);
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

it('ülke yazılarının adı o yılın haritasında var', () => {
  for (const u of ulkeYazilari) expect(haritadakiAdlar.get(u.yil)?.has(u.ad), `${u.yil} ${u.ad}`).toBe(true);
});

it('tarihî yerlerin yılları ve koordinatları doğru', () => {
  for (const y of [...tarihiYerler.sehirler, ...tarihiYerler.bolgeler]) {
    expect(y.ilkYil, y.ad).toBeLessThanOrEqual(y.sonYil);
    expect(dogruMu(y.konum), y.ad).toBe(true);
  }
});

it('yıl adları', () => {
  expect([-500, 100, 1530, 2026].map(yilAdi)).toEqual(['MÖ 500', 'MS 100', '1530', 'Bugün']);
});

it('her dönemin zaman cetvelinde görünen küçük haritası var', () => {
  for (const { yil } of donemler) expect(existsSync(`public/veri/kucuk/${yil}.webp`), String(yil)).toBe(true);
});

it('uzun yazılar boş satırlardan paragraflara ayrılır', () => {
  expect(paragraflaraAyir('Birinci.\n\nİkinci.')).toEqual(['Birinci.', 'İkinci.']);
  expect(paragraflaraAyir('Tek paragraf.')).toEqual(['Tek paragraf.']);
});
