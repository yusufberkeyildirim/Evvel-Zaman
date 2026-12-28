// Sayfanın sonundaki "Buradan devam et" düğmeleri. Yalnızca verideki ilişkileri söyler: ortak toprak, savaş listesi, kara komşuluğu.
import { BUGUN, savasListesi, ulkeYazisiBul } from './depo';
import type { Savas } from './turler';
import { yilAdi } from './yil';

/** Düğmenin üstünde "soz: ad" yazar. */
export type Devam = { soz: string; ad: string } & ({ tur: 'ulke'; yil: number } | { tur: 'savas'; id: string } | { tur: 'donem' });

const EN_COK = 3;
const yilda = (yil: number) => (yil === BUGUN ? 'bugün' : yilAdi(yil));

/** Kaynağı yazılmış savaş öne geçer. Bir savaş okunuyorsa ondan sonraki gelir, böylece okur iki savaş arasında dönüp durmaz. */
function savasSec(yil: number, ulke: string, haric?: Savas): Devam[] {
  const savaslar = savasListesi(yil, ulke).sort((a, b) => Number(!a.kaynaklar?.length) - Number(!b.kaynaklar?.length));
  const sira = savaslar.findIndex((s) => s.ad === haric?.ad);
  const savas = [...savaslar.slice(sira + 1), ...savaslar.slice(0, sira + 1)].find((s) => s.ad !== haric?.ad);
  return savas ? [{ tur: 'savas', soz: haric ? 'Başka bir savaş' : 'Savaş', ad: savas.ad, id: savas.id }] : [];
}

const donemeGit = (yil: number): Devam => ({ tur: 'donem', soz: 'Dönem bilgisi', ad: yilAdi(yil) });

/** komsular: ülkenin o yılki haritadaki kara komşuları, büyükten küçüğe. */
export function ulkedenDevam(yil: number, ulke: string, komsular: string[], ayniYerler = AYNI_YERLER): Devam[] {
  const ayniYer = ayniYerler[`${yil}/${ulke}`];
  const komsu = komsular.find((ad) => ulkeYazisiBul(yil, ad));
  const liste: Devam[] = [
    ...(ayniYer ? [{ tur: 'ulke' as const, soz: `Bu topraklarda ${yilda(ayniYer[0])}`, ad: ayniYer[1], yil: ayniYer[0] }] : []),
    ...savasSec(yil, ulke),
    ...(komsu ? [{ tur: 'ulke' as const, soz: 'Kara komşusu', ad: komsu, yil }] : [])
  ];
  return liste.length ? liste : [donemeGit(yil)];
}

/** Savaşın listelendiği ülkeler. onceki: savaş hangi ülkenin sayfasından açıldı? */
export function savastanDevam(yil: number, savas: Savas, onceki: string | null): Devam[] {
  const ulkeler = [...new Set(savas.devletler)].filter((ad) => ulkeYazisiBul(yil, ad));
  const ilk = ulkeler.find((ad) => ad === onceki) ?? ulkeler[0];
  if (!ilk) return [donemeGit(yil)];
  const sirali = [ilk, ...ulkeler.filter((ad) => ad !== ilk)].slice(0, EN_COK - 1);
  return [...sirali.map((ad): Devam => ({ tur: 'ulke', soz: `Ülke, ${yilda(yil)}`, ad, yil })), ...savasSec(yil, onceki ?? ilk, savas)];
}
