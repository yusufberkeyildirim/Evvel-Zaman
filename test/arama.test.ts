// Aramanın doğru yeri bulduğunu ve eş adların sitede karşılığı olduğunu dener.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { benzerleriBul, dizindeAra, esAdlar, sadelestir } from '../src/model/aramaDizini';
import { BUGUN, donemler, ulkeYazilari, YILLAR } from '../src/model/depo';

const haritadakiler = (yil: number): string[] => {
  const harita = JSON.parse(readFileSync(`public/veri/${yil}.json`, 'utf8')) as { ulke: { ad: string }[] };
  return [...new Set(harita.ulke.map((u) => u.ad))];
};
const ara = (sorgu: string, yil = BUGUN) => dizindeAra(sorgu, yil, haritadakiler(yil), ['Avrupa', 'Asya', 'Afrika']);
const adlar = (sorgu: string, yil = BUGUN) => ara(sorgu, yil).map((s) => s.ad);
/** Ekrandaki gibi: önce arama, o boşsa öneri. */
const oner = (sorgu: string, yil = BUGUN) =>
  ara(sorgu, yil).length ? [] : benzerleriBul(sorgu, yil, haritadakiler(yil), ['Avrupa', 'Asya', 'Afrika']);
const onerilenler = (sorgu: string, yil = BUGUN) => oner(sorgu, yil).map((s) => s.ad);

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

describe('yazısı olmayan ülke', () => {
  const yaziVar = (yil: number, ad: string) => ulkeYazilari.some((u) => u.yil === yil && u.ad === ad);

  it('açılacak yılda yazısı olup olmadığı bilinir', () => {
    for (const yil of [BUGUN, 1530])
      for (const sorgu of ['kor', 'iran', 'roman', 'osmanlı', 'kon', 'fransa'])
        for (const s of ara(sorgu, yil)) if (s.tur === 'ulke') expect(s.yazili, `${s.ad} ${s.yillar[0]}`).toBe(yaziVar(s.yillar[0], s.ad));
  });

  it('eşitlikte yazısı olan öne geçer, açık yılın önceliği bozulmaz', () => {
    const bul = (sorgu: string) => dizindeAra(sorgu, 1914, ['Fran', 'Fransa', 'Fransız Gine'], []).map((s) => s.ad);
    expect(bul('fra')[0]).toBe('Fransa');
    expect(bul('fran')[0]).toBe('Fran'); // tam ad her zaman önde
    expect(dizindeAra('kart', 2026, ['Kartalya Devleti'], []).map((s) => s.ad)[0]).toBe('Kartalya Devleti'); // yazısız ama açık yılda
  });
});

describe('yazım hatası', () => {
  it.each([
    ['osmnalı', 'Osmanlı İmparatorluğu'],
    ['osmalı', 'Osmanlı İmparatorluğu'],
    ['osmannlı', 'Osmanlı İmparatorluğu'],
    ['inglitere', 'İngiltere'],
    ['ingiltre', 'Birleşik Krallık'],
    ['türkye', 'Türkiye'],
    ['tükiye', 'Türkiye'],
    ['almnya', 'Almanya'],
    ['almaya', 'Almanya'],
    ['fransya', 'Fransa'],
    ['farnsa', 'Fransa'],
    ['amerka', 'Amerika Birleşik Devletleri'],
    ['japonnya', 'Japonya'],
    ['yunansitan', 'Yunanistan'],
    ['hindisdan', 'Hindistan'],
    ['potekiz', 'Portekiz'],
    ['ispnaya', 'İspanya'],
    ['bizanz', 'Bizans İmparatorluğu'],
    ['selcuglu', 'Anadolu Selçuklu Devleti'],
    ['malazgrit', 'Malazgirt Savaşı'],
    ['çanakale', 'Çanakkale Savaşı'],
    ['istambul', 'İstanbul’un Fethi'],
    ['sovyed', 'Sovyetler Birliği'],
    ['avrpa', 'Avrupa'],
    ['prosya', 'Prusya'] // altı harfte değişen harf sayılır
  ])('%s: %s', (sorgu, ad) => {
    expect(ara(sorgu)).toEqual([]);
    expect(onerilenler(sorgu)).toContain(ad);
  });

  // Beş harfte değişen harf sayılmaz, yoksa "konya" Kenya'ya, "mohaş" gibi yazılanlar da başka adlara gider.
  it('kısa sözcükte değişen harf için öneri yok', () => expect(onerilenler('mohaş')).toEqual([]));

  it('eş adın yılı ve "ilgili" sözü korunur', () => {
    const [kanuni] = oner('kanunni');
    expect(kanuni).toMatchObject({ ad: 'Osmanlı İmparatorluğu', ilgili: true });
    expect(kanuni.tur === 'ulke' && kanuni.yillar[0]).toBe(1530);
  });

  it('doğru yazılmış ama sitede olmayan ad başka yere götürmez', () => {
    for (const sorgu of ['konya', 'bursa', 'timur', 'lidya', 'sivas', 'paris', 'malta', 'napoli', 'qwerty', 'irka', 'osmnalı imparatrluğu'])
      expect(onerilenler(sorgu), sorgu).toEqual([]);
  });

  it('bir harfle ayrılan gerçek adlar kendisini verir', () => {
    for (const [sorgu, ad] of [
      ['irak', 'Irak'],
      ['iran', 'İran'],
      ['rusya', 'Rusya'],
      ['prusya', 'Prusya'],
      ['izlanda', 'İzlanda']
    ]) {
      expect(adlar(sorgu)[0]).toBe(ad);
      expect(oner(sorgu)).toEqual([]);
    }
  });

  it('en çok beş öneri verir, her ad bir kez geçer', () => {
    for (const sorgu of ['japonnya', 'farnsa', 'hindisdan']) {
      const liste = onerilenler(sorgu);
      expect(liste.length).toBeLessThanOrEqual(5);
      expect(new Set(liste).size).toBe(liste.length);
    }
  });

  // Bugün'de bulunmayan eski devlet ve halk adları doğru yazılınca. Sayı artarsa eşikler sıkılaştırılmalı.
  it('gerçek adlarda yanlış öneri azdır', () => {
    const bugunku = haritadakiler(BUGUN);
    const eski = new Set(YILLAR.flatMap(haritadakiler).map(sadelestir));
    const bulunmayan = [...eski].filter((ad) => !dizindeAra(ad, BUGUN, bugunku, []).length);
    const yanlis = bulunmayan.filter((ad) => benzerleriBul(ad, BUGUN, bugunku, []).length);
    expect(bulunmayan.length).toBeGreaterThan(500);
    expect(yanlis.length / bulunmayan.length, yanlis.join(', ')).toBeLessThan(0.05);
  });
});

