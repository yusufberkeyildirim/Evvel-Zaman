import type { Donem } from './turler';

/** Bir dönemi üç kısa bilgiyle özetler. */
export class DonemOzeti {
  constructor(readonly donem: Donem) {}

  /** Dönemin genel listesindeki savaş sayısı. */
  savasSayisi(): number {
    let sayi = 0;
    for (const s of this.donem.savaslar) {
      if (!s.yalnizUlkede) sayi++;
    }
    return sayi;
  }

  /** Dönemin yüzyılı: 1530 için "16. yüzyıl", -500 için "MÖ 5. yüzyıl". */
  yuzyil(): string {
    const yil = this.donem.yil;
    const sayi = Math.ceil(Math.abs(yil) / 100);
    if (yil < 0) {
      return `MÖ ${sayi}. yüzyıl`;
    }
    return `${sayi}. yüzyıl`;
  }

  /** En çok savaşta adı geçen devlet. Savaş yoksa "Yok" döner. */
  enCokSavasan(): string {
    const sayac = new Map<string, number>();
    for (const savas of this.donem.savaslar) {
      if (savas.yalnizUlkede) continue;
      for (const ad of savas.devletler) {
        sayac.set(ad, (sayac.get(ad) ?? 0) + 1);
      }
    }

    let enCok = 'Yok';
    let enBuyuk = 0;
    for (const [ad, kez] of sayac) {
      if (kez > enBuyuk) {
        enCok = ad;
        enBuyuk = kez;
      }
    }
    return enCok;
  }
}