import type { CizgiSahnesi } from './cizgiler';
import type { YakinPlan } from './veri';

// Kürenin yüzeyini çizen iki sınıfın ortak yüzü (Java'daki interface).
// EkranKartiRessami hızlı olandır, ekran kartı kullanılamıyorsa IslemciRessami devreye girer.

export type Renk = [r: number, g: number, b: number];
export const ZEMIN: Renk = [43, 31, 24];

/** Telefon ve tablet: ekran kartı daha zayıf, bellek daha az. */
export const DOKUNMATIK = matchMedia('(pointer: coarse)').matches;

/** Kürenin o anki görünüşü. */
export interface Gorunum {
  matris: number[];
  /** Kürenin ekrandaki merkezi ve yarıçapı. */
  cx: number;
  cy: number;
  yaricap: number;
  /** Harita alanının boyu. */
  en: number;
  boy: number;
  /** Eski yıldan yeni yıla geçiş, 0 ile 1 arası. */
  gecis: number;
  /** Seçili ülkenin boyasının belirginliği, 0 ile 1 arası. */
  secim: number;
  /** Alttan bu kadarı bilgi sayfasının arkasında kalır, çizilmesi gerekmez. */
  gizliAlt: number;
}

export interface Ressam {
  readonly tur: 'ekranKarti' | 'islemci';
  /** Yılın resmini hazırlar, ekrandaki haritayı henüz değiştirmez. */
  hazirla(yil: number): Promise<void>;
  /** Birazdan istenebilecek yılı, ekrandaki hareketi takmadan elden geldiğince hazırlar. */
  onHazirla(yil: number): Promise<unknown>;
  /** Kıyıları ve gölleri ince karoların ne kadar çizdiği, 0 ile 1 arası. 1 ise ayrıca çizgi gerekmez. */
  incelik(g: Pick<Gorunum, 'yaricap'>): number;
  /** Yaklaşınca gereken ayrıntıyı boş anda hazırlar. */
  yakiniHazirla?(): void;
  /** Hazırlanmış yılı gösterir. Yumuşak geçiş yapılacaksa true döner. */
  goster(yil: number): boolean;
  /** Savaşın yakın planını çizilmeye hazır eder ve resmini kapatır. */
  planHazirla(plan: YakinPlan): Promise<void>;
  /** Seçili ülkelerin renklerini taşıyan düz harita, null ise seçim kalkar. */
  maskeKoy(maske: ImageData | null): void;
  /**
   * olcek: tuvalin çözünürlüğü. Düşükse daha hızlı, daha bulanık.
   * cizgiler: küre hareket ederken sınırlar da çizilsin diye verilir. Yalnızca ekran kartı yetişebilir.
   */
  ciz(gorunum: Gorunum, olcek: number, cizgiler?: CizgiSahnesi): void;
}

export function tuvalBoyu(tuval: HTMLCanvasElement, en: number, boy: number, olcek: number): void {
  const w = Math.round(en * olcek);
  const h = Math.round(boy * olcek);
  if (tuval.width !== w || tuval.height !== h) {
    tuval.width = w;
    tuval.height = h;
  }
}
