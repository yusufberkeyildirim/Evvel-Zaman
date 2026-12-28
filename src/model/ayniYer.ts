// Hangi iki ülke yazısı aynı toprakları anlatıyor? Bütün haritalar gerektiği için site derlenirken hesaplanır
// (vite.config.ts), ziyaretçiye yalnızca sonucu iner.
import type { Konum } from './turler';

interface Yazi {
  yil: number;
  ad: string;
  konum: Konum;
}
/** Harita dosyasındaki ülke. h: parçaları, onda bir derece olarak. */
interface Sinirlar {
  ad: string;
  h: number[][][];
}
/** "yıl/ad" → aynı toprakları anlatan, yılı en yakın yazı. */
export type AyniYer = Record<string, [yil: number, ad: string]>;

/** Haritalar bu aralıkla (derece) karelere bölünüp karşılaştırılır. */
const KARE = 0.5;
const EN = 360 / KARE;
/** Ülkenin topraklarının en az bu kadarı öteki ülkenin de içinde olmalı. */
const EN_AZ_PAY = 0.5;
/** Aynı adı taşıyan devlet çok büyümüş ya da küçülmüş olabilir, ona bu kadarı yeter. */
const AYNI_ADA_PAY = 1 / 3;

/** Konumdaki ülke. Kıyıdaki şehrin karesi denizde kalabilir, o zaman bitişik karelere bakılır. */
function konumdakiUlke(kareler: Map<number, string>, [lon, lat]: Konum): string | undefined {
  const kare = Math.floor((lat + 90) / KARE) * EN + Math.floor((lon + 180) / KARE);
  const yakin = [0, 1, -1, EN, -EN, EN + 1, EN - 1, -EN + 1, -EN - 1];
  return yakin.map((fark) => kareler.get(kare + fark)).find((ad) => ad !== undefined);
}

/** Karelerin ortasında hangi ülke var? */
function kareleriBul(ulkeler: Sinirlar[]): Map<number, string> {
  const kareler = new Map<number, string>();
  for (const { ad, h: parcalar } of ulkeler)
    for (const halkalar of parcalar)
      for (let satir = 0; satir < 180 / KARE; satir++) {
        const y = ((satir + 0.5) * KARE - 90) * 10;
        const kesisim: number[] = [];
        for (const h of halkalar)
          for (let i = 0, j = h.length - 2; i < h.length; j = i, i += 2)
            if (h[i + 1] > y !== h[j + 1] > y) kesisim.push(((h[j] - h[i]) * (y - h[i + 1])) / (h[j + 1] - h[i + 1]) + h[i]);
        kesisim.sort((a, b) => a - b);
        for (let i = 0; i + 1 < kesisim.length; i += 2) {
          const sutun = (x: number) => (x / 10 + 180) / KARE - 0.5;
          for (let s = Math.ceil(sutun(kesisim[i])); s <= sutun(kesisim[i + 1]); s++) kareler.set(satir * EN + s, ad);
        }
      }
  return kareler;
}

/**
 * Ad tek başına yetmez: 1700'de Prusya'nın adı aynıdır ama yeri 1815'tekinin küçük bir parçasıdır.
 * Bu yüzden toprakların ne kadarının ortak olduğuna bakılır. Adı farklı olanlarda yazının konumu (çoğunlukla başkent) da
 * üçüncü bir ülkede kalmamalıdır: 1938'de Japonya'nın topraklarının çoğu bugünkü Çin'dedir ama Tokyo değildir.
 */
export function ayniYerleriBul(yazilar: Yazi[], haritalar: Map<number, Sinirlar[]>): AyniYer {
  const anahtar = (yil: number, ad: string) => `${yil}/${ad}`;
  const yazili = new Set(yazilar.map((y) => anahtar(y.yil, y.ad)));
  const kareler = new Map([...haritalar].map(([yil, ulkeler]) => [yil, kareleriBul(ulkeler)]));
  const ulkeKareleri = new Map<string, number[]>();
  for (const [yil, ulkeler] of kareler)
    for (const [k, ad] of ulkeler) {
      const yer = anahtar(yil, ad);
      if (!yazili.has(yer)) continue;
      if (!ulkeKareleri.has(yer)) ulkeKareleri.set(yer, []);
      ulkeKareleri.get(yer)!.push(k);
    }
  const sonuc: AyniYer = {};
  for (const { yil, ad, konum } of yazilar) {
    const kendi = ulkeKareleri.get(anahtar(yil, ad)) ?? [];
    const alan = (k: number) => Math.cos(((Math.floor(k / EN) + 0.5) * KARE - 90) * (Math.PI / 180)); // kutba doğru kareler küçülür
    const butun = kendi.reduce((t, k) => t + alan(k), 0);
    const yakindanUzaga = [...kareler.keys()].filter((y) => y !== yil).sort((a, b) => Math.abs(a - yil) - Math.abs(b - yil));
    for (const oteki of yakindanUzaga) {
      const orada = kareler.get(oteki)!;
      const ortak = new Map<string, number>();
      for (const k of kendi) {
        const a = orada.get(k);
        if (a !== undefined) ortak.set(a, (ortak.get(a) ?? 0) + alan(k));
      }
      const konumda = konumdakiUlke(orada, konum);
      const uygun = [...ortak].find(([a, pay]) =>
        a === ad ? pay >= butun * AYNI_ADA_PAY : pay >= butun * EN_AZ_PAY && (konumda === undefined || konumda === a)
      );
      if (!uygun || !yazili.has(anahtar(oteki, uygun[0]))) continue;
      sonuc[anahtar(yil, ad)] = [oteki, uygun[0]];
      break;
    }
  }
  return sonuc;
}
