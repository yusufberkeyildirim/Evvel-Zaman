// Sağdaki sayfanın içeriği. Her fonksiyon bir sayfayı HTML yazısı olarak verir.
import { adsizYerBul, donemBul, gorselBul, savasBul, savasListesi, ulkeYazilari, ulkeYazisiBul, YILLAR, BUGUN } from '../model/depo';
import { savastanDevam, ulkedenDevam } from '../model/devam';
import { DonemOzeti } from '../model/donemOzeti';
import type { AdsizYer, Evre, Kaynak, Kesinlik, Konum, Satir, Savas, UlkeYazisi } from '../model/turler';
import { yilAdi, yilYaz } from '../model/yil';
import { haritaAl, ulkeBul, type YilHaritasi } from '../kure/veri';
import type { Durum } from './durum';
import {
  blokCiz,
  bolum,
  devamCiz,
  gorselCiz,
  KESINLIK_ADI,
  paragraflar,
  paragraflaraAyir,
  rakamlar,
  satirlar,
  savasListesiCiz,
  temiz,
  ulkeDugmeleri
} from './html';

const KESINLIK_NOTU: Record<Kesinlik, string> = {
  kayitli: '',
  tahmin: 'Yeri ya da tarihi yaklaşık olarak biliniyor. ',
  tartismali: 'Bazı ayrıntılarda kaynaklar ya da taraflar aynı fikirde değil. ',
  guncel: '22 Aralık 2026’daki durum. Hızla değişebilir.'
};
const KONTROL_NOTU =
  '<section class="dip">Yazılar kaynaklarla karşılaştırılmaya devam ediyor. Eski sınırlar yaklaşıktır, <a href="https://github.com/aourednik/historical-basemaps" target="_blank" rel="noopener">historical-basemaps</a> verisine (GPL-3.0) dayanır.</section>';
const YENI_BILDIRIM = 'https://github.com/yusufberkeyildirim/Evvel-Zaman/issues/new';
/** Sınırların dayanağı. Elle düzeltilen dönemlerde neyin değiştiği ve kaynakları da yazar. */
function haritaNotu(yil: number): string {
  const not = donemBul(yil).haritaNotu;
  return (not ? paragraflar([not.metin], 'Haritanın sınırları') + kaynakListesi(not.kaynaklar, '') : '') + KONTROL_NOTU;
}
/** Devlet olmayan toplulukları "bir yer seç" önerilerinden ayıklar. */
const TOPLULUK = /avcı|halk|Antarktika|çiftçi|topluluk|göçebe|toplayıcı|kültür|kıyısı|Aynular|Polinezya|Grönland|Khoisan/;

/** Açık olan sekme. Seçili sekme bu sayfada yoksa ilki açılır. */
export function acikSekme(durum: Durum): string {
  const yazi = ulkeYazisiBul(durum.yil, durum.ulke);
  const sekmeler = sekmeAdlari(durum, !!savasBul(durum.yil, durum.savasId), yazi);
  return sekmeler.includes(durum.sekme) || (yazi && durum.sekme === 'Kaynaklar') ? durum.sekme : (sekmeler[0] ?? '');
}

/** Haritada devleti olmayan yerin sayfasındaki başlık. */
export function adsizYerinAdi(yil: number, nokta: Konum): string {
  return adsizYerBul(yil, nokta)?.ad ?? 'Sınırı çizilmemiş topraklar';
}

