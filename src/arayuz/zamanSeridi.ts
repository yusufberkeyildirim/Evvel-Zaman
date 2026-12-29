// Üstteki zaman şeridi: yıllar yatay kayar, ortaya gelen yıl seçilir.
import { donemler, YILLAR } from '../model/depo';
import { yilAdi } from '../model/yil';
import { sinirla } from '../kure/geometri';
import { temiz } from './html';

/** Bir yılın şeritte kapladığı genişlik. stil.css içindeki .serit button genişliğiyle aynı olmalı. */
const YIL_GENISLIGI = 132;
/** Çağların adı yazılmaz, cetvel o çağa gelince renginden belli olur (stil.css, --cag). */
const CAGLAR = [...new Set(donemler.map((d) => d.cag))];

interface Surukleme {
  basX: number;
  basKayma: number;
  sonX: number;
  hiz: number;
  oynadi: boolean;
}

export class ZamanSeridi {
  /** En son istenen yıl. Harita yüklenirken art arda basılırsa sayım buradan sürer. */
  private hedef = YILLAR[YILLAR.length - 1];
  private surukleme: Surukleme | null = null;
  private durmaSayaci = 0;
  private sonTeker = 0;
  private sonBirakma = -999;
  private acildi = false;
  /** Şeridi okur mu kaydırıyor, yoksa seçilen yıla kendiliğinden mi gidiyor? */
  private elleKayiyor = false;

  constructor(
    private serit: HTMLElement,
    private onceki: HTMLButtonElement,
    private sonraki: HTMLButtonElement,
    private yilSecildi: (yil: number) => void,
    private ayniYilaBasildi: () => void
  ) {
    serit.innerHTML = donemler
      .map(
        (d) =>
          `<button type="button" tabindex="-1" data-cag="${CAGLAR.indexOf(d.cag)}" data-serit-yil="${d.yil}"><b>${yilAdi(d.yil)}</b><span>${temiz(d.kisaAd)}</span></button>`
      )
      .join('');
    serit.setAttribute('aria-valuemax', String(YILLAR.length - 1));
    onceki.addEventListener('click', () => this.adimla(-1));
    sonraki.addEventListener('click', () => this.adimla(1));
    serit.addEventListener('click', (e) => this.tiklandi(e));
    serit.addEventListener('scroll', () => this.kaydi(), { passive: true });
    serit.addEventListener('wheel', (e) => this.tekerDondu(e), { passive: false });
    serit.addEventListener('keydown', (e) => this.tusaBasildi(e));
    serit.addEventListener('pointerdown', () => (this.elleKayiyor = true));
    this.surukleyiDinle();
  }

  /** Şeridi verilen yıla getirir, yıl seçildi olayı göndermez. */
  goster(yil: number): void {
    this.hedef = yil;
    this.elleKayiyor = false;
    const i = YILLAR.indexOf(yil);
    this.onceki.disabled = i === 0;
    this.sonraki.disabled = i === YILLAR.length - 1;
    this.serit.setAttribute('aria-valuenow', String(i));
    this.serit.setAttribute('aria-valuetext', `${yilAdi(yil)}, ${donemler[i].kisaAd}`);
    const sol = i * YIL_GENISLIGI;
    const yumusak = this.acildi && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (Math.abs(this.serit.scrollLeft - sol) > 1) this.serit.scrollTo({ left: sol, behavior: yumusak ? 'smooth' : 'instant' });
    this.acildi = true;
    this.ortadakiniIsaretle();
  }

  private adimla(adim: number): void {
    const yil = YILLAR[YILLAR.indexOf(this.hedef) + adim];
    if (yil !== undefined) this.yilSecildi(yil);
  }

  private siraBul(kayma: number): number {
    return sinirla(Math.round(kayma / YIL_GENISLIGI), 0, YILLAR.length - 1);
  }

  private ortadakiniIsaretle(): void {
    const orta = this.siraBul(this.serit.scrollLeft);
    this.serit.parentElement!.dataset.cag = String(CAGLAR.indexOf(donemler[orta].cag));
    [...this.serit.children].forEach((dugme, i) => dugme.classList.toggle('orta', i === orta));
  }

  private tiklandi(e: MouseEvent): void {
    const dugme = (e.target as Element).closest<HTMLElement>('[data-serit-yil]');
    if (!dugme || performance.now() - this.sonBirakma < 60) return; // sürüklemenin sonundaki tıklama sayılmaz
    const yil = Number(dugme.dataset.seritYil);
    if (yil === this.hedef) this.ayniYilaBasildi();
    else this.yilSecildi(yil);
  }

  private kaydi(): void {
    this.ortadakiniIsaretle();
    clearTimeout(this.durmaSayaci);
    this.durmaSayaci = window.setTimeout(() => {
      if (this.surukleme) return;
      this.serit.classList.remove('suruklenen');
      const yil = YILLAR[this.siraBul(this.serit.scrollLeft)];
      if (yil === this.hedef) return;
      if (this.elleKayiyor) this.yilSecildi(yil);
      else this.goster(this.hedef); // giderken takıldı, yolda kalan yıl seçilmiş sayılmaz
    }, 170);
  }

  private tekerDondu(e: WheelEvent): void {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      this.elleKayiyor = true;
      return; // yatay kaydırma tarayıcıya kalır
    }
    e.preventDefault();
    if (performance.now() - this.sonTeker < 220 || Math.abs(e.deltaY) < 4) return;
    this.sonTeker = performance.now();
    this.adimla(Math.sign(e.deltaY));
  }

  private tusaBasildi(e: KeyboardEvent): void {
    const adim = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (adim) this.adimla(adim);
    else if (e.key === 'Home') this.yilSecildi(YILLAR[0]);
    else if (e.key === 'End') this.yilSecildi(YILLAR[YILLAR.length - 1]);
    else return;
    e.preventDefault();
  }

  private surukleyiDinle(): void {
    this.serit.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return; // parmakla kaydırmayı tarayıcı yapar
      this.surukleme = { basX: e.clientX, basKayma: this.serit.scrollLeft, sonX: e.clientX, hiz: 0, oynadi: false };
    });
    window.addEventListener('pointermove', (e) => {
      const s = this.surukleme;
      if (!s) return;
      const dx = e.clientX - s.basX;
      if (!s.oynadi && Math.abs(dx) < 5) return;
      s.oynadi = true;
      this.serit.classList.add('suruklenen');
      s.hiz = s.hiz * 0.6 + (e.clientX - s.sonX) * 0.4;
      s.sonX = e.clientX;
      this.serit.scrollLeft = s.basKayma - dx;
    });
    const birak = () => {
      const s = this.surukleme;
      this.surukleme = null;
      if (!s?.oynadi) return;
      this.sonBirakma = performance.now();
      this.yilSecildi(YILLAR[this.siraBul(this.serit.scrollLeft - s.hiz * 9)]);
    };
    window.addEventListener('pointerup', birak);
    window.addEventListener('pointercancel', birak);
  }
}
