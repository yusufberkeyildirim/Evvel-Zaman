# Geliştirici rehberi

Kodu bilgisayarında açmak, anlamak ve yeni bilgi eklemek için. Projenin tanıtımı [README.md](README.md) dosyasında.

## Bilgisayarında çalıştırmak

1. [Node.js](https://nodejs.org) kur (22 ya da daha yeni, "LTS" yazan sürüm).
2. Editör olarak [VS Code](https://code.visualstudio.com) öneririm, TypeScript desteği hazır gelir.
3. Bu klasörde bir terminal aç ve sırayla yaz:

```
npm install
npm run dev
```

`npm install` yalnızca ilk seferde gerekir. İkinci komut bir adres yazar (`http://localhost:5173`), tarayıcıda onu aç. Kodda bir şey değiştirip kaydedince sayfa kendiliğinden yenilenir.

| Komut               | Ne yapar?                                                       |
| ------------------- | --------------------------------------------------------------- |
| `npm run dev`       | Siteyi bilgisayarında açar                                      |
| `npm test`          | İçerik dosyalarında yanlış ad, bozuk koordinat var mı bakar     |
| `npm run ilk-parca` | Elle yazacağın ilk parçayı dener ([ILK-PARCA.md](ILK-PARCA.md)) |
| `npm run build`     | Yayına hazır siteyi `dist` klasörüne üretir                     |
| `npm run bicim`     | Kodun girintilerini düzeltir                                    |

## Klasörler

```
src/
  main.ts            başlangıç noktası, Java'daki main gibi
  stil.css           renkler ve yerleşim
  icerik/            YAZILAR. Kod bilmeden de değiştirilebilir
    donemler/1530.json          dönem yazısı, gelişmeler, savaşlar ve evreleri
    ulkeler/2026-turkiye.json   bir ülkenin ayrıntılı sayfası
    gazete/2026-12-26.json      o günün haberleri, her gün ayrı dosya
    yerler.json                 haritadaki tarihî şehir ve bölge adları
  model/             bilgilerin biçimi (turler.ts) ve onları okuyan fonksiyonlar (depo.ts)
  arayuz/            zaman şeridi, arama, sağdaki sayfa ve hepsini bağlayan uygulama.ts
                     (telefonda alttan açılan sayfa: altSayfa.ts)
  kure/              dönen küre, sınırlar, adlar, savaş okları
public/veri/         hazır harita resimleri ve sınırlar
  kabartma/          yaklaşınca haritaya eklenen ince dağ dokusu (Mapzen Terrain Tiles)
public/simge/        uygulama simgeleri (manifest.webmanifest bunları kullanır)
public/sw.js         site telefona kurulunca internetsiz de açılsın diye dosyaları saklar
test/                denemeler
```

Kodu okumaya `src/model/turler.ts` ile başla, sonra `src/arayuz/uygulama.ts` dosyasına geç. `kure` klasörü en zor bölümdür, başlangıçta oraya girmen gerekmez.

## Java bilen için TypeScript

| Java                             | TypeScript                               |
| -------------------------------- | ---------------------------------------- |
| `String ad = "Roma";`            | `const ad = 'Roma';` (değişecekse `let`) |
| `int`, `double`                  | `number`                                 |
| `List<Savas>`                    | `Savas[]`                                |
| `Map<String, Integer>`           | `Map<string, number>`                    |
| `public int topla(int a, int b)` | `topla(a: number, b: number): number`    |
| `"Yıl " + yil`                   | `` `Yıl ${yil}` ``                       |
| `a.equals(b)`                    | `a === b`                                |
| `for (Savas s : savaslar)`       | `for (const s of savaslar)`              |

## Yeni bilgi eklemek

- **Savaş:** `src/icerik/donemler` içinde ilgili yılın `savaslar` listesindeki bir kaydı kopyala, `id` alanına yeni bir ad ver ve doldur. Harita oklara ve yerlere kendiliğinden yakınlaşır.
- **Günün gazetesi:** `src/icerik/gazete` içindeki son günün dosyasını kopyala, adını yeni günün tarihi yap (`2026-12-27.json`) ve doldur. Her haberin en az iki ayrı yayından kaynağı olmalı.
- **Ülke yazısı:** `src/icerik/ulkeler` içindeki bir dosyayı kopyala. `ad`, o yılın haritasındaki adla aynı olmalı.
- Ardından `npm test` çalıştır. Adı yanlış yazdıysan söyler.

Yeni bir **yıl** eklemek için o yılın harita resimleri de gerekir, bu yalnızca JSON dosyasıyla olmaz.

## Bilinmesi gerekenler

- Tarih yazıları, savaş evreleri ve oklar henüz kitaplardan kontrol edilmedi.
- Eski sınırlar [historical-basemaps](https://github.com/aourednik/historical-basemaps) verisinden geliyor ve yaklaşıktır. Bu verinin lisansı GPL-3.0. Site herkese açılmadan önce koşullarına bakılmalı.
- Bugünkü sınırlar, göller, nehirler ve şehirler Natural Earth (kamu malı), kıyılar GSHHG (LGPL), yakın plan kabartma Mapzen Terrain Tiles verisidir.
- 1530 haritası Irak'ı Osmanlı'da gösteriyor, oysa Bağdat 1534'te alındı.
