import { benzerleriBul, dizindeAra, type Sonuc } from '../model/aramaDizini';
import { BUGUN } from '../model/depo';
import type { Savas } from '../model/turler';
import { yilAdi } from '../model/yil';
import type { Bakis } from '../kure/geometri';
import type { YilHaritasi } from '../kure/veri';
import { temiz } from './html';

const KITALAR: [string, Bakis][] = [
  ['Avrupa', { lon: 15, lat: 50, k: 2.4 }],
  ['Asya', { lon: 90, lat: 38, k: 1.4 }],
  ['Afrika', { lon: 19, lat: 3, k: 1.5 }],
  ['Kuzey Amerika', { lon: -98, lat: 45, k: 1.5 }],
  ['Güney Amerika', { lon: -60, lat: -20, k: 1.6 }],
  ['Okyanusya', { lon: 140, lat: -24, k: 1.9 }]
];

/** Bir öneri seçilince ne olacağını uygulama belirler. */
export interface AramaOlaylari {
  ulke(yil: number, ad: string): void;
  savas(yil: number, savas: Savas): void;
  kita(bakis: Bakis): void;
}

const KITA_SONUCLARI = KITALAR.map(([ad]): Sonuc => ({ tur: 'kita', ad, ilgili: false }));

export class Arama {
  private oneriler: Sonuc[] = [];
  /** Enter'a basınca açılacak önerinin sırası. Seçili öneri yoksa -1. */
  private secili = -1;

  constructor(
    private form: HTMLFormElement,
    private kutu: HTMLInputElement,
    private liste: HTMLElement,
    private harita: () => YilHaritasi | null,
    private olaylar: AramaOlaylari
  ) {
    kutu.addEventListener('input', () => this.ara());
    kutu.addEventListener('focus', () => {
      form.classList.add('acik'); // telefonda kutu bütün satıra yayılır
      this.ara();
    });
    kutu.addEventListener('keydown', (e) => this.tusaBasildi(e));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (this.acik) this.ac(this.secili);
    });
    liste.addEventListener('click', (e) => {
      const dugme = (e.target as Element).closest<HTMLElement>('[data-oneri]');
      if (dugme) this.ac(Number(dugme.dataset.oneri));
    });
    document.addEventListener('click', (e) => {
      if (!form.contains(e.target as Node)) this.kapat();
    });
  }

  get acik(): boolean {
    return !this.liste.hidden;
  }
  kapat(): void {
    this.liste.hidden = true;
    this.form.classList.remove('acik');
    this.kutu.setAttribute('aria-expanded', 'false');
    this.kutu.removeAttribute('aria-activedescendant');
  }

  /** İlk harita indi, artık oradaki ülkeler de bulunur. */
  haritaGeldi(): void {
    if (this.acik) this.ara();
  }

  private tusaBasildi(e: KeyboardEvent): void {
    if (e.key === 'Tab') this.kapat();
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault(); // imleç kutunun başına ya da sonuna kaçmasın
    if (!this.acik) return this.ara();
    const adet = this.oneriler.length;
    if (e.key === 'ArrowDown') this.sec((this.secili + 1) % adet);
    else this.sec(this.secili > 0 ? this.secili - 1 : adet - 1);
  }

  private sec(i: number): void {
    this.secili = i;
    this.liste.querySelectorAll('[data-oneri]').forEach((d, sira) => {
      d.setAttribute('aria-selected', String(sira === i));
      if (sira === i) d.scrollIntoView({ block: 'nearest' });
    });
    if (i < 0) this.kutu.removeAttribute('aria-activedescendant');
    else this.kutu.setAttribute('aria-activedescendant', `oneri-${i}`);
  }

  private ac(i: number): void {
    const oneri = this.oneriler[i];
    if (!oneri) return;
    this.kapat();
    this.kutu.value = '';
    this.kutu.blur();
    if (oneri.tur === 'ulke') this.olaylar.ulke(oneri.yillar[0], oneri.ad);
    else if (oneri.tur === 'savas') this.olaylar.savas(oneri.yil, oneri.savas);
    else this.olaylar.kita(KITALAR.find(([ad]) => ad === oneri.ad)![1]);
  }

  private ara(): void {
    const sorgu = this.kutu.value.trim();
    const harita = this.harita();
    const adlar = [...new Set(harita?.buyuktenKucuge.map((u) => u.ad))];
    // Yazılar ve savaşlar harita inmeden de bulunur
    const kitalar = KITALAR.map(([ad]) => ad);
    let bulunan = dizindeAra(sorgu, harita?.yil ?? BUGUN, adlar, kitalar);
    let yok = '';
    if (sorgu && !bulunan.length) {
      if (harita) bulunan = benzerleriBul(sorgu, harita.yil, adlar, kitalar);
      yok = !harita
        ? 'Bunu henüz bulamadık. Harita açılınca yeniden bakılacak.'
        : bulunan.length
          ? 'Bunu bulamadık. Şunu mu arıyordun?'
          : 'Bunu bulamadık. Daha kısa yazmayı dene ya da bir kıtadan başla.';
    }
    this.oneriler = bulunan.length ? bulunan : KITA_SONUCLARI;
    const satirlar = this.oneriler.map(
      (o, i) =>
        `<button type="button" role="option" tabindex="-1" id="oneri-${i}" data-oneri="${i}">${temiz(o.ad)}<span>${aciklama(o)}</span></button>`
    );
    this.liste.innerHTML = `${yok && `<p role="status">${yok}</p>`}<div role="listbox" id="oneriListesi" aria-label="Öneriler">${satirlar.join('')}</div>`;
    this.liste.hidden = false;
    this.kutu.setAttribute('aria-expanded', 'true');
    this.sec(bulunan.length ? 0 : -1);
  }
}

/** Adın yanındaki yazı. Ülkede açılacak yıl kalın, yazısı olan öteki yıllar arkasındadır. Açılacak yılın yazısı yoksa söylenir. */
function aciklama(o: Sonuc): string {
  const ilgili = o.ilgili ? 'ilgili, ' : '';
  if (o.tur === 'kita') return 'Kıta';
  if (o.tur === 'savas') return ilgili + temiz(o.savas.tarih);
  const [ilk, ...oteki] = o.yillar.map(yilAdi);
  return ilgili + [`<b>${ilk}</b>${o.yazili ? '' : ' yalnız haritada'}`, ...oteki].join(', ');
}
