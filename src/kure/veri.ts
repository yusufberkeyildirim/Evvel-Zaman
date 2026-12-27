// Harita dosyalarını indirir ve elde tutar. Dosyalar public/veri klasöründedir.
import type { Konum } from '../model/turler';
import { icinde } from './geometri';

export const HARITA_EN = 2048;
export const HARITA_BOY = 1024;

/** Sınır çizgisi: ilk sayı çizginin türü, sonrakiler boylam ve enlem (yüzde bir derece). */
export type Cizgi = number[];
export const CIZGI = { sinir: 0, kiyi: 1, kesinDegil: 2, eskiKiyi: 3 } as const;

export interface HaritaUlkesi {
  /** Haritadaki sırası. */
  i: number;
  ad: string;
  merkez: Konum;
  /** Yarıçapı 1 olan küredeki alanı. */
  alan: number;
  /** En büyük parçasının eni ve boyu (radyan). Adının sığıp sığmadığı buna göre bulunur. */
  govde: [number, number];
  /** Merkezden en uzak noktasına açısı (radyan). */
  yaricap: number;
  renk: string;
  /** Komşularının sıra numaraları. */
  komsular: number[];
  /** Sınır çizgilerinin sıra numaraları. */
  cizgiler: number[];
  /** Parçaları (adalar gibi), onda bir derece olarak. */
  parcalar: number[][][];
  kutu: [number, number, number, number];
  /** iller.json içindeki kodu, yalnızca bugünkü haritada var. */
  ilKodu?: string;
}

export interface YilHaritasi {
  yil: number;
  ulkeler: HaritaUlkesi[];
  /** Aynı ülkeler, büyükten küçüğe. */
  buyuktenKucuge: HaritaUlkesi[];
  cizgiler: Cizgi[];
}

/** [ad, boylam, enlem, görünmeye başladığı yakınlık, ...] */
type YerAdi = [string, number, number, number];
export interface DogaVerisi {
  nehir: Cizgi[];
  nehirAd: YerAdi[];
  gol: YerAdi[];
  golH: Cizgi[][];
  bolge: [...YerAdi, string][];
  deniz: YerAdi[];
  sehir: [...YerAdi, number][];
}
export interface IlVerisi {
  cizgiler: Cizgi[];
  adlar: [string, number, number][];
}
export interface YakinPlan {
  /** Ressam hazırladıktan sonra kapatılır, belleği boşuna tutmaz. */
  resim: ImageBitmap;
  /** Kenarları saydamlaştırılmış kopya. Yalnızca ekran kartı yoksa gerekir. */
  tuval?: HTMLCanvasElement;
  bati: number;
  guney: number;
  dogu: number;
  kuzey: number;
}

interface HamUlke {
  ad: string;
  m: Konum;
  a: number;
  y: number;
  r: string;
  k: number[];
  c: number[];
  h: number[][][];
  il?: string;
}

async function indir(yol: string): Promise<Response> {
  const surum = VERI_SURUMU[yol.startsWith('kabartma/') ? 'kabartma' : yol.startsWith('savas/') ? 'savas' : 'harita'];
  const yanit = await fetch(`${import.meta.env.BASE_URL}veri/${yol}?v=${surum}`);
  if (!yanit.ok) throw new Error(`${yol} açılamadı`);
  return yanit;
}
const jsonAl = async <T>(yol: string): Promise<T> => (await indir(yol)).json();

/** Aynı dosyayı ikinci kez indirmez. İndirme başarısız olursa sonraki istekte yeniden dener. */
function birKez<A extends string | number, T>(al: (anahtar: A) => Promise<T>): (anahtar: A) => Promise<T> {
  const elde = new Map<A, Promise<T>>();
  return (anahtar) => {
    let is = elde.get(anahtar);
    if (!is) {
      is = al(anahtar).catch((hata) => {
        elde.delete(anahtar);
        throw hata;
      });
      elde.set(anahtar, is);
    }
    return is;
  };
}

