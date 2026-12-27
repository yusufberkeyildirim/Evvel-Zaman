// İçerik deposu: src/icerik klasöründeki bütün JSON dosyalarını okur.
// Klasöre yeni bir dosya koyman yeterli, burada bir şey değiştirmen gerekmez.
import type { AdsizYer, Donem, Gorsel, HaritaYeri, Konum, Savas, UlkeYazisi } from './turler';
import { icinde } from '../kure/geometri';
import adsizYerListesi from '../icerik/adsizYerler.json';
import yerler from '../icerik/yerler.json';
import gorselListesi from '../icerik/gorseller.json';

const donemDosyalari = import.meta.glob<Donem>('../icerik/donemler/*.json', { eager: true, import: 'default' });
const ulkeDosyalari = import.meta.glob<UlkeYazisi>('../icerik/ulkeler/*.json', { eager: true, import: 'default' });

/** Dönemler, eskiden yeniye sıralı. */
export const donemler: Donem[] = Object.values(donemDosyalari).sort((a, b) => a.yil - b.yil);
export const ulkeYazilari: UlkeYazisi[] = Object.values(ulkeDosyalari);
export const YILLAR: number[] = donemler.map((d) => d.yil);
/** Listedeki son yıl günümüzdür. */
export const BUGUN: number = YILLAR[YILLAR.length - 1];

export const tarihiYerler = yerler as unknown as { sehirler: HaritaYeri[]; bolgeler: HaritaYeri[] };

export const gorseller = gorselListesi as Gorsel[];

export const adsizYerler = adsizYerListesi as unknown as AdsizYer[];

/** Haritada devleti olmayan noktanın o yılki yazısı. Bölgeler çakışırsa listede önce gelen seçilir. */
export function adsizYerBul(yil: number, [lon, lat]: Konum, liste = adsizYerler): AdsizYer | undefined {
  return liste.find((y) => y.yillar.includes(yil) && icinde(y.sinir.flat(), lon, lat));
}

/** Ülke verilmezse dönemin resmi, verilirse o ülkenin o yıldaki resmi. */
export function gorselBul(yil: number, ulke: string | null): Gorsel | undefined {
  return gorseller.find((g) => g.yil === yil && (g.ulke ?? null) === ulke);
}

export function donemBul(yil: number): Donem {
  const donem = donemler.find((d) => d.yil === yil);
  if (!donem) throw new Error(`${yil} yılı için dönem dosyası yok`);
  return donem;
}

export function ulkeYazisiBul(yil: number, ad: string | null): UlkeYazisi | undefined {
  return ulkeYazilari.find((u) => u.yil === yil && u.ad === ad);
}

export function savasBul(yil: number, id: string | null): Savas | undefined {
  return donemBul(yil).savaslar.find((s) => s.id === id);
}

/** Savaşın hangi dönemin dosyasında olduğu. */
export function savasinYili(id: string): number | undefined {
  return donemler.find((d) => d.savaslar.some((s) => s.id === id))?.yil;
}

/** Ülke verilmezse dönemin genel listesi, verilirse o ülkenin savaşları. */
export function savasListesi(yil: number, ulke: string | null): Savas[] {
  const savaslar = donemBul(yil).savaslar;
  if (!ulke) return savaslar.filter((s) => !s.yalnizUlkede);
  const kendi = savaslar.filter((s) => s.devletler.includes(ulke));
  // Bugünkü ülkenin sayfası, eski dönem dosyalarındaki yakın tarihli savaşlarını da gösterir
  const eski = yil === BUGUN ? donemler.flatMap((d) => d.savaslar).filter((s) => s.bugunkuDevletler?.includes(ulke)) : [];
  return [...kendi, ...eski];
}
