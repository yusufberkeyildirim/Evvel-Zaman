import type { Konum } from '../model/turler';

/** Ekranda neyin açık olduğunu tutar. Sayfa her zaman bu bilgilere bakılarak yeniden yazılır. */
export interface Durum {
  yil: number;
  ulke: string | null;
  /** Tıklanan yer. Yıl değişince aynı yerde o yıl hangi ülke varsa o açılır. */
  nokta: Konum | null;
  /** Haritada devleti olmayan bir yere ("nokta") mi bakılıyor? */
  adsizYer: boolean;
  sekme: string;
  savasId: string | null;
  /** Savaşın kaçıncı evresi gösteriliyor, 0'dan başlar. */
  evre: number;
  /** Dönem sayfasında seçilen olayın sırası. */
  olay: number | null;
  /** "Gazete" sekmesinde okunan gün, "2026-12-26" gibi. null ise en yenisi. */
  gazeteGunu: string | null;
  genis: boolean;
  /** "Dönem bilgisi" açık mı? */
  donemAcik: boolean;
}

export function bosSecim(): Omit<Durum, 'yil'> {
  return {
    ulke: null,
    nokta: null,
    adsizYer: false,
    sekme: '',
    savasId: null,
    evre: 0,
    olay: null,
    gazeteGunu: null,
    genis: false,
    donemAcik: false
  };
}
