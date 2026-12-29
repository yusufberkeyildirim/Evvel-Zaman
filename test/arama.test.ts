// Aramanın doğru yeri bulduğunu ve eş adların sitede karşılığı olduğunu dener.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dizindeAra, esAdlar, sadelestir } from '../src/model/aramaDizini';
import { BUGUN, donemler, ulkeYazilari } from '../src/model/depo';

const haritadakiler = (yil: number): string[] => {
  const harita = JSON.parse(readFileSync(`public/veri/${yil}.json`, 'utf8')) as { ulke: { ad: string }[] };
  return [...new Set(harita.ulke.map((u) => u.ad))];
};
const ara = (sorgu: string, yil = BUGUN) => dizindeAra(sorgu, yil, haritadakiler(yil), ['Avrupa', 'Asya', 'Afrika']);
const adlar = (sorgu: string, yil = BUGUN) => ara(sorgu, yil).map((s) => s.ad);

it('harfler sadeleşir', () => {
  expect(sadelestir('İstanbul’un Fethi')).toBe('istanbulun fethi');
  expect(sadelestir('ISTANBULUN FETHI')).toBe('istanbulun fethi');
  expect(sadelestir('Kıbrıs Harekâtı')).toBe('kibris harekati');
  expect(sadelestir('Rusya–Ukrayna Savaşı')).toBe('rusya ukrayna savasi');
});

describe('ülke araması', () => {
  it('Türkçe harfsiz ve büyük harfle yazılanı bulur', () => {
    for (const sorgu of ['osmanli', 'OSMANLI', 'Osmanlı', 'osmanlı imp']) expect(adlar(sorgu)[0], sorgu).toBe('Osmanlı İmparatorluğu');
    expect(adlar('turkiye')[0]).toBe('Türkiye');
  });

  it('başka dönemlerin ülkesini, açık yıla en yakın yılı önde verir', () => {
    const [bugunden] = ara('osmanlı');
    const [eskiden] = ara('osmanlı', 1530);
    expect(bugunden.tur === 'ulke' && bugunden.yillar.slice(0, 2)).toEqual([1914, 1815]);
    expect(eskiden.tur === 'ulke' && eskiden.yillar[0]).toBe(1530);
  });

  it('her ülke tek satırdır, tam sözcük önde gelir', () => {
    expect(adlar('fransa').filter((ad) => ad === 'Fransa')).toHaveLength(1);
    const roma = adlar('roma');
    expect(roma.indexOf('Roma İmparatorluğu')).toBeLessThan(roma.indexOf('Romanya'));
    expect(ara('afrika')[0]).toMatchObject({ tur: 'kita', ad: 'Afrika' });
  });

  it('yazısı olan her ülke adıyla bulunur', () => {
    for (const { ad } of ulkeYazilari) expect(adlar(ad), ad).toContain(ad);
  });
});

it('iki dönemde yazılmış savaşın kaynaklı olanı bir kez çıkar', () => {
  const borodino = ara('borodino');
  expect(borodino).toHaveLength(1);
  expect(borodino[0].tur === 'savas' && borodino[0].savas.kaynaklar?.length).toBeGreaterThan(0);
});

describe('eş adlar', () => {
  it('hedefi yazısı olan bir ülke ya da bir savaştır', () => {
    const hedefler = new Set([...ulkeYazilari.map((u) => u.ad), ...donemler.flatMap((d) => d.savaslar.map((s) => s.ad))]);
    expect(esAdlar.filter((e) => !hedefler.has(e.hedef)).map((e) => `${e.soz}: ${e.hedef}`)).toEqual([]);
  });

  it('yılı yazılmışsa ülkenin o yıl yazısı var', () => {
    const yazilar = new Set(ulkeYazilari.map((u) => `${u.yil} ${u.ad}`));
    expect(esAdlar.filter((e) => e.yil !== undefined && !yazilar.has(`${e.yil} ${e.hedef}`)).map((e) => e.soz)).toEqual([]);
    const [kanuni] = ara('kanuni');
    expect(kanuni.tur === 'ulke' && kanuni.yillar[0]).toBe(1530);
  });

  it('yazılınca hedefi listede çıkar', () => {
    for (const { soz, hedef } of esAdlar) expect(adlar(soz), soz).toContain(hedef);
  });

  it('aynı şey olmayan sonuç "ilgili" diye işaretlenir', () => {
    expect(ara('abd')[0]).toMatchObject({ ad: 'Amerika Birleşik Devletleri', ilgili: false });
    expect(ara('kanuni sultan süleyman')[0]).toMatchObject({ ad: 'Osmanlı İmparatorluğu', ilgili: true });
  });
});

it('karşılığı olmayan sözde boş liste döner', () => {
  expect(ara('qwerty')).toEqual([]);
  expect(ara('  ')).toEqual([]);
  expect(ara('’')).toEqual([]);
});