export function sayfaCiz(durum: Durum, harita: YilHaritasi): string {
  const donem = donemBul(durum.yil);
  const savas = savasBul(durum.yil, durum.savasId);
  const yazi = ulkeYazisiBul(durum.yil, durum.ulke);
  const sekmeler = sekmeAdlari(durum, !!savas, yazi);
  const sekme = acikSekme(durum);

  let baslik = donem.baslik;
  let altBaslik = donem.cag;
  let govde: string;
  if (savas) {
    baslik = savas.ad;
    altBaslik = `${savas.tarih}, ${savas.yerAdi}`;
    govde = savasSayfasi(savas) + devamCiz(savastanDevam(durum.yil, savas, durum.ulke));
  } else if (durum.ulke) {
    baslik = durum.ulke;
    altBaslik = yazi?.altBaslik ?? (durum.yil === BUGUN ? 'Bugünkü sınırlar' : `${yilAdi(durum.yil)} haritasına göre`);
    govde = ulkeSayfasi(durum, sekme, yazi, harita);
  } else if (durum.adsizYer && durum.nokta) {
    const yer = adsizYerBul(durum.yil, durum.nokta);
    baslik = adsizYerinAdi(durum.yil, durum.nokta);
    altBaslik = `${yilAdi(durum.yil)} haritasında burada devlet gösterilmiyor`;
    govde = adsizYerSayfasi(durum.yil, yer);
  } else govde = donemSayfasi(durum.yil, sekme, harita);
  if (sekme !== 'Gazete') govde += yanlisBildir(baslik, savas?.tarih ?? yilYaz(durum.yil), savas ? '' : sekme);

  const sekmeDugmeleri = sekmeler
    .map((s) => `<button type="button" data-sekme="${s}" aria-pressed="${s === sekme}">${s}</button>`)
    .join('');
  return `<div class="bas">
      <button type="button" class="tutamak" data-git="boy" aria-label="Sayfayı büyüt ya da küçült"></button>
      <div class="yol${savas ? '' : ' sade'}">${ustYol(durum, !!savas)}</div>
      <h2 tabindex="-1">${temiz(baslik)}</h2><p>${temiz(altBaslik)}</p><div class="sekme">${sekmeDugmeleri}</div>
    </div><div class="govde"><div class="icerik">${govde}</div></div>`;
}

function sekmeAdlari(durum: Durum, savasAcik: boolean, yazi: UlkeYazisi | undefined): string[] {
  if (savasAcik || durum.adsizYer) return [];
  if (!durum.ulke) {
    const gundelik = donemBul(durum.yil).gundelikHayat ? ['Gündelik hayat'] : [];
    return ['Dönem', ...gundelik, 'Savaşlar', ...(durum.yil === BUGUN ? ['Gazete'] : [])];
  }
  return yazi ? ['Özet', 'Savaşlar', 'Siyaset', 'Ekonomi', 'Toplum', 'Coğrafya'] : ['Özet', 'Savaşlar', 'Coğrafya'];
}

/** Hangi sayfada olunduğunu hazır yazan GitHub bildirimi. */
export function bildirimAdresi(baslik: string, tarih: string, sekme = ''): string {
  const sayfa = [baslik, tarih, sekme].filter(Boolean).join(', ');
  const metin = `Sayfa: ${sayfa}\n\nYanlış olan bilgi:\n\nDoğrusu:\n\nHangi kaynağa göre yanlış? (kitap ve sayfa ya da bağlantı):\n`;
  return `${YENI_BILDIRIM}?title=${encodeURIComponent(`Yanlış bilgi: ${sayfa}`)}&body=${encodeURIComponent(metin)}`;
}

function yanlisBildir(baslik: string, tarih: string, sekme = ''): string {
  const baglanti = `<a href="${temiz(bildirimAdresi(baslik, tarih, sekme))}" target="_blank" rel="noopener">Yanlış mı gördün?</a>`;
  return bolum('', `<p>${baglanti} GitHub hesabı gerekir, yazdığın herkese açık olur.</p>`, 'dip');
}

/** Telefonda simge, geniş ekranda söz görünür. Bağlantı kopyalanınca ikisi de değişir. */
const PAYLAS_DUGMESI = `<button type="button" class="paylas" data-git="paylas" aria-label="Bu sayfayı paylaş"><svg viewBox="0 0 18 18" aria-hidden="true"><path class="ok" d="M9 11V2M5.5 5L9 1.5 12.5 5M6 8H3.5v8h11V8H12"/><path class="tamam" d="M3 9.5l4 4 8-9"/></svg><span>Paylaş</span></button>`;

