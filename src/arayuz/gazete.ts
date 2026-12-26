// "Gazete" sekmesi: seçilen günün haberleri, kaynakları ve günler arasında gezme düğmeleri.
import { GAZETE_GUNLERI, gunAdi, type Gazete, type Haber } from '../model/gazete';
import { paragraflaraAyir, temiz } from './html';
import './gazete.css';

export function gazeteCiz(gazete: Gazete): string {
  const sira = GAZETE_GUNLERI.indexOf(gazete.tarih);
  return `<header><h3>${gunAdi(gazete.tarih, true)}</h3><nav aria-label="Gazetenin günleri">
      ${gunDugmesi('Önceki gün', GAZETE_GUNLERI[sira - 1])}${gunDugmesi('Sonraki gün', GAZETE_GUNLERI[sira + 1])}
    </nav></header>
    ${gazete.haberler.map(haberCiz).join('')}
    <p class="dip">Haberler kaynaklarından özetlenir. Olaylar sürerken sayılar değişebilir.</p>`;
}

function gunDugmesi(yazi: string, gun: string | undefined): string {
  return `<button type="button" ${gun ? `data-gun="${gun}" title="${gunAdi(gun)}"` : 'disabled'}>${yazi}</button>`;
}

function haberCiz(haber: Haber, sira: number): string {
  const baslik = haber.yer
    ? `<button type="button" data-olay="${sira}" aria-pressed="false"><small>${temiz(haber.yer.ad)}, haritada göster</small><b>${temiz(haber.baslik)}</b></button>`
    : `<b>${temiz(haber.baslik)}</b>`;
  const kaynaklar = haber.kaynaklar.map((k) => `<a href="${temiz(k.adres)}" target="_blank" rel="noopener">${temiz(k.ad)}</a>`);
  return `<article><h4>${baslik}</h4>
    ${paragraflaraAyir(haber.metin)
      .map((p) => `<p>${temiz(p)}</p>`)
      .join('')}
    ${haber.not ? `<p class="haberNotu">${temiz(haber.not)}</p>` : ''}
    <p class="haberKaynagi">Kaynak: ${kaynaklar.join(' · ')}</p></article>`;
}
