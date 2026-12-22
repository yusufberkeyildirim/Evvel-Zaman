# 🌍 Evvel Zaman

> Dünyayı çevir, bir ülkeye tıkla, zamanı geri sar.

![Evvel Zaman açılış ekranı](ekran-goruntuleri/dunya.jpg)

## 🎯 Projenin Amacı

Evvel Zaman, dünya tarihini **döndürülebilen bir küre** üzerinde anlatan bir tarih atlasıdır. Amacı, tarihi geniş kapsamlı ve nesnel biçimde göstermek. Bir ülkeye tıklayınca bugünkü siyaseti, ekonomisi, toplumu ve coğrafyası açılır. Üstteki zaman şeridinden bir yıl seçince **harita, sınırlar ve bilgiler o döneme göre değişir**.

Kurulum ve hesap gerektirmez, tarayıcıda çalışır.

> 🚧 Proje geliştirme aşamasında. Tarih yazıları henüz kaynaklarla karşılaştırılmadı.

---

## 🕰️ Zamanda Yolculuk

| Yıl | Dönem |
| --- | --- |
| **MÖ 500** | Ahamenişler ve Yunan şehir devletleri |
| **MS 100** | Roma ve Han |
| **1000** | Bizans ve Song |
| **1300** | Moğol hanlıkları |
| **1530** | Kanuni dönemi |
| **1700** | Sömürgecilik |
| **1815** | Viyana Kongresi |
| **1914** | Birinci Dünya Savaşı |
| **1938** | Savaşın eşiği |
| **Bugün** | Güncel sınırlar ve veriler |

---

## ✨ Özellikler

**🌐 Harita**
- Sürükleyerek dönen, tekerlekle ya da parmakla yakınlaşan küre
- Yakınlaştıkça beliren nehirler, dağlar, şehirler ve bugünkü iller
- Eski yıllarda o dönemin şehir ve bölge adları
- Kesin bilinmeyen sınırlar için kesik çizgi

**📖 Ülkeler**
- Özet, Savaşlar, Siyaset, Ekonomi, Toplum ve Coğrafya sekmeleri
- **"Bu topraklarda kimler vardı?"** ile aynı yerin her dönemdeki sahibi
- Bilgilerin yanında kaynak ve kesinlik işareti: kayıtlı, tahmin ya da tartışmalı

**⚔️ Savaşlar**
- 10 döneme yayılmış 61 savaş
- Savaş açılınca bölgeye yakınlaşan harita ve ayrı renge boyanan taraflar
- Oklarla **evre evre** anlatım ve "Sırayla göster" düğmesi

**🔎 Gezinme**
- Kayan zaman şeridi
- Ülke, devlet, savaş ve kıta araması
- Telefona uyumlu düzen

---

## 🖼️ Ekran Görüntüleri

🔹 **Çanakkale Savaşı, 2. evre**

![Çanakkale Savaşı'nın evreleri](ekran-goruntuleri/canakkale.jpg)

🔹 **1300 yılının dünyası**

![1300 yılı haritası](ekran-goruntuleri/1300.jpg)

| 🔹 Bugünkü Türkiye | 🔹 Telefon |
| --- | --- |
| ![Türkiye sayfası](ekran-goruntuleri/turkiye.jpg) | ![Telefon görünümü](ekran-goruntuleri/telefon.jpg) |

---

## 🛠️ Kullanılan Teknolojiler

<a href="https://www.typescriptlang.org/"><img src="https://skillicons.dev/icons?i=ts" alt="TypeScript" title="TypeScript" height="48"></a>
<a href="https://developer.mozilla.org/en-US/docs/Web/HTML"><img src="https://skillicons.dev/icons?i=html" alt="HTML" title="HTML" height="48"></a>
<a href="https://developer.mozilla.org/en-US/docs/Web/CSS"><img src="https://skillicons.dev/icons?i=css" alt="CSS" title="CSS" height="48"></a>
<a href="https://vite.dev/"><img src="https://skillicons.dev/icons?i=vite" alt="Vite" title="Vite" height="48"></a>

- **TypeScript** – Uygulamanın tüm mantığı (framework kullanılmadı)
- **WebGL ve Canvas** – Kürenin, sınırların ve savaş oklarının çizimi
- **HTML ve CSS** – Sayfa düzeni ve telefona uyumlu tasarım
- **Vite ve Vitest** – Geliştirme, derleme ve testler
- **Google Fonts** – Source Serif 4 ve Source Sans 3 yazı tipleri

---

## 🏗️ Kod Yapısı

Yazılar koddan ayrı tutulur. Yeni bir savaş ya da ülke yazısı eklemek için koda dokunmak gerekmez.

- 📂 **src/icerik/** – Dönem yazıları, savaşlar ve ülke sayfaları (JSON)
- 📂 **src/model/** – Bilgilerin biçimi ve okunması
- 📂 **src/arayuz/** – Zaman şeridi, arama ve bilgi sayfası
- 📂 **src/kure/** – Dönen küre, sınırlar, adlar ve savaş okları
- 📂 **public/veri/** – Hazır haritalar
- 📂 **test/** – Testler

Ayrıntılı anlatım [REHBER.md](REHBER.md) dosyasında.

---

## ▶️ Nasıl Çalıştırılır?

1. [Node.js](https://nodejs.org) 22 ya da daha yeni bir sürüm kur.
2. Yeşil **Code** düğmesinden **Download ZIP** ile indir ve klasöre çıkar.
3. Klasörde terminal açıp şunları yaz:

```
npm install
npm run dev
```

4. Terminalde çıkan adresi tarayıcıda aç.

**İlk adım:** Bir ülkeye tıkla ya da aramaya "Çanakkale" yaz.

---

## ⚠️ Bilinen Sınırlar

- Tarih yazıları ve savaş evreleri henüz kaynaklardan kontrol edilmedi.
- Eski sınırlar yaklaşıktır. Örneğin 1530 haritası Bağdat'ı Osmanlı'da gösteriyor, oysa şehir 1534'te alındı.
- Oklar hareketin yönünü anlatır, birliklerin kesin yolunu göstermez.
- Ayrıntılı ülke sayfası şimdilik üç tane: bugünkü Türkiye, 1530'da Osmanlı ve MS 100'de Roma.

---

## 🗺️ Geliştirme Süreci

Projenin fikri, adı ve tasarım kararları bana ait. Kodlama, metinler ve testlerde yapay zekâdan (Claude) yardım aldım.

- [x] Arayüz tasarımı
- [x] Kod iskeleti
- [ ] Birkaç ülke için kaynaklı ve kontrol edilmiş içerik
- [ ] Yeni ülkeler ve ara yıllar

---

## 📚 Veri Kaynakları

- **Tarihsel sınırlar:** [historical-basemaps](https://github.com/aourednik/historical-basemaps) (GPL-3.0)
- **Bugünkü sınırlar, kıyılar, nehirler ve şehirler:** [Natural Earth](https://www.naturalearthdata.com/) (kamu malı)
- **Savaş haritalarındaki kabartma:** [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)

---

## 🌐 Connect With Me

<a href="https://www.linkedin.com/in/yusuf-berke-yıldırım/"><img src="https://skillicons.dev/icons?i=linkedin" alt="LinkedIn" title="LinkedIn" height="48"></a>

<a href="https://medium.com/@iletisimyusufberkeyildirim"><img src="https://img.shields.io/badge/Medium-12100E?style=for-the-badge&logo=medium&logoColor=white" alt="Medium" title="Medium"></a>
