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
  /** true ise söz yarımken sayılmaz: "vietnam" yazan Güney Vietnam'ı aramıyordur. */
  tam?: boolean;
}

export type Sonuc =
  /** yillar: ülkenin açılabileceği yıllar, seçilince açılacak olan önde. yazili: o yılın yazısı var mı? */
  | { tur: 'ulke'; ad: string; yillar: number[]; yazili: boolean; ilgili: boolean }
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

const sadeAdlar = new Map<string, string>();
/** Sitedeki adların sade hâli. Her tuşta yüzlercesi gerektiği için bir kez bulunup saklanır. */
function sadeAd(ad: string): string {
  let sade = sadeAdlar.get(ad);
  if (sade === undefined) sadeAdlar.set(ad, (sade = sadelestir(ad)));
  return sade;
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
const yazililar = new Set(ulkeYazilari.map((u) => `${u.yil} ${u.ad}`));

/** Küçük sayı daha iyi: tam ad, başta tam sözcük, adın başı, bir sözcüğün başı, sözcüğün içi. Geçmiyorsa -1. */
function uyum(ad: string, aranan: string): number {
  const sade = sadeAd(ad);
  if (sade === aranan) return 0;
  if (sade.startsWith(`${aranan} `)) return 1;
  if (sade.startsWith(aranan)) return 2;
  if (sade.includes(` ${aranan}`)) return 3;
  return sade.includes(aranan) ? 4 : -1;
}

/** "kanuni", "kanu" ve "kanuni sultan süleyman" aynı eş adı bulur. */
function esAdMi({ soz, tam }: EsAd, aranan: string): boolean {
  const sade = sadeAd(soz);
  return sade === aranan || aranan.startsWith(`${sade} `) || (!tam && aranan.length > 2 && sade.startsWith(aranan));
}

/** Bir aramada bakılacak adlar ve bulunan adın sonuç satırı. */
function dizinKur(acikYil: number, haritadakiler: string[]) {
  const ulkeler = new Map<string, number[]>(haritadakiler.map((ad) => [ad, [acikYil]]));
  for (const { ad, yil } of ulkeYazilari) {
    const yillar = ulkeler.get(ad) ?? [];
    if (!yillar.includes(yil)) ulkeler.set(ad, [...yillar, yil]);
  }
  const ulke = (ad: string, ilgili = false, yil = acikYil): Sonuc => {
    const yillar = [...ulkeler.get(ad)!].sort((a, b) => Math.abs(a - yil) - Math.abs(b - yil));
    return { tur: 'ulke', ad, yillar, yazili: yazililar.has(`${yillar[0]} ${ad}`), ilgili };
  };
  const savas = (ad: string, ilgili = false): Sonuc => ({ tur: 'savas', ad, ...savaslar.get(ad)!, ilgili });
  const kita = (ad: string): Sonuc => ({ tur: 'kita', ad, ilgili: false });
  const esAd = ({ hedef, ilgili, yil }: EsAd): Sonuc[] =>
    ulkeler.has(hedef) ? [ulke(hedef, ilgili, yil)] : savaslar.has(hedef) ? [savas(hedef, ilgili)] : [];

  const uzak = (s: Sonuc) => Number(s.tur === 'ulke' && s.yillar[0] !== acikYil);
  const yazisiz = (s: Sonuc) => Number(s.tur === 'ulke' && !s.yazili);
  /** Küçük puan önde. Eşitlikte açık yılın ülkesi, sonra yazısı olan, sonra kısa ad. */
  const sirala = (a: Puanli, b: Puanli) =>
    a.puan - b.puan || uzak(a.sonuc) - uzak(b.sonuc) || yazisiz(a.sonuc) - yazisiz(b.sonuc) || a.sonuc.ad.length - b.sonuc.ad.length;
  return { ulkeler, ulke, savas, kita, esAd, sirala };
}
type Puanli = { puan: number; sonuc: Sonuc };

const herAdBirKez = (liste: Sonuc[]) => liste.filter((s, i) => liste.findIndex((o) => o.ad === s.ad) === i);

/** Yazısı olan bütün ülkelerde, açık haritadaki ülkelerde, savaşlarda ve kıtalarda arar. */
export function dizindeAra(sorgu: string, acikYil: number, haritadakiler: string[], kitalar: string[]): Sonuc[] {
  const aranan = sadelestir(sorgu);
  if (!aranan) return [];

  const { ulkeler, ulke, savas, kita, esAd, sirala } = dizinKur(acikYil, haritadakiler);
  const sec = (adlar: Iterable<string>, yap: (ad: string) => Sonuc, enCok: number) =>
    [...adlar]
      .map((ad) => ({ puan: uyum(ad, aranan), ad }))
      .filter(({ puan }) => puan >= 0)
      .map(({ puan, ad }) => ({ puan, sonuc: yap(ad) }))
      .sort(sirala)
      .slice(0, enCok);
  const adiGecenler = [...sec(ulkeler.keys(), (ad) => ulke(ad), 5), ...sec(savaslar.keys(), (ad) => savas(ad), 4), ...sec(kitalar, kita, 2)]
    .sort((a, b) => a.puan - b.puan)
    .map(({ sonuc }) => sonuc);

  const esler = esAdlar.filter((e) => esAdMi(e, aranan)).flatMap(esAd);
  // Aynı şeyin öteki adı en üstte, yalnız ilgili olanlar en altta. İkisi de listede bir kez görünür.
  return herAdBirKez([...esler.filter((s) => !s.ilgili), ...adiGecenler, ...esler.filter((s) => s.ilgili)]).slice(0, 8);
}

// ---------- Arama boş dönünce: "Şunu mu arıyordun?" ----------

/** Bir ülkeyi ya da savaşı ötekinden ayırmayan sözler. Yanlarındaki ad başka bir sözle kayıtlı olabilir. */
const DEVLET_SOZU =
  /^(devlet(i|leri)?|cumhuriyet(i|leri)?|imparatorlu(k|gu)|(kral|sultan|han|bey|emir|prens|knez|duka|car|kagan)li(k|gi|klari)|halifeli(k|gi)|hanedan(i|ligi)?)$/;
const SAVAS_SOZU = /^(savas(i|lari)?|harbi|muharebe(si|leri)|meydan|kusatma(si|lari)|fethi|harekati|cikarmasi|sefer(i|leri))$/;
/** Tek başına kalınca hiçbir yeri göstermeyen sözler. */
const YON_SOZU = /^(kuzey|guney|dogu|bati|orta|buyuk|kucuk|yeni|eski|birinci|ikinci|birlesik|kutsal|halk|ic)$/;

/** Sözcüğün eksiz hâlleri de aynı sayılır: "romalılar" için romalılar, romalı ve roma. */
function kokler(sozcuk: string): string[] {
  return [sozcuk, sozcuk.replace(/l[ae]ri?$/, ''), sozcuk.replace(/l[iu]l[ae]r$/, '')].filter((kok) => kok === sozcuk || kok.length > 2);
}
const ayniKok = (a: string, b: string) => kokler(a).some((kok) => kokler(b).includes(kok));

const toprakMi = (sozcuk: string) => sozcuk.startsWith('toprak');

/** Genel sözler atılınca geriye kalan sözcükler. "İstanbul’un" da "istanbul" sayılır. */
const ozSozcukler = (ad: string) =>
  sadeAd(ad.replace(/[’'`]\p{L}+/gu, ''))
    .split(' ')
    .filter((s) => !DEVLET_SOZU.test(s) && !SAVAS_SOZU.test(s));

/** "osmanlı sultanlığı" ve "selçuklular" gibi: ad doğru ama yanındaki söz ya da eki sitedekinden başka. */
function genelSozsuzAra(sorgu: string, dizin: ReturnType<typeof dizinKur>): Puanli[] {
  const aranan = ozSozcukler(sorgu);
  if (aranan.join('').length < 3 || aranan.every((s) => YON_SOZU.test(s))) return [];
  const sozler = sadelestir(sorgu).split(' ');
  const uygunlar = (adlar: Iterable<string>, yap: (ad: string) => Sonuc): Puanli[] =>
    [...adlar].flatMap((ad) => {
      const oz = ozSozcukler(ad);
      if (oz.some(toprakMi) && !aranan.some(toprakMi)) return []; // "fransız krallığı" Fransız Güney Toprakları değildir
      const bas = oz.findIndex((_, i) => aranan.every((s, j) => oz[i + j] !== undefined && ayniKok(s, oz[i + j])));
      return bas < 0 ? [] : [{ puan: Number(oz.length > aranan.length), sonuc: yap(ad) }];
    });
  // "iranlılar" yazan İran Savaşı'nı değil İran'ı arar, savaşa ancak ülke yoksa bakılır
  const ulkeler = sozler.some((s) => SAVAS_SOZU.test(s)) ? [] : uygunlar(dizin.ulkeler.keys(), (ad) => dizin.ulke(ad));
  const savasaBak = !ulkeler.length && !sozler.some((s) => DEVLET_SOZU.test(s));
  const bulunan = savasaBak ? uygunlar(savaslar.keys(), (ad) => dizin.savas(ad)) : ulkeler;
  // "roma cumhuriyeti" yazana Kutsal Roma İmparatorluğu sorulmaz
  const enIyi = Math.min(...bulunan.map((b) => b.puan));
  return bulunan.filter((b) => b.puan === enIyi);
}

/** Hatalı sözcük en az bu kadar harfli olmalı. Beş harfte bir harfi değiştirmek Konya'yı Kenya yapar. */
const EN_AZ_HARF = 5;
const DEGISEN_HARFTE_EN_AZ = 6;
/** Bundan kısa sorgu yarım bir sözcükle karşılaştırılmaz: "paris" Pakistan'ın başına benzer. */
const YARIM_SOZCUKTE_EN_AZ = 6;
const EN_COK_ONERI = 5;

/** Yazılan sözcükte tek bir harf mi eksik, fazla, yanlış ya da yanındakiyle yer değiştirmiş? İlk harf doğru olmalı. */
function tekHataMi(yazilan: string, dogru: string): boolean {
  if (yazilan.length < EN_AZ_HARF || yazilan[0] !== dogru[0]) return false;
  let i = 1;
  while (i < yazilan.length && yazilan[i] === dogru[i]) i++;
  if (yazilan.length === dogru.length + 1) return yazilan.slice(i + 1) === dogru.slice(i);
  if (yazilan.length + 1 === dogru.length) return yazilan.slice(i) === dogru.slice(i + 1);
  if (yazilan.length !== dogru.length) return false;
  if (yazilan.slice(i + 1) === dogru.slice(i + 1)) return yazilan.length >= DEGISEN_HARFTE_EN_AZ;
  return yazilan[i] === dogru[i + 1] && yazilan[i + 1] === dogru[i] && yazilan.slice(i + 2) === dogru.slice(i + 2);
}

/** Bütün sorguda tek hatayla uyuyorsa 0, son sözcüğü yarım kalmış gibi uyuyorsa 1, uymuyorsa -1. */
function hataliUyum(ad: string, aranan: string): number {
  const sozcukler = sadeAd(ad).split(' ');
  const yazilanlar = aranan.split(' ');
  const son = yazilanlar.length - 1;
  const yarimlar = (sozcuk: string, boy: number) => [boy - 1, boy, boy + 1].filter((n) => n < sozcuk.length).map((n) => sozcuk.slice(0, n));
  const uyar = (bas: number, yarim: boolean) => {
    let hata = 0;
    return yazilanlar.every((yazilan, j) => {
      const dogru = sozcukler[bas + j];
      if (dogru === undefined) return false;
      if (yazilan === dogru || (yarim && j === son && dogru.startsWith(yazilan))) return true;
      hata++;
      const adaylar = yarim && j === son ? yarimlar(dogru, yazilan.length) : [dogru];
      return hata === 1 && adaylar.some((aday) => tekHataMi(yazilan, aday));
    });
  };
  if (sozcukler.some((_, bas) => uyar(bas, false))) return 0;
  return aranan.length >= YARIM_SOZCUKTE_EN_AZ && sozcukler.some((_, bas) => uyar(bas, true)) ? 1 : -1;
}

/** Arama boş dönünce sorulacak benzer adlar. Harita inmeden çağrılmamalı, yoksa oradaki doğru ad bilinmez. */
export function benzerleriBul(sorgu: string, acikYil: number, haritadakiler: string[], kitalar: string[]): Sonuc[] {
  const aranan = sadelestir(sorgu);
  if (!aranan) return [];
  const dizin = dizinKur(acikYil, haritadakiler);
  const hatalilar = (adlar: Iterable<string>, yap: (ad: string) => Sonuc): Puanli[] =>
    [...adlar]
      .map((ad) => ({ puan: hataliUyum(ad, aranan), ad }))
      .filter(({ puan }) => puan >= 0)
      .map(({ puan, ad }) => ({ puan, sonuc: yap(ad) }));

  let bulunan = genelSozsuzAra(sorgu, dizin);
  if (!bulunan.length)
    bulunan = [
      ...hatalilar(dizin.ulkeler.keys(), (ad) => dizin.ulke(ad)),
      ...hatalilar(savaslar.keys(), (ad) => dizin.savas(ad)),
      ...hatalilar(kitalar, dizin.kita),
      ...esAdlar // yarım kalmış eş ad sayılmaz: "napoli" Napolyon değildir
        .filter((e) => sadeAd(e.soz).split(' ').length === aranan.split(' ').length && hataliUyum(e.soz, aranan) === 0)
        .flatMap(dizin.esAd)
        .map((sonuc) => ({ puan: 0, sonuc }))
    ];
  return herAdBirKez(bulunan.sort(dizin.sirala).map(({ sonuc }) => sonuc)).slice(0, EN_COK_ONERI);
}
