// Aramanın eşleştirme kuralları. Ekranla ilgisi yoktur, bu yüzden test/arama.test.ts ile denenebilir.
import { donemler, ulkeYazilari } from './depo';
import esAdListesi from './esAdlar.json';
import type { Savas } from './turler';

/** Arananın adda geçmeyen karşılığı: "abd" yazan Amerika Birleşik Devletleri'ni arıyordur. */
export interface EsAd {
  soz: string;
  /** Ülkenin ya da savaşın sitedeki tam adı. */
  hedef: string;
  /** true ise ikisi aynı şey değildir, sonuç "ilgili" diye gösterilir. */
  ilgili: boolean;
  /** Söz tek bir döneme aitse ülkenin o yılı açılır: "kanuni" için 1530. */
  yil?: number;
}

export type Sonuc =
  /** yillar: ülkenin açılabileceği yıllar, seçilince açılacak olan önde. */
  | { tur: 'ulke'; ad: string; yillar: number[]; ilgili: boolean }
  | { tur: 'savas'; ad: string; yil: number; savas: Savas; ilgili: boolean }
  | { tur: 'kita'; ad: string; ilgili: boolean };

export const esAdlar: EsAd[] = esAdListesi;

/** Türkçe harfi olmayan klavyeyle yazılan da bulunsun: "İstanbul’un Fethi" ve "ISTANBULUN FETHI" aynı olur. */
export function sadelestir(yazi: string): string {
  return yazi
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f’'`]/g, '')
    .replaceAll('ı', 'i')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Aynı savaş iki dönemin dosyasında da varsa kaynağı yazılmış olan kalır. */
function savaslariTopla(): Map<string, { yil: number; savas: Savas }> {
  const savaslar = new Map<string, { yil: number; savas: Savas }>();
  for (const { yil, savaslar: liste } of donemler)
    for (const savas of liste) {
      const onceki = savaslar.get(savas.ad)?.savas;
      if (!onceki || (!onceki.kaynaklar?.length && savas.kaynaklar?.length)) savaslar.set(savas.ad, { yil, savas });
    }
  return savaslar;
}
const savaslar = savaslariTopla();

/** Küçük sayı daha iyi: tam ad, başta tam sözcük, adın başı, bir sözcüğün başı, sözcüğün içi. Geçmiyorsa -1. */
function uyum(ad: string, aranan: string): number {
  const sade = sadelestir(ad);
  if (sade === aranan) return 0;
  if (sade.startsWith(`${aranan} `)) return 1;
  if (sade.startsWith(aranan)) return 2;
  if (sade.includes(` ${aranan}`)) return 3;
  return sade.includes(aranan) ? 4 : -1;
}

/** "kanuni", "kanu" ve "kanuni sultan süleyman" aynı eş adı bulur. */
function esAdMi(soz: string, aranan: string): boolean {
  const sade = sadelestir(soz);
  return sade === aranan || aranan.startsWith(`${sade} `) || (aranan.length > 2 && sade.startsWith(aranan));
}

/** Yazısı olan bütün ülkelerde, açık haritadaki ülkelerde, savaşlarda ve kıtalarda arar. */
export function dizindeAra(sorgu: string, acikYil: number, haritadakiler: string[], kitalar: string[]): Sonuc[] {
  const aranan = sadelestir(sorgu);
  if (!aranan) return [];

  const ulkeler = new Map<string, number[]>(haritadakiler.map((ad) => [ad, [acikYil]]));
  for (const { ad, yil } of ulkeYazilari) {
    const yillar = ulkeler.get(ad) ?? [];
    if (!yillar.includes(yil)) ulkeler.set(ad, [...yillar, yil]);
  }
  const ulke = (ad: string, ilgili = false, yil = acikYil): Sonuc => {
    const yillar = [...ulkeler.get(ad)!].sort((a, b) => Math.abs(a - yil) - Math.abs(b - yil));
    return { tur: 'ulke', ad, yillar, ilgili };
  };
  const savas = (ad: string, ilgili = false): Sonuc => ({ tur: 'savas', ad, ...savaslar.get(ad)!, ilgili });

  const uzak = (s: Sonuc) => Number(s.tur === 'ulke' && s.yillar[0] !== acikYil);
  const sec = (adlar: Iterable<string>, yap: (ad: string) => Sonuc, enCok: number) =>
    [...adlar]
      .map((ad) => ({ puan: uyum(ad, aranan), ad }))
      .filter(({ puan }) => puan >= 0)
      .map(({ puan, ad }) => ({ puan, sonuc: yap(ad) }))
      .sort((a, b) => a.puan - b.puan || uzak(a.sonuc) - uzak(b.sonuc) || a.sonuc.ad.length - b.sonuc.ad.length)
      .slice(0, enCok);
  const adiGecenler = [
    ...sec(ulkeler.keys(), (ad) => ulke(ad), 5),
    ...sec(savaslar.keys(), (ad) => savas(ad), 4),
    ...sec(kitalar, (ad) => ({ tur: 'kita', ad, ilgili: false }), 2)
  ]
    .sort((a, b) => a.puan - b.puan)
    .map(({ sonuc }) => sonuc);

  const esler = esAdlar
    .filter((e) => esAdMi(e.soz, aranan))
    .flatMap(({ hedef, ilgili, yil }) =>
      ulkeler.has(hedef) ? [ulke(hedef, ilgili, yil)] : savaslar.has(hedef) ? [savas(hedef, ilgili)] : []
    );
  // Aynı şeyin öteki adı en üstte, yalnız ilgili olanlar en altta. İkisi de listede bir kez görünür.
  const hepsi = [...esler.filter((s) => !s.ilgili), ...adiGecenler, ...esler.filter((s) => s.ilgili)];
  return hepsi.filter((s, i) => hepsi.findIndex((o) => o.ad === s.ad) === i).slice(0, 8);
}
