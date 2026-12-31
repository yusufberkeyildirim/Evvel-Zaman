// Açık sayfanın adı ve adresi, bir de bunları telefonun paylaşma penceresine ya da panoya veren düğme.
import { adresYaz, SITE } from '../model/adres';
import { BUGUN, donemBul, savasBul } from '../model/depo';
import { GAZETE_GUNLERI, gunAdi } from '../model/gazete';
import { yilAdi, yilYaz } from '../model/yil';
import type { Durum } from './durum';
import { acikSekme, adsizYerinAdi } from './sayfalar';

/** Ekrandaki gazetenin günü, gazete açık değilse null. */
export function gazeteninGunu({ yil, donemAcik, ulke, savasId, sekme, gazeteGunu }: Durum): string | null {
  const acik = yil === BUGUN && donemAcik && !ulke && !savasId && sekme === 'Gazete';
  return acik ? (gazeteGunu ?? GAZETE_GUNLERI[GAZETE_GUNLERI.length - 1]) : null;
}

export function sayfaninAdresi(durum: Durum): string {
  return adresYaz({
    ...durum,
    yer: durum.adsizYer ? durum.nokta : null,
    sekme: durum.ulke || durum.donemAcik ? acikSekme(durum) : '',
    gazeteGunu: gazeteninGunu(durum)
  });
}

/** "Mohaç Savaşı, 1526". Bugünün sayfalarında tarih yalnız istenirse yazılır, dünya haritasının adı yoktur. */
export function sayfaninAdi(durum: Durum, bugununYili = false): string {
  const { yil, ulke, savasId, adsizYer, nokta, donemAcik } = durum;
  const savas = savasBul(yil, savasId);
  const gun = gazeteninGunu(durum);
  if (savas) return `${savas.ad}, ${savas.tarih}`;
  if (gun) return `Günün gazetesi, ${gunAdi(gun)}${bugununYili ? ` ${gun.slice(0, 4)}` : ''}`;
  const ad = ulke ?? (adsizYer && nokta ? adsizYerinAdi(yil, nokta) : donemAcik ? donemBul(yil).baslik : '');
  const tarih = bugununYili ? yilYaz(yil) : yil === BUGUN ? '' : yilAdi(yil);
  return [ad, tarih].filter(Boolean).join(', ');
}

/** Ad metinde de yazılır, çünkü bazı uygulamalar "title" kısmını göstermez ve bağlantının kartı her sayfada aynıdır. */
export function paylasilacak(durum: Durum): Required<Pick<ShareData, 'title' | 'text' | 'url'>> {
  const ad = sayfaninAdi(durum, true);
  return { title: ad, text: ad, url: SITE + sayfaninAdresi(durum) };
}

/** Paylaşma penceresini açar, yoksa bağlantıyı kopyalar. Pencere yalnızca dokunuşun içinde açılabilir, öncesinde beklenmemeli. */
export async function paylas(bilgi: ReturnType<typeof paylasilacak>): Promise<'pencere' | 'kopyalandi' | 'olmadi'> {
  if (navigator.share) {
    try {
      await navigator.share(bilgi);
      return 'pencere';
    } catch (hata) {
      // Okur vazgeçti ya da düğmeye iki kez bastı, pencere zaten açık
      if (['AbortError', 'InvalidStateError'].includes((hata as Error).name)) return 'pencere';
    }
  }
  try {
    await navigator.clipboard.writeText(bilgi.url);
    return 'kopyalandi';
  } catch {
    return 'olmadi';
  }
}