/** "Dünya / Bugün" yolu, "Geniş oku", "Paylaş" ve kapatma düğmesi. */
function ustYol(durum: Durum, savasAcik: boolean): string {
  const son = savasAcik ? `<button type="button" data-git="geri">${temiz(durum.ulke ?? 'Savaşlar')}</button>` : yilAdi(durum.yil);
  const genis = !savasAcik
    ? `<button type="button" class="genisDugme" data-git="genis">${durum.genis ? 'Daralt' : 'Geniş oku'}</button>`
    : '';
  return `<span><button type="button" data-git="dunya">Dünya</button><i>/</i>${son}</span>
    <span class="sag">${genis}${PAYLAS_DUGMESI}<button type="button" class="kapat" data-git="dunya" aria-label="Kapat ve dünyaya dön"><svg viewBox="0 0 18 18"><path d="M3 3l12 12M15 3L3 15"/></svg></button></span>`;
}

// ---------- Dönem ----------
const gelismeBasligi = (yil: number) => (yil === BUGUN ? 'Son yıllarda dünyada' : 'O yıllarda dünyada');

function donemSayfasi(yil: number, sekme: string, harita: YilHaritasi): string {
  if (sekme === 'Gazete') return '<section id="gazete" class="gazete"></section>'; // gazeteCiz doldurur
  const donem = donemBul(yil);
  if (sekme === 'Savaşlar') {
    return (
      savasListesiCiz(savasListesi(yil, null), '') + (donem.savasNotu ? `<section class="dip">${temiz(donem.savasNotu)}</section>` : '')
    );
  }
  if (sekme === 'Gündelik hayat' && donem.gundelikHayat) {
    const { bolumler, kaynaklar } = donem.gundelikHayat;
    return bolumler.map((b) => paragraflar(paragraflaraAyir(b.metin), b.baslik)).join('') + kaynakListesi(kaynaklar, 'Kaynaklar');
  }
  const onerilen = new Set(ulkeYazilari.filter((u) => u.yil === yil).map((u) => u.ad));
  for (const u of harita.buyuktenKucuge) {
    if (onerilen.size >= 14) break;
    if (!TOPLULUK.test(u.ad)) onerilen.add(u.ad);
  }
  return (
    gorselCiz(gorselBul(yil, null)) +
    paragraflar(donem.metin) +
    donemOzeti(yil) +
    blokCiz({ tur: 'olay', baslik: gelismeBasligi(yil), olaylar: donem.gelismeler, haritada: true }) +
    savasListesiCiz(savasListesi(yil, null), '', 'Dönemin savaşları', 4) +
    ulkeDugmeleri('Haritada bir yer seç', [...onerilen]) +
    (donem.kaynaklar ? kaynakListesi(donem.kaynaklar, 'Kaynaklar') : '') +
    haritaNotu(yil)
  );
}

/** src/model/donemOzeti.ts yazılınca kendiliğinden görünür. */
function donemOzeti(yil: number): string {
  try {
    const ozet = new DonemOzeti(donemBul(yil));
    const liste: Satir[] = [
      { ad: 'Yüzyıl', deger: ozet.yuzyil() },
      { ad: 'Önemli savaş', deger: String(ozet.savasSayisi()) },
      { ad: 'En çok savaşan', deger: ozet.enCokSavasan() }
    ];
    return rakamlar(liste);
  } catch {
    return '';
  }
}

// ---------- Ülke ----------
function ulkeSayfasi(durum: Durum, sekme: string, yazi: UlkeYazisi | undefined, harita: YilHaritasi): string {
  const savaslar = savasListesi(durum.yil, durum.ulke);
  const kaynakDugmesi = yazi ? '<section class="dip"><button type="button" data-sekme="Kaynaklar">Kaynakları gör</button></section>' : '';
  if (sekme === 'Savaşlar') return savasListesiCiz(savaslar, 'Bu dönemde bu ülke için henüz savaş eklenmedi.') + kaynakDugmesi;
  if (sekme === 'Kaynaklar' && yazi) return kaynaklar(yazi);

  const gecmis = `<section id="gecmis">${gecmisCiz(durum.yil)}</section>`; // adları gecmisAdlari bulur
  let html = sekme === 'Özet' ? gorselCiz(gorselBul(durum.yil, durum.ulke)) : '';
  if (yazi) {
    const bloklar = [...(yazi.sekmeler[sekme] ?? [])].sort((a, b) => Number(b.tur === 'rakam') - Number(a.tur === 'rakam')); // rakamlar üstte
    html += bloklar.map(blokCiz).join('');
  } else if (sekme === 'Özet') {
    html += gecmis;
    const komsular = komsuAdlari(durum.ulke!, harita);
    if (komsular.length) html += ulkeDugmeleri('Kara komşuları', komsular);
  }
  if (sekme === 'Coğrafya') {
    const komsular = komsuAdlari(durum.ulke!, harita);
    html += komsular.length ? ulkeDugmeleri('Kara komşuları', komsular) : paragraflar(['Haritada kara komşusu görünmüyor.']);
  }
  if (sekme === 'Özet') {
    html += savasListesiCiz(savaslar, '', yazi ? 'Savaşları' : 'Bu dönemdeki savaşları', 3);
    if (yazi) html += gecmis;
    else {
      html += blokCiz({ tur: 'olay', baslik: gelismeBasligi(durum.yil), olaylar: donemBul(durum.yil).gelismeler });
      html += paragraflar(['Bu ülkenin ayrıntılı yazısı henüz eklenmedi.']) + haritaNotu(durum.yil);
    }
    return html + kaynakDugmesi;
  }
  return html + kaynakDugmesi + devamCiz(ulkedenDevam(durum.yil, durum.ulke!, buyukKomsular(durum.ulke!, harita)));
}