function kutuBul(parcalar: number[][][]): HaritaUlkesi['kutu'] {
  const kutu: HaritaUlkesi['kutu'] = [9999, 9999, -9999, -9999];
  for (const halka of parcalar.flat()) {
    for (let j = 0; j < halka.length; j += 2) {
      kutu[0] = Math.min(kutu[0], halka[j]);
      kutu[1] = Math.min(kutu[1], halka[j + 1]);
      kutu[2] = Math.max(kutu[2], halka[j]);
      kutu[3] = Math.max(kutu[3], halka[j + 1]);
    }
  }
  return kutu;
}

function govdeBul(parcalar: number[][][]): [number, number] {
  let govde: [number, number] = [0, 0];
  for (const parca of parcalar) {
    const [bati, guney, dogu, kuzey] = kutuBul([parca]).map((v) => (v / 10) * (Math.PI / 180));
    const en = (dogu - bati) * Math.cos((guney + kuzey) / 2);
    const boy = kuzey - guney;
    if (en * boy > govde[0] * govde[1]) govde = [en, boy];
  }
  return govde;
}

export const haritaAl = birKez(async (yil: number): Promise<YilHaritasi> => {
  const ham = await jsonAl<{ ulke: HamUlke[]; cizgi: Cizgi[] }>(`${yil}.json`);
  const ulkeler = ham.ulke.map((u, i): HaritaUlkesi => ({
    i,
    ad: u.ad,
    merkez: u.m,
    alan: u.a,
    govde: govdeBul(u.h),
    yaricap: u.y,
    renk: u.r,
    komsular: u.k,
    cizgiler: u.c,
    parcalar: u.h,
    kutu: kutuBul(u.h),
    ilKodu: u.il
  }));
  return { yil, ulkeler, buyuktenKucuge: [...ulkeler].sort((a, b) => b.alan - a.alan), cizgiler: ham.cizgi };
});

/** Kıyılar her yıl aynıdır (GSHHG). Yaklaşınca kıyıyı kabartma karoları daha ince çizer. */
export const kiyiAl = birKez((_: 'kiyi') => jsonAl<Cizgi[]>('kiyi.json'));

/** Karanın ve suyun yeri: 0 su, 255 kara. */
export const karaAl = birKez(async (_: 'kara') => (await indir('kara.webp')).blob());

export const resimAl = birKez(async (yil: number) => (await indir(`${yil}.webp`)).blob());

/**
 * Mapzen Terrain Tiles yüksekliklerinden üretilmiş ince kabartma karoları, "boy/x_y" adıyla. Üst yarısı dağların ışığı, alt yarısı kıyıdır.
 * Listede her boyda bulunan karoların sıraları vardır (satır x satırdaki karo sayısı + sütun). Denizde karo yoktur.
 */
export const kabartmaListesiAl = birKez((_: 'liste') => jsonAl<Record<string, number[]>>('kabartma/liste.json'));
export const kabartmaKarosuAl = async (ad: string) => createImageBitmap(await (await indir(`kabartma/${ad}.webp`)).blob());

/** Kıyının hemen açığındaki deniz noktalarına eklenir, geri kalan sayı en yakın ülkenindir. */
export const ACIK_DENIZ = 0x8000;

/** Her noktada hangi ülkenin olduğunu tutar: 0 deniz ya da sahipsiz toprak, n ise ulkeler[n - 1]. */
export const kimlikAl = birKez(async (yil: number): Promise<Uint16Array> => {
  const blob = await (await indir(`${yil}.id.webp`)).blob();
  const resim = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const tuval = tuvalAc(HARITA_EN, HARITA_BOY);
  const c = tuval.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(resim, 0, 0);
  resim.close();
  const renkler = c.getImageData(0, 0, HARITA_EN, HARITA_BOY).data;
  const kimlik = new Uint16Array(HARITA_EN * HARITA_BOY);
  for (let i = 0, j = 0; i < kimlik.length; i++, j += 4) kimlik[i] = renkler[j] | (renkler[j + 1] << 8) | (renkler[j + 2] ? ACIK_DENIZ : 0);
  return kimlik;
});

