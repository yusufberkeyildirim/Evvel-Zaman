// "Buradan devam et" düğmelerinin yalnızca var olan sayfalara ve verideki ilişkilere gittiğini dener.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ayniYerleriBul } from '../src/model/ayniYer';
import { donemler, savasBul, savasinYili, savasListesi, ulkeYazilari, ulkeYazisiBul } from '../src/model/depo';
import { savastanDevam, ulkedenDevam, type Devam } from '../src/model/devam';

/** Bir köşesi verilen, onda bir derece ölçeğinde dikdörtgen ülke. */
const kutu = (ad: string, bati: number, dogu: number) => ({
  ad,
  h: [[[bati, 0, dogu, 0, dogu, 10, bati, 10].map((d) => d * 10)]]
});

describe('aynı topraklar', () => {
  const bul = (eski: ReturnType<typeof kutu>[], yeni: ReturnType<typeof kutu>[], konum: [number, number] = [5, 5]) =>
    ayniYerleriBul(
      [{ yil: 1000, ad: 'A', konum }, ...yeni.map((u) => ({ yil: 1300, ad: u.ad, konum: [5, 5] as [number, number] }))],
      new Map([
        [1000, eski],
        [1300, yeni]
      ])
    )['1000/A'];

  it('toprakların yarısından çoğu ortaksa eşleşir', () => {
    expect(bul([kutu('A', 0, 10)], [kutu('B', 0, 8)])).toEqual([1300, 'B']);
    expect(bul([kutu('A', 0, 10)], [kutu('B', 4, 6)])).toBeUndefined();
  });
  it('adı aynı olsa da yeri başkaysa eşleşmez', () => {
    expect(bul([kutu('A', 0, 10)], [kutu('A', 40, 50)])).toBeUndefined();
    expect(bul([kutu('A', 0, 10)], [kutu('A', 0, 4)])).toEqual([1300, 'A']);
  });
  it('yazının konumu üçüncü bir ülkedeyse eşleşmez', () => {
    expect(bul([kutu('A', 0, 10)], [kutu('B', 0, 8), kutu('C', 8, 10)], [9, 5])).toBeUndefined();
  });
});

describe('gerçek yazılar', () => {
  const varMi = (yil: number, d: Devam) =>
    d.tur === 'donem' || (d.tur === 'ulke' ? !!ulkeYazisiBul(d.yil, d.ad) : !!savasBul(savasinYili(d.id) ?? yil, d.id));

  it('her ülkenin sonunda bir ile üç arası düğme var, hepsi bir sayfaya gidiyor', () => {
    for (const { yil, ad } of ulkeYazilari) {
      const harita = JSON.parse(readFileSync(`public/veri/${yil}.json`, 'utf8')).ulke as { ad: string; k: number[] }[];
      const komsular = harita.filter((u) => u.ad === ad).flatMap((u) => u.k.map((i) => harita[i].ad));
      const liste = ulkedenDevam(yil, ad, komsular);
      expect(liste.length, ad).toBeGreaterThan(0);
      expect(liste.length, ad).toBeLessThanOrEqual(3);
      expect(liste.filter((d) => !varMi(yil, d) || (d.tur === 'ulke' && d.yil === yil && d.ad === ad))).toEqual([]);
    }
  });

  it('her savaşın sonunda bir ile üç arası düğme var, savaşın kendisi yok', () => {
    for (const { yil, savaslar } of donemler)
      for (const savas of savaslar) {
        const liste = savastanDevam(yil, savas, null);
        expect(liste.length, savas.ad).toBeGreaterThan(0);
        expect(liste.length, savas.ad).toBeLessThanOrEqual(3);
        expect(liste.filter((d) => !varMi(yil, d) || d.ad === savas.ad)).toEqual([]);
      }
  });

  it('savaş hangi ülkeden açıldıysa ilk düğme odur', () => {
    const { yil, savas } = donemler
      .flatMap((d) => d.savaslar.map((savas) => ({ yil: d.yil, savas })))
      .find(({ yil, savas }) => savas.devletler.filter((ad) => ulkeYazisiBul(yil, ad)).length > 1)!;
    const ikinci = savas.devletler.filter((ad) => ulkeYazisiBul(yil, ad))[1];
    expect(savastanDevam(yil, savas, ikinci)[0].ad).toBe(ikinci);
  });

  it('savaştan savaşa geçen okur, ülkenin bütün savaşlarını dolaşır', () => {
    const [yil, ulke] = [1530, 'Osmanlı İmparatorluğu'];
    const butun = savasListesi(yil, ulke);
    const gezilen = new Set<string>();
    let savas = butun[0];
    for (let i = 0; i < butun.length; i++) {
      gezilen.add(savas.id);
      const sonraki = savastanDevam(yil, savas, ulke).find((d) => d.tur === 'savas')!;
      savas = butun.find((s) => s.ad === sonraki.ad)!;
    }
    expect(gezilen.size).toBe(butun.length);
  });

  it('Japonya’nın sayfası, işgal ettiği topraklar yüzünden Çin’e göndermez', () => {
    expect(ulkedenDevam(1938, 'Japon İmparatorluğu', []).map((d) => d.ad)).not.toContain('Çin');
  });

  it('gösterecek ilişki yoksa dönem sayfasına gider', () => {
    expect(ulkedenDevam(1300, 'Yazısı olmayan bir yer', [])).toEqual([{ tur: 'donem', soz: 'Dönem bilgisi', ad: '1300' }]);
  });
});
