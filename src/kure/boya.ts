// Seçilen ülkeleri ya da savaşın taraflarını boyamak için düz harita üzerinde bir maske hazırlar.
import type { Renk } from './ressam';
import { ACIK_DENIZ, CIZGI, HARITA_BOY, HARITA_EN, kimlikYeri, type Cizgi, type YilHaritasi } from './veri';

/** Ülke adı ve boyanacağı renk. Aynı renk nesnesini paylaşanlar tek bölge sayılır. */
export type Boya = Map<string, Renk>;

export interface Maske {
  /** Hep aynı 2048 x 1024 resim kullanılır, her seçimde 8 MB yer açılmaz. */
  resim: ImageData;
  /** Boyanan bölgelerin dış sınırı. */
  disSinir: Cizgi[];
}

let ortakResim: ImageData | null = null;

export function maskeHazirla(harita: YilHaritasi, kimlik: Uint16Array, kiyi: Cizgi[], boya: Boya): Maske {
  const resim = (ortakResim ??= new ImageData(HARITA_EN, HARITA_BOY));
  const noktalar = new Uint32Array(resim.data.buffer);
  const renkler = new Uint32Array(harita.ulkeler.length + 1);
  const cizgiSayaci = new Map<Renk, Map<number, number>>();

  for (const ulke of harita.ulkeler) {
    const renk = boya.get(ulke.ad);
    if (!renk) continue;
    // Renk, ülkenin kendi parlaklığına bölünür ki dağların gölgesi kaybolmasın
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(ulke.renk.slice(i, i + 2), 16));
    const parlaklik = (r * 0.3 + g * 0.59 + b * 0.11) / 255;
    const [kr, kg, kb] = renk.map((n) => Math.min(255, Math.round((n * 0.45) / parlaklik)));
    renkler[ulke.i + 1] = 0xff000000 | (kb << 16) | (kg << 8) | kr;
    const sayac = cizgiSayaci.get(renk) ?? new Map<number, number>();
    cizgiSayaci.set(renk, sayac);
    for (const n of ulke.cizgiler) sayac.set(n, (sayac.get(n) ?? 0) + 1);
  }
  for (let i = 0; i < noktalar.length; i++) noktalar[i] = renkler[kimlik[i] & ~ACIK_DENIZ]; // renk kıyıya kadar dolsun

  // Aynı bölgenin iki ülkesi arasında kalan çizgi iki kez sayılır, dış sınır ise bir kez
  const disSinir: Cizgi[] = [];
  for (const sayac of cizgiSayaci.values()) sayac.forEach((kez, n) => kez === 1 && disSinir.push(harita.cizgiler[n]));

  const boyali = (x: number, y: number) => {
    const yer = kimlikYeri(x / 100, y / 100);
    return (
      renkler[kimlik[yer]] > 0 ||
      renkler[kimlik[yer - 1]] > 0 ||
      renkler[kimlik[yer + 1]] > 0 ||
      renkler[kimlik[yer - HARITA_EN]] > 0 ||
      renkler[kimlik[yer + HARITA_EN]] > 0
    );
  };
  for (const cizgi of kiyi) {
    let parca: Cizgi = [CIZGI.kiyi];
    const bitir = () => {
      if (parca.length > 3) disSinir.push(parca);
      parca = [CIZGI.kiyi];
    };
    for (let i = 1; i < cizgi.length; i += 2) {
      if (boyali(cizgi[i], cizgi[i + 1])) parca.push(cizgi[i], cizgi[i + 1]);
      else bitir();
    }
    bitir();
  }
  return { resim, disSinir };
}