/** Haritada devleti olmayan yer. Bölgenin kendi yazısı henüz yoksa bunun ne anlama geldiği anlatılır. */
function adsizYerSayfasi(yil: number, yer: AdsizYer | undefined): string {
  const metin = yer?.metin ?? [
    'Haritada burada bir devletin sınırı görünmüyor. Bu, buranın boş olduğu anlamına gelmez.',
    'Dünyanın pek çok yerinde insanlar göçebe topluluklar, kabileler, köyler ya da küçük beylikler hâlinde yaşıyordu. Bazılarının nereye kadar uzandığını gösteren bir kayıt kalmadı, bazılarını da kullandığımız harita çizmiyor.',
    'Antarktika gibi birkaç yer ise gerçekten ıssızdı. Bu bölgenin kendi yazısı henüz eklenmedi.'
  ];
  return (
    paragraflar(metin, 'Burası boş muydu?') +
    (yer ? kaynakListesi(yer.kaynaklar, 'Kaynaklar') : '') +
    `<section id="gecmis">${gecmisCiz(yil)}</section>` + // adları gecmisAdlari bulur
    haritaNotu(yil)
  );
}

/** Kara komşuları, büyükten küçüğe. */
function buyukKomsular(ulke: string, harita: YilHaritasi): string[] {
  const komsular = harita.ulkeler.filter((u) => u.ad === ulke).flatMap((u) => u.komsular.map((i) => harita.ulkeler[i]));
  const sirali = komsular.filter((u) => u.ad !== ulke).sort((a, b) => b.alan - a.alan);
  return [...new Set(sirali.map((u) => u.ad))];
}
const komsuAdlari = (ulke: string, harita: YilHaritasi) => buyukKomsular(ulke, harita).sort((a, b) => a.localeCompare(b, 'tr'));

function kaynakListesi(kaynaklar: Kaynak[], baslik: string): string {
  const liste = kaynaklar.map((k) => ({
    ad: k.karsilastirildi ? 'Karşılaştırıldı' : 'Kontrol edilecek',
    deger: k.ad,
    not: k.not,
    adres: k.adres
  }));
  return satirlar(liste, baslik);
}

function kaynaklar(yazi: UlkeYazisi): string {
  const aciklama: Satir[] = [
    { ad: 'Kayıtlı', deger: 'Belgesi var', not: 'Yazılı kayıt ya da resmî veri var.' },
    { ad: 'Tahmin', deger: 'Hesaplanmış', not: 'Araştırmacıların hesabı, aralık değişebilir.' },
    { ad: 'Tartışmalı', deger: 'Görüş ayrılığı var', not: 'Kaynaklar ya da taraflar aynı fikirde değil.' }
  ];
  return kaynakListesi(yazi.kaynaklar, 'Kullanılan kaynaklar') + satirlar(aciklama, 'Bilgilerin yanındaki sözler');
}