export function kimlikYeri(lon: number, lat: number): number {
  const satir = Math.min(HARITA_BOY - 1, Math.max(0, Math.floor((0.5 - lat / 180) * HARITA_BOY)));
  return satir * HARITA_EN + (Math.floor((lon / 360 + 0.5) * HARITA_EN) & (HARITA_EN - 1));
}

const dogaDosyasi = birKez((_: 'doga') => jsonAl<DogaVerisi>('yer.json'));
export const dogaAl = () => dogaDosyasi('doga');

const ilDosyasi = birKez((_: 'iller') => jsonAl<Record<string, { cizgi: number[][]; ad: IlVerisi['adlar'] }>>('iller.json'));
export async function ilAl(kod: string): Promise<IlVerisi | null> {
  const iller = (await ilDosyasi('iller'))[kod];
  return iller ? { cizgiler: iller.cizgi.map((c) => [CIZGI.sinir, ...c]), adlar: iller.ad } : null;
}

const yakinPlanListesi = birKez((_: 'liste') => jsonAl<Record<string, [string, number, number, number, number]>>('savas.json'));
const yakinPlanDosyasi = birKez(async (yol: string) => (await indir(`savas/${yol}.webp`)).blob());

/** Yakın plan iki boydur: hemen inen küçük "on" ve ayrıntılı "tam". */
export type PlanBoyu = 'on' | 'tam';
async function yakinPlaniIndir(savasId: string, boy: PlanBoyu) {
  const kayit = (await yakinPlanListesi('liste'))[savasId];
  if (!kayit) return null;
  const [dosya, ...kenarlar] = kayit;
  return { blob: await yakinPlanDosyasi(boy === 'on' ? `on/${dosya}` : dosya), kenarlar };
}

let planSirasi = 0;
/** Listede görünen savaşların haritaları tıklanmadan önce sırayla iner: önce hepsinin küçüğü, sonra ayrıntılısı. */
export async function yakinPlanHazirla(savaslar: string[], boylar: PlanBoyu[]): Promise<void> {
  const sira = ++planSirasi;
  for (const boy of boylar) {
    for (const id of savaslar) {
      if (sira !== planSirasi) return; // başka bir liste açıldı
      await yakinPlaniIndir(id, boy).catch(() => {});
    }
  }
}

/** Savaşın yakın plan haritası. Çizilmeden önce ressamın "planHazirla" adımından geçer. */
export async function yakinPlanAl(savasId: string, boy: PlanBoyu): Promise<YakinPlan | null> {
  const inen = await yakinPlaniIndir(savasId, boy);
  if (!inen) return null;
  const [bati, guney, dogu, kuzey] = inen.kenarlar;
  return { resim: await createImageBitmap(inen.blob), bati, guney, dogu, kuzey };
}

export function tuvalAc(en: number, boy: number): HTMLCanvasElement {
  const tuval = document.createElement('canvas');
  tuval.width = en;
  tuval.height = boy;
  return tuval;
}

/** Verilen noktadaki ülkeyi sınır çizgilerine bakarak bulur. */
export function ulkeBul(harita: YilHaritasi, [lon, lat]: Konum): HaritaUlkesi | null {
  const x = lon * 10;
  const y = lat * 10;
  const icindeMi = (u: HaritaUlkesi) =>
    x >= u.kutu[0] &&
    x <= u.kutu[2] &&
    y >= u.kutu[1] &&
    y <= u.kutu[3] &&
    u.parcalar.some((halkalar) => halkalar.filter((h) => icinde(h, x, y)).length % 2 === 1);
  return harita.ulkeler.find(icindeMi) ?? null;
}
