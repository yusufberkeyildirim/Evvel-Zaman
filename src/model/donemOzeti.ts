import type { Donem } from './turler';

/**
 * Bir dönemi üç kısa bilgiyle özetler.
 *
 * YUSUF, BU SENİN İLK PARÇAN.
 * Üç metodun içini sen yazacaksın. Hepsi bitince "Dönem bilgisi" sayfasında
 * "Kısaca bu dönem" bölümü kendiliğinden görünür. Ayrıntılı anlatım: ILK-PARCA.md
 * Denemek için: npm run ilk-parca
 */
export class DonemOzeti {
  // Java'daki "final Donem donem;" alanı ile onu dolduran kurucunun kısa yazılışı
  constructor(readonly donem: Donem) {}

  /** Dönemin genel listesindeki savaş sayısı. "yalnizUlkede" işaretli olanlar sayılmaz. */
  savasSayisi(): number {
    // İpucu: this.donem.savaslar bir dizi. for ile dolaşıp sayabilirsin.
    let sayi = 0;
    for (const s of this.donem.savaslar){
      if(!s.yalnizUlkede) sayi++;
      //s.yalnizUlkede doğru değilse sayi'yi bir artır
    }
    return sayi;
  } 

  /**
   * Dönemin yüzyılı: 1530 için "16. yüzyıl", 100 için "1. yüzyıl", -500 için "MÖ 5. yüzyıl".
   * Dikkat: 1900 yılı 19. yüzyıldır, 1901 ise 20. yüzyıl.
   */
  yuzyil(): string {
    // İpucu: Math.ceil(x) yukarı yuvarlar. Eksi yıllarda önce Math.abs(yil) al.
    throw new Error('yuzyil henüz yazılmadı');
  }

  /**
   * En çok savaşta adı geçen devlet. Eşitlik varsa listede önce geçen kazanır.
   * Genel listedeki savaşlara bakılır, savaş yoksa "Yok" döner.
   */
  enCokSavasan(): string {
    // İpucu: Java'daki HashMap<String, Integer> burada new Map<string, number>().
    // Her savaşın "devletler" dizisini dolaş, adları say, en büyüğünü bul.
    throw new Error('enCokSavasan henüz yazılmadı');
  }
}
