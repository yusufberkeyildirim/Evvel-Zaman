# 🌍 Evvel Zaman

> Dünyayı çevir, bir ülkeye tıkla, zamanı geri sar.

<a href="https://yusufberkeyildirim.github.io/Evvel-Zaman/"><img src="https://img.shields.io/badge/💻_Bilgisayarda_Aç-17595C?style=for-the-badge" alt="Bilgisayarda Aç"></a>
<a href="https://yusufberkeyildirim.github.io/Evvel-Zaman/"><img src="https://img.shields.io/badge/📱_Telefonda_Aç-B9812B?style=for-the-badge" alt="Telefonda Aç"></a>

**Telefona uygulama olarak yükle:** Android'de Chrome menüsünden **Ana ekrana ekle**, iPhone'da Safari'nin paylaş düğmesinden **Ana Ekrana Ekle** de. Bilgisayarda Chrome ve Edge, adres çubuğunda yükleme simgesi gösterir.

![Evvel Zaman açılış ekranı](ekran-goruntuleri/dunya.jpg)

> 🚧 Proje geliştirme aşamasında. Yazılar kaynaklarla karşılaştırılmaya devam ediyor.

## 🎯 Projenin Amacı

Tarih çoğu zaman ezberlenen tarihler ve birbirinden kopuk olaylar olarak anlatılır. Evvel Zaman, dünya tarihini **döndürülebilen tek bir küre** üzerinde bir araya getirir: Aynı anda dünyanın başka yerinde neler oluyordu, bir şehir yüzyıllar içinde kimlerin elinden geçti, bir savaş hangi yollardan ilerledi?

Bir ülkeye tıklayınca siyaseti, ekonomisi, toplumu ve coğrafyası açılır. Zaman şeridinden başka bir dönem seçince **harita, sınırlar ve bilgiler o döneme göre değişir**.

Üç ilkesi var:

- **Kapsamlı:** Yalnızca savaşlar değil, insanların nasıl yaşadığı, ne ürettiği ve nasıl yönetildiği de anlatılır.
- **Nesnel:** Tartışmalı konularda tarafların görüşleri yan yana verilir.
- **Kaynaklı:** Okuyan kişi bilginin nereden geldiğini ve ne kadar kesin olduğunu görebilir.

---

## ✨ Özellikler

**🌐 Harita**
- Sürükleyerek dönen, tekerlekle ya da parmakla yakınlaşan küre
- Yakınlaştıkça beliren nehirler, dağlar, şehirler ve bugünkü iller
- Eski yıllarda o dönemin şehir ve bölge adları
- Kesin bilinmeyen sınırlar için kesik çizgi
- Yakınlaşırken de keskin kalan sınırlar ve kıyılar

**📖 Ülkeler**
- Özet, Savaşlar, Siyaset, Ekonomi, Toplum ve Coğrafya sekmeleri
- **"Bu topraklarda kimler vardı?"** ile aynı yerin her dönemdeki sahibi
- Bilgilerin yanında kaynak ve kesinlik işareti: kayıtlı, tahmin ya da tartışmalı

**⚔️ Savaşlar**
- Savaş açılınca bölgeye yakınlaşan harita ve ayrı renge boyanan taraflar
- Oklarla **evre evre** anlatım ve "Sırayla göster" düğmesi

**🔎 Gezinme**
- Kayan zaman şeridi
- Ülke, devlet, savaş ve kıta araması
- Telefonda alttan açılan, parmakla büyüyen bilgi sayfası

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

Kodu çalıştırmak ve geliştirmek için: [REHBER.md](REHBER.md)

---

## 🧭 Yol Haritası

Evvel Zaman herkesin girip gezebileceği bir **internet sitesi** olarak açılacak. Yanında tarihî olayları kısa içeriklerle anlatan bir **sosyal medya hesabı** olacak. Paylaşılan her olayın ayrıntısı sitede, haritanın üzerinde okunabilecek.

- [x] Dönen küre, dönemler ve evre evre savaş anlatımı
- [x] Telefon düzeni
- [ ] Büyük devletlerden başlayarak bütün ülkelerin kaynaklı sayfaları
- [ ] Çok daha geniş bir zaman aralığı ve daha sık dönemler
- [ ] Seçilen yıla göre değişen olaylar ve toplum hayatı
- [ ] Eski çağların kıyıları ve kara şekilleri
- [ ] Sitenin herkese açılması ve sosyal medya hesabı
- [ ] Günlük tarih ve haber sayfası

---

## 🔍 Doğruluk

Yanlış bilgi vermemek bu projenin en önemli kuralı. Yazılar kaynaklarla karşılaştırılarak ilerliyor. Ülke sayfalarında her kaynağın karşılaştırılıp karşılaştırılmadığı yazar. Savaş ve dönem yazılarının kaynakları ise ekleniyor.

- Eski sınırlar yaklaşıktır, kesin bilinmeyenler kesik çizgiyle gösterilir.
- Savaş okları hareketin yönünü anlatır, birliklerin kesin yolunu göstermez.

Bir yanlış görürsen GitHub'da **Issues** bölümünden kaynağıyla birlikte yazabilirsin.

---

## 📚 Veri Kaynakları

- **Tarihsel sınırlar:** [historical-basemaps](https://github.com/aourednik/historical-basemaps). Bu veri [GPL-3.0](public/veri/LISANS-GPL-3.0.txt) lisanslıdır, `public/veri` içindeki tarihî haritalar ondan sadeleştirilip yer yer düzeltilerek üretildi ve aynı lisansla paylaşılır.
- **Bugünkü sınırlar, göller, nehirler ve şehirler:** [Natural Earth](https://www.naturalearthdata.com/) (kamu malı)
- **Kıyılar:** [GSHHG](https://www.soest.hawaii.edu/pwessel/gshhg/), Wessel ve Smith (LGPL)
- **Yaklaşınca görünen kabartma:** [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)
- **Resimler:** [Wikimedia Commons](https://commons.wikimedia.org/). Her resmin sahibi, lisansı ve geldiği sayfa sitede resmin altında yazar.

---

## 🌐 Connect With Me

<a href="https://www.linkedin.com/in/yusuf-berke-yıldırım/"><img src="https://skillicons.dev/icons?i=linkedin" alt="LinkedIn" title="LinkedIn" height="48"></a>

<a href="https://medium.com/@iletisimyusufberkeyildirim"><img src="https://img.shields.io/badge/Medium-12100E?style=for-the-badge&logo=medium&logoColor=white" alt="Medium" title="Medium"></a>
