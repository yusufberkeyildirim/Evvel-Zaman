// Sayfa parçalarını yazıya (HTML) çeviren küçük yardımcılar.
import type { Blok, Kesinlik, Satir, Savas } from '../model/turler';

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

export function satirlar(liste: (Satir & { adres?: string })[], baslik?: string): string {
  const satir = (s: (typeof liste)[number]) => {
    const kesinlik = s.kesinlik ?? 'kayitli';
    const kaynak = s.kaynak
      ? `<small><i class="${kesinlik}"></i>${kesinlik === 'kayitli' ? 'Kayıtlı bilgi' : KESINLIK_ADI[kesinlik]}: ${temiz(s.kaynak)}</small>`
      : '';
    const deger = s.adres?.startsWith('https://')
      ? `<a href="${temiz(s.adres)}" target="_blank" rel="noopener">${temiz(s.deger)}</a>`
      : temiz(s.deger);
    return `<div><dt>${temiz(s.ad)}</dt><dd><b>${deger}</b>${temiz(s.not)}${kaynak}</dd></div>`;
  };
  return bolum(baslik, `<dl class="kunye">${liste.map(satir).join('')}</dl>`);
}

/** İçerik dosyasındaki bir bloğu türüne göre çizer. Yeni bir blok türü eklersen burada da bir "case" gerekir. */
export function blokCiz(blok: Blok): string {
  switch (blok.tur) {
    case 'metin':
      return paragraflar(blok.paragraflar, blok.baslik);
    case 'rakam':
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
      const olaylar = blok.olaylar.map((o) => `<div class="olay"><time>${temiz(o.tarih)}</time><span>${temiz(o.metin)}</span></div>`);
      return bolum(blok.baslik, `<div class="liste">${olaylar.join('')}</div>`);
    }
  }
}

export function savasListesiCiz(savaslar: Savas[], bosYazi: string): string {
  if (!savaslar.length) return paragraflar([bosYazi]);
  const dugmeler = savaslar.map(
    (s) =>
      `<button type="button" data-savas="${temiz(s.id)}"><time>${temiz(s.tarih)}</time><span><b>${temiz(s.ad)}</b>${temiz(s.sonuc)}</span>${OK_SIMGESI}</button>`
  );
  return bolum('', `<div class="liste">${dugmeler.join('')}</div>`);
}

export function ulkeDugmeleri(baslik: string, adlar: string[]): string {
  const dugmeler = adlar.map((ad) => `<button type="button" data-ulke="${temiz(ad)}">${temiz(ad)}</button>`);
  return bolum(baslik, `<div class="cip">${dugmeler.join('')}</div>`);
}
