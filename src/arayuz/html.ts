// Sayfa parçalarını yazıya (HTML) çeviren küçük yardımcılar.
import type { Devam } from '../model/devam';
import type { Blok, Gorsel, Kesinlik, Satir, Savas } from '../model/turler';

export const OK_SIMGESI = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M7 4l5 5-5 5"/></svg>';
export const KESINLIK_ADI: Record<Kesinlik, string> = {
  kayitli: 'Kayıtlı',
  tahmin: 'Tahmin',
  tartismali: 'Tartışmalı',
  guncel: 'Güncel haber'
};

/** Yazının içindeki <, > gibi işaretler HTML sanılmasın diye çevrilir. JSON'dan gelen her yazı buradan geçmeli. */
export function temiz(yazi: string | undefined): string {
  const karsilik: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
  return (yazi ?? '').replace(/[&<>"]/g, (harf) => karsilik[harf]);
}

export function bolum(baslik: string | undefined, icerik: string, sinif = ''): string {
  return `<section class="${sinif}">${baslik ? `<h3>${temiz(baslik)}</h3>` : ''}${icerik}</section>`;
}

export function paragraflar(yazilar: string[], baslik?: string): string {
  return bolum(baslik, yazilar.map((y) => `<p>${temiz(y)}</p>`).join(''), 'metin');
}

/** Tek yazının içindeki boş satırlar paragrafları ayırır. */
export function paragraflaraAyir(yazi: string): string[] {
  return yazi.split(/\n\s*\n/).filter((p) => p.trim());
}

/** Resim, altında açıklaması ve sahibi. Dik resimler dar durur, açıklama yanına geçer. */
export function gorselCiz(g: Gorsel | undefined): string {
  if (!g) return '';
  const baglanti = (adres: string, yazi: string) => `<a href="${temiz(adres)}" target="_blank" rel="noopener">${temiz(yazi)}</a>`;
  const lisans = g.lisansAdresi ? baglanti(g.lisansAdresi, g.lisans) : temiz(g.lisans);
  return `<figure class="gorsel${g.boy > g.en ? ' dik' : ''}">
    <img src="./gorsel/${temiz(g.dosya)}" width="${g.en}" height="${g.boy}" alt="${temiz(g.alt)}" decoding="async">
    <figcaption>${temiz(g.aciklama)}<small>${baglanti(g.adres, g.yapan)}, ${lisans}</small></figcaption></figure>`;
}

/** Yan yana duran büyük rakamlar. */
export function rakamlar(liste: Satir[], baslik?: string): string {
  return satirlar(liste, baslik, 'rakamlar');
}

export function satirlar(liste: (Satir & { adres?: string })[], baslik?: string, sinif = ''): string {
  const satir = (s: (typeof liste)[number]) => {
    const kesinlik = s.kesinlik ?? 'kayitli';
    // Karşılaştırılmamış bilgiye "Kayıtlı" denmez
    const karsilastirilmadi = kesinlik === 'kayitli' && s.kaynak?.startsWith('Genel bilgi');
    const kaynak = karsilastirilmadi
      ? `<small>${temiz(s.kaynak)}</small>`
      : s.kaynak
        ? `<small><i class="${kesinlik}"></i>${kesinlik === 'kayitli' ? 'Kayıtlı bilgi' : KESINLIK_ADI[kesinlik]}: ${temiz(s.kaynak)}</small>`
        : '';
    const deger = s.adres?.startsWith('https://')
      ? `<a href="${temiz(s.adres)}" target="_blank" rel="noopener">${temiz(s.deger)}</a>`
      : temiz(s.deger);
    const uzun = s.deger.length > 14 ? ' class="uzun"' : ''; // büyük rakam boyunda satırı taşırmasın
    return `<div${uzun}><dt>${temiz(s.ad)}</dt><dd><b>${deger}</b>${temiz(s.not)}${kaynak}</dd></div>`;
  };
  return bolum(baslik, `<dl class="kunye ${sinif}">${liste.map(satir).join('')}</dl>`, sinif === 'rakamlar' ? 'rakam' : '');
}

/** İçerik dosyasındaki bir bloğu türüne göre çizer. Yeni bir blok türü eklersen burada da bir "case" gerekir. */
export function blokCiz(blok: Blok): string {
  switch (blok.tur) {
    case 'metin':
      return paragraflar(blok.paragraflar, blok.baslik);
    case 'rakam':
      return rakamlar(blok.satirlar, blok.baslik);
    case 'satir':
      return satirlar(blok.satirlar, blok.baslik);
    case 'guc': {
      const kutular = blok.satirlar.map((s) => `<div><dt>${temiz(s.ad)}</dt><dd><b>${temiz(s.deger)}</b>${temiz(s.not)}</dd></div>`);
      return bolum(blok.baslik, `<dl class="guc">${kutular.join('')}</dl>`);
    }
    case 'cubuk': {
      const enBuyuk = Math.max(...blok.cubuklar.map((c) => c.deger));
      const cubuklar = blok.cubuklar.map(
        (c) =>
          `<div><span>${temiz(c.ad)}</span><i style="width:${((c.deger / enBuyuk) * 100).toFixed(1)}%"></i><b>${temiz(c.yazi)}</b></div>`
      );
      return bolum(blok.baslik, `${cubuklar.join('')}<small>Kaynak: ${temiz(blok.kaynak)}</small>`, 'cubuk');
    }
    case 'olay': {
      const olaylar = blok.olaylar.map((o, i) => {
        const icerik = `<time>${temiz(o.tarih)}</time><span>${temiz(o.metin)}`;
        return blok.haritada && o.yer
          ? `<button type="button" class="olay" data-olay="${i}" aria-pressed="false">${icerik}<small>${temiz(o.yer.ad)}</small></span>${OK_SIMGESI}</button>`
          : `<div class="olay">${icerik}</span></div>`;
      });
      return bolum(blok.baslik, `<div class="liste">${olaylar.join('')}</div>`);
    }
  }
}

/** baslik ve enCok, listenin yalnızca başını özet sayfasında göstermek içindir. */
export function savasListesiCiz(savaslar: Savas[], bosYazi: string, baslik = '', enCok = Infinity): string {
  if (!savaslar.length) return bosYazi && paragraflar([bosYazi]);
  const dugmeler = savaslar
    .slice(0, enCok)
    .map(
      (s) =>
        `<button type="button" data-savas="${temiz(s.id)}"><time>${temiz(s.tarih)}</time><span><b>${temiz(s.ad)}</b>${temiz(s.sonuc)}</span>${OK_SIMGESI}</button>`
    );
  const kalan =
    savaslar.length > enCok
      ? `<button type="button" class="tumu" data-sekme="Savaşlar">${savaslar.length} savaşın hepsini gör</button>`
      : '';
  return bolum(baslik, `<div class="liste">${dugmeler.join('')}</div>${kalan}`);
}

/** "Buradan devam et" düğmeleri. */
export function devamCiz(liste: Devam[]): string {
  const veri = (d: Devam) =>
    d.tur === 'ulke'
      ? `data-ulke="${temiz(d.ad)}" data-yil="${d.yil}"`
      : d.tur === 'savas'
        ? `data-savas="${temiz(d.id)}"`
        : 'data-git="donem"';
  const dugmeler = liste.map(
    (d) => `<button type="button" ${veri(d)}><span>${temiz(d.soz)}: <b>${temiz(d.ad)}</b></span>${OK_SIMGESI}</button>`
  );
  return bolum('Buradan devam et', `<div class="liste">${dugmeler.join('')}</div>`, 'devam');
}

export function ulkeDugmeleri(baslik: string, adlar: string[]): string {
  const dugmeler = adlar.map((ad) => `<button type="button" data-ulke="${temiz(ad)}">${temiz(ad)}</button>`);
  return bolum(baslik, `<div class="cip">${dugmeler.join('')}</div>`);
}