/** Her yılın satırı baştan yazılır, adlar gelince sayfa kaymaz. */
export function gecmisCiz(secilenYil: number, adlar?: Map<number, string>): string {
  const satir = [...YILLAR].reverse().map((yil) => {
    const secili = yil === secilenYil ? ' aria-current="true"' : '';
    return `<button type="button" data-yil="${yil}"${secili}><b>${yilAdi(yil)}</b><span>${temiz(adlar?.get(yil))}</span></button>`;
  });
  return `<h3>Bu topraklarda kimler vardı?</h3><div class="gecmis">${satir.join('')}</div>`;
}

/** Seçilen noktada her yıl hangi devlet vardı? Bütün yılların haritası gerektiği için sonradan yüklenir. */
export async function gecmisAdlari(nokta: Konum): Promise<Map<number, string>> {
  const adBul = async (yil: number): Promise<[number, string]> => {
    const harita = await haritaAl(yil).catch(() => null); // internetsizken yalnız inmiş yıllar bilinir
    return [yil, harita ? (ulkeBul(harita, nokta)?.ad ?? 'Haritada gösterilmiyor') : 'Haritası açılamadı'];
  };
  return new Map(await Promise.all(YILLAR.map(adBul)));
}

// ---------- Savaş ----------
function savasSayfasi(savas: Savas): string {
  const evreVar = savas.evreler.length > 0;
  const { a, b } = savas.taraflar;
  const kaynakVar = !!savas.kaynaklar?.length;
  const kaynakBekliyor = !kaynakVar && savas.kesinlik !== 'guncel';
  // "Kayıtlı" belgesi var demektir, kaynağı gösterilmeyen savaşta söylenmez
  const kesinlik =
    kaynakBekliyor && savas.kesinlik === 'kayitli' ? '' : `${KESINLIK_ADI[savas.kesinlik]}. ${KESINLIK_NOTU[savas.kesinlik]}`;
  const notlar = [
    savas.not,
    evreVar &&
      'Oklar yönü anlatan sadeleştirilmiş çizimlerdir, birliklerin kesin yolunu göstermez. Yakın plan harita bugünkü kıyılara ve kabartmaya dayanır (Mapzen Terrain Tiles).',
    kesinlik + (kaynakBekliyor ? 'Kaynağı henüz eklenmedi.' : '')
  ].filter((n): n is string => !!n);
  return (
    bolum('', `<div class="taraf"><b>${temiz(a.ad)}</b><b>${temiz(b.ad)}</b></div>`) +
    (evreVar ? '<section id="evre"></section>' : '') + // evreleriCiz doldurur
    satirlar([
      { ad: 'Sonuç', deger: savas.sonuc },
      { ad: 'Yer', deger: savas.yerAdi },
      { ad: 'Tarih', deger: savas.tarih }
    ]) +
    paragraflar(paragraflaraAyir(savas.neOldu), 'Ne oldu?') +
    paragraflar(paragraflaraAyir(savas.nedenOnemli), 'Neden önemli?') +
    (kaynakVar ? kaynakListesi(savas.kaynaklar!, 'Kaynaklar') : '') +
    bolum('', notlar.map((n) => `<p>${temiz(n)}</p>`).join(''), 'dip')
  );
}

export function evreleriCiz(evreler: Evre[], secilen: number, oynuyor: boolean): string {
  const satir = evreler.map((e, i) => {
    const sinif = i === secilen ? 'simdi' : i < secilen ? 'gecti' : '';
    return `<li class="${sinif}"><button type="button" data-evre="${i}"${i === secilen ? ' aria-current="step"' : ''}>
      <i>${i + 1}</i><span><time>${temiz(e.tarih)}</time><b>${temiz(e.ad)}</b></span></button>${
        i === secilen
          ? paragraflaraAyir(e.metin)
              .map((p) => `<p>${temiz(p)}</p>`)
              .join('')
          : ''
      }</li>`;
  });
  return `<h3>Savaşın evreleri</h3><ol>${satir.join('')}</ol><div class="adim">
    <button type="button" data-evre="${secilen - 1}"${secilen > 0 ? '' : ' disabled'}>Önceki evre</button>
    <button type="button" data-evre="${secilen + 1}"${secilen < evreler.length - 1 ? '' : ' disabled'}>Sonraki evre</button>
    <button type="button" data-git="oynat">${oynuyor ? 'Durdur' : 'Sırayla göster'}</button></div>`;
}
