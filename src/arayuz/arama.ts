import { donemler } from '../model/depo';
import type { Savas } from '../model/turler';
import { yilAdi } from '../model/yil';
import type { Bakis } from '../kure/geometri';
import type { HaritaUlkesi, YilHaritasi } from '../kure/veri';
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
  ulke(ulke: HaritaUlkesi): void;
  savas(yil: number, savas: Savas): void;
  kita(bakis: Bakis): void;
}
interface Oneri {
  ad: string;
  aciklama: string;
  sec: () => void;
}

const kucuk = (yazi: string) => yazi.toLocaleLowerCase('tr');

export class Arama {
  private oneriler: Oneri[] = [];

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
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (kutu.value.trim()) this.sec(0);
    });
    liste.addEventListener('click', (e) => {
      const dugme = (e.target as Element).closest<HTMLElement>('[data-oneri]');
      if (dugme) this.sec(Number(dugme.dataset.oneri));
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
  }

  private sec(i: number): void {
    const oneri = this.oneriler[i];
    if (!oneri) return;
    this.kapat();
    this.kutu.value = '';
    this.kutu.blur();
    oneri.sec();
  }

  private ara(): void {
    const aranan = kucuk(this.kutu.value.trim());
    this.oneriler = aranan ? this.bul(aranan) : this.kitalar('');
    const satirlar = this.oneriler.map(
      (o, i) =>
        `<button type="button" data-oneri="${i}"${aranan && i === 0 ? ' class="ilk"' : ''}>${temiz(o.ad)}<span>${temiz(o.aciklama)}</span></button>`
    );
    this.liste.innerHTML = satirlar.join('') || '<p>Bu dönemde bulunamadı. Başka bir dönem seçip yeniden dene.</p>';
    this.liste.hidden = false;
  }

  private bul(aranan: string): Oneri[] {
    // Aranan söz adın başına ne kadar yakınsa o kadar önde
    const uygun = (o: Oneri) => kucuk(o.ad).includes(aranan);
    const sirala = (a: Oneri, b: Oneri) => kucuk(a.ad).indexOf(aranan) - kucuk(b.ad).indexOf(aranan) || a.ad.length - b.ad.length;
    const ulkeler = this.ulkeler().filter(uygun).sort(sirala).slice(0, 5);
    const savaslar = donemler
      .flatMap((d) => d.savaslar.map((s): Oneri => ({ ad: s.ad, aciklama: s.tarih, sec: () => this.olaylar.savas(d.yil, s) })))
      .filter(uygun)
      .sort(sirala)
      .slice(0, 4);
    const basindaMi = (o: Oneri) => Number(kucuk(o.ad).startsWith(aranan));
    return [...ulkeler, ...savaslar, ...this.kitalar(aranan)].slice(0, 8).sort((a, b) => basindaMi(b) - basindaMi(a));
  }

  private ulkeler(): Oneri[] {
    const harita = this.harita();
    if (!harita) return [];
    const tek = new Map<string, HaritaUlkesi>(); // aynı adlı parçalardan en büyüğü
    for (const u of harita.buyuktenKucuge) if (!tek.has(u.ad)) tek.set(u.ad, u);
    return [...tek.values()].map((u) => ({ ad: u.ad, aciklama: yilAdi(harita.yil), sec: () => this.olaylar.ulke(u) }));
  }

  private kitalar(aranan: string): Oneri[] {
    return KITALAR.filter(([ad]) => kucuk(ad).includes(aranan)).map(([ad, bakis]) => ({
      ad,
      aciklama: 'Kıta',
      sec: () => this.olaylar.kita(bakis)
    }));
  }
}