describe('genel sözcükler ve çoğul eki', () => {
  it.each([
    ['osmanlı sultanlığı', 'Osmanlı İmparatorluğu'],
    ['selçuklular', 'Anadolu Selçuklu Devleti'],
    ['romalılar', 'Roma İmparatorluğu'],
    ['bizanslılar', 'Bizans İmparatorluğu'],
    ['ruslar', 'Rus İmparatorluğu'],
    ['gazneli devleti', 'Gazneliler'],
    ['memlük sultanlığı', 'Memlûkler'],
    ['ispanya krallığı', 'İspanya'],
    ['mohaç meydan muharebesi', 'Mohaç Savaşı'],
    ['istanbul kuşatması', 'İstanbul’un Fethi'],
    ['kore harbi', 'Kore Savaşı'],
    ['viyana savaşı', 'Birinci Viyana Kuşatması']
  ])('%s: %s', (sorgu, ad) => {
    expect(ara(sorgu)).toEqual([]);
    expect(onerilenler(sorgu)).toContain(ad);
  });

  it('adın kendisi varsa içinde geçtiği öteki adlar gelmez', () => {
    expect(onerilenler('roma cumhuriyeti')).toEqual(['Roma İmparatorluğu']);
  });

  it('devleti arayan, adı ona benzeyen topraklara gitmez', () => {
    for (const sorgu of ['fransız krallığı', 'fransız cumhuriyeti', 'ingiliz imparatorluğu']) expect(onerilenler(sorgu), sorgu).toEqual([]);
  });

  it('halk adı savaştan önce ülkeyi verir', () => {
    for (const [sorgu, ad] of [
      ['iranlılar', 'İran'],
      ['koreliler', 'Kore']
    ]) {
      expect(oner(sorgu)[0], sorgu).toMatchObject({ tur: 'ulke' });
      expect(onerilenler(sorgu)[0]).toContain(ad);
    }
  });

  it('devlet sözü savaşa, savaş sözü ülkeye götürmez', () => {
    expect(oner('mohaç krallığı')).toEqual([]);
    expect(oner('osmanlı savaşı')).toEqual([]);
  });

  it('geriye ayırt edici bir söz kalmıyorsa öneri yok', () => {
    for (const sorgu of [
      'cumhuriyetleri',
      'büyük krallığı',
      'kuzey sultanlığı',
      'yeni devleti',
      'ak devleti',
      'sırp krallığı',
      'büyük selçuklu devleti'
    ])
      expect(onerilenler(sorgu), sorgu).toEqual([]);
  });

  it('kesin aynı olan devlet soru sorulmadan bulunur', () => {
    for (const [sorgu, ad] of [
      ['osmanlı devleti', 'Osmanlı İmparatorluğu'],
      ['osmanlılar', 'Osmanlı İmparatorluğu'],
      ['türkiye cumhuriyeti', 'Türkiye'],
      ['safevi devleti', 'Safevîler'],
      ['kore cumhuriyeti', 'Güney Kore'],
      ['vietnam cumhuriyeti', 'Güney Vietnam'],
      ['çin cumhuriyeti', 'Çin Cumhuriyeti']
    ])
      expect(adlar(sorgu)[0], sorgu).toBe(ad);
  });

  it('"tam" eş ad yarım yazılınca ülkenin kendi adını geriye itmez', () => {
    expect(adlar('vietnam')[0]).toBe('Vietnam');
    expect(adlar('kore', 1700)[0]).toBe('Kore');
    expect(adlar('tur', 1530)[0]).toBe('Turfan Hanlığı');
  });
});
