// Günün gazetesi: src/icerik/gazete klasöründe her günün ayrı bir dosyası var (2026-12-26.json gibi).
// Yeni gün eklemek için yeni dosya koymak yeterli. Dosyalar ancak o gün açılınca iner, site ağırlaşmaz.
import type { AdliYer } from './turler';

export interface Haber {
  baslik: string;
  /** Boş satır paragrafları ayırır. */
  metin: string;
  yer?: AdliYer;
  /** Okurun bilmesi gereken belirsizlik, örneğin "Sayılar ordunun açıklamasıdır". */
  not?: string;
  /** En az iki ayrı yayın. */
  kaynaklar: { ad: string; adres: string }[];
}

export interface Gazete {
  /** Yıl-ay-gün, dosyanın adıyla aynı. */
  tarih: string;
  /** Önemlisi önce. */
  haberler: Haber[];
}

const dosyalar = import.meta.glob<Gazete>('../icerik/gazete/*.json', { import: 'default' });
const dosyaYolu = (gun: string) => `../icerik/gazete/${gun}.json`;

/** Gazetesi olan günler, eskiden yeniye. */
export const GAZETE_GUNLERI: string[] = Object.keys(dosyalar)
  .map((yol) => yol.slice(yol.lastIndexOf('/') + 1, -'.json'.length))
  .sort();

export function gazeteAl(gun: string): Promise<Gazete> {
  return dosyalar[dosyaYolu(gun)]();
}

/** "2026-12-26" için "26 Aralık". Uzun istenirse yıl ve gün adı da yazılır. */
export function gunAdi(gun: string, uzun = false): string {
  return new Date(`${gun}T00:00:00Z`).toLocaleDateString('tr-TR', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
    ...(uzun && { year: 'numeric', weekday: 'long' })
  });
}
