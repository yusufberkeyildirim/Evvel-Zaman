# Elle yazacağın ilk parça: dönem özeti

"Dönem bilgisi" sayfasına küçük bir bölüm ekleyeceksin. 1530 için şöyle görünecek:

> **Kısaca bu dönem**
> Yüzyıl: 16. yüzyıl
> Önemli savaş: 8
> En çok savaşan: Osmanlı İmparatorluğu

Yazacağın yer tek bir sınıf: `src/model/donemOzeti.ts`. Sayfaya bağlayan kod hazır, sen üç metodu bitirince bölüm kendiliğinden görünür. HTML ya da CSS gerekmiyor.

## Başlarken

İki terminal aç:

```
npm run dev
npm run ilk-parca
```

İkincisi, dosyayı her kaydettiğinde denemeleri yeniden çalıştırır. Başta hepsi kırmızıdır, her metodu bitirdikçe yeşile döner. Çıkmak için `q`.

## 1. savasSayisi

Dönemin savaşlarını say. `yalnizUlkede` işaretli olanları sayma, onlar yalnızca ülkenin kendi sayfasında görünür.

Java'da böyle yazardın:

```java
int sayi = 0;
for (Savas s : donem.savaslar) {
    if (!s.yalnizUlkede) sayi++;
}
return sayi;
```

TypeScript'te neredeyse aynı. Değişken için `let`, döngü için `for (const s of this.donem.savaslar)` kullan. `this.` yazmak Java'dan farklı olarak zorunludur.

## 2. yuzyil

`this.donem.yil` sayısından yüzyılı bul. 1530 için `"16. yüzyıl"`, -500 için `"MÖ 5. yüzyıl"`.

- Dikkat edilecek yer: 1900 hâlâ 19. yüzyıl, 1901 ise 20. yüzyıl.
- `Math.ceil(15.3)` 16 verir, `Math.abs(-500)` 500 verir.
- TypeScript'te `1530 / 100` sonucu 15.3'tür. Java'daki gibi 15'e yuvarlanmaz.

## 3. enCokSavasan

En çok savaşta adı geçen devleti bul. Her savaşın `devletler` adında bir listesi var.

1. Boş bir `new Map<string, number>()` aç.
2. Savaşları ve içlerindeki devletleri dolaş, her adın sayısını bir artır. `sayac.get(ad) ?? 0`, Java'daki `getOrDefault(ad, 0)` ile aynıdır.
3. Map'i dolaşıp en büyüğü bul: `for (const [ad, kez] of sayac)`. Map ekleme sırasını korur. Eşitlikte ilk geçenin kazanması için `>=` değil `>` kullan.
4. Hiç savaş yoksa `'Yok'` döndür.

## Bitince

`npm run ilk-parca` tamamen yeşil olunca sitede "Dönem bilgisi" düğmesine bas ve bölümü gör. Takılırsan kodu olduğu gibi bana yapıştır, birlikte bakalım.
