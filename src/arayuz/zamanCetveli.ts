// Haritanın altındaki zaman cetveli. Bir filmin ilerleme çubuğu gibi çalışır: çağlar filmin bölümleridir,
// üzerinde gezinince o yılın haritası küçük bir resim olarak görünür, bırakınca büyük harita o yıla geçer.
import { donemler, YILLAR } from '../model/depo';
import { yilAdi } from '../model/yil';
import { sinirla } from '../kure/geometri';
import { temiz } from './html';

/** Yazılan iki yıl arasında en az bu kadar yer olmalı (piksel), sığmayan yıllar atlanarak yazılır. */
const YIL_ARASI = 54;
/** Büyük yıl yazısı eski yıldan yeni yıla bu sürede akar (ms). */
const AKMA_SURESI = 450;
const SON = YILLAR.length - 1;

export interface CetvelOlaylari {
  yilSecildi: (yil: number) => void;
  oynatDurdur: () => void;
}

export class ZamanCetveli {
  /** En son istenen dönemin sırası. Harita yüklenirken art arda basılırsa sayım buradan sürer. */
  private sira = SON;
  private ray: HTMLElement;
  private onceki: HTMLButtonElement;
  private sonraki: HTMLButtonElement;
  private oynat: HTMLButtonElement;
  private yilYazisi: HTMLElement;
  private adYazisi: HTMLElement;
  private onizleme: HTMLElement;
  private yazilanYil = YILLAR[SON];
  private akma = 0;
  private suruklenen = false;
  private sonTeker = 0;

  constructor(
    kok: HTMLElement,
    private olaylar: CetvelOlaylari
  ) {
    const bul = <T extends HTMLElement>(secici: string) => kok.querySelector<T>(secici)!;
    this.ray = bul('.ray');
    this.onceki = bul('#onceki');
    this.sonraki = bul('#sonraki');
    this.oynat = bul('#donemOynat');
    this.yilYazisi = bul('.simdikiYil b');
    this.adYazisi = bul('.simdikiYil small');
    this.ray.innerHTML = rayCiz();
    this.onizleme = bul('.onizleme');
    this.ray.setAttribute('aria-valuemax', String(SON));

    this.onceki.addEventListener('click', () => this.adimla(-1));
    this.sonraki.addEventListener('click', () => this.adimla(1));
    this.oynat.addEventListener('click', () => olaylar.oynatDurdur());
    kok.addEventListener('wheel', (e) => this.tekerDondu(e), { passive: false });
    this.ray.addEventListener('keydown', (e) => this.tusaBasildi(e));
    this.rayiDinle();
    new ResizeObserver(() => this.yillariSeyrelt()).observe(this.ray);
  }

  /** Cetveli verilen yıla getirir, yıl seçildi olayı göndermez. */
  goster(yil: number): void {
    const { kisaAd } = donemler[(this.sira = YILLAR.indexOf(yil))];
    this.onceki.disabled = this.sira === 0;
    this.sonraki.disabled = this.sira === SON;
    this.ray.setAttribute('aria-valuenow', String(this.sira));
    this.ray.setAttribute('aria-valuetext', `${yilAdi(yil)}, ${kisaAd}`);
    this.adYazisi.textContent = kisaAd;
    this.yiliAkit(yil);
    this.isaretle(this.sira);
    this.yillariSeyrelt();
  }

  oynuyorGoster(oynuyor: boolean): void {
    this.oynat.classList.toggle('oynuyor', oynuyor);
    this.oynat.setAttribute('aria-label', oynuyor ? 'Durdur' : 'Dönemleri sırayla oynat');
  }

  /** Sarı çubuğu verilen sıraya getirir. Sürüklerken iki dönemin arasında da olabilir. */
  private isaretle(yer: number): void {
    this.ray.style.setProperty('--yer', String(yer));
    const secili = Math.round(yer);
    this.ray.querySelectorAll('.durak').forEach((d, i) => d.classList.toggle('secili', i === secili));
  }

  private yiliAkit(yil: number): void {
    cancelAnimationFrame(this.akma);
    const bas = this.yazilanYil;
    if (bas === yil || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.yazilanYil = yil;
      this.yilYazisi.textContent = yilAdi(yil);
      return;
    }
    const basla = performance.now();
    const adim = (an: number) => {
      const x = sinirla((an - basla) / AKMA_SURESI, 0, 1);
      this.yazilanYil = Math.round(yil + (bas - yil) * (1 - x) ** 3);
      this.yilYazisi.textContent = yilAdi(this.yazilanYil);
      if (x < 1) this.akma = requestAnimationFrame(adim);
    };
    this.akma = requestAnimationFrame(adim);
  }

  /** Yer dar ise yılların bir bölümü yazılmaz. Seçili yıl hep yazılır, ona değecek komşusu gizlenir. */
  private yillariSeyrelt(): void {
    const aralik = this.ray.clientWidth / YILLAR.length;
    if (!aralik) return;
    const atla = Math.ceil(YIL_ARASI / aralik);
    this.ray.querySelectorAll('.durak').forEach((durak, i) => {
      const uzak = Math.abs(i - this.sira);
      durak.classList.toggle('yazisiz', uzak !== 0 && ((SON - i) % atla !== 0 || uzak < atla));
    });
  }

  // ---------- Fare ve parmak ----------

  /** Ekrandaki noktanın cetvelde kaçıncı döneme denk geldiği, küsuratıyla. */
  private yeri(e: PointerEvent): number {
    const kutu = this.ray.getBoundingClientRect();
    return sinirla(((e.clientX - kutu.left) / kutu.width) * YILLAR.length - 0.5, 0, SON);
  }

  private rayiDinle(): void {
    const { ray } = this;
    ray.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      ray.setPointerCapture(e.pointerId);
      this.suruklenen = true;
      ray.classList.add('suruklenen');
      this.gezin(this.yeri(e));
    });
    ray.addEventListener('pointermove', (e) => {
      if (this.suruklenen || e.pointerType === 'mouse') this.gezin(this.yeri(e));
    });
    ray.addEventListener('pointerup', (e) => {
      if (!this.suruklenen) return;
      const sira = Math.round(this.yeri(e));
      this.birak(e.pointerType !== 'mouse');
      if (sira !== this.sira) this.olaylar.yilSecildi(YILLAR[sira]);
    });
    ray.addEventListener('pointercancel', () => this.birak(true));
    ray.addEventListener('pointerleave', () => {
      if (!this.suruklenen) this.onizleme.hidden = true;
    });
  }

  private gezin(yer: number): void {
    const sira = Math.round(yer);
    const { yil, kisaAd } = donemler[sira];
    if (this.suruklenen) this.isaretle(yer);
    this.onizleme.hidden = false;
    this.onizleme.style.setProperty('--sira', String(sira));
    if (this.onizleme.dataset.sira === String(sira)) return;
    this.onizleme.dataset.sira = String(sira);
    this.onizleme.innerHTML = `<img src="${import.meta.env.BASE_URL}veri/kucuk/${yil}.webp" alt="" width="400" height="161" /><b>${yilAdi(yil)}</b><span>${temiz(kisaAd)}</span>`;
  }

  private birak(gizle: boolean): void {
    this.suruklenen = false;
    this.ray.classList.remove('suruklenen');
    if (gizle) this.onizleme.hidden = true;
    this.isaretle(this.sira);
  }

  // ---------- Adım adım gezme ----------

  private adimla(adim: number): void {
    const yil = YILLAR[this.sira + adim];
    if (yil !== undefined) this.olaylar.yilSecildi(yil);
  }

  private tekerDondu(e: WheelEvent): void {
    e.preventDefault();
    const hareket = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (performance.now() - this.sonTeker < 260 || Math.abs(hareket) < 4) return;
    this.sonTeker = performance.now();
    this.adimla(Math.sign(hareket));
  }

  private tusaBasildi(e: KeyboardEvent): void {
    const adim = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (adim) this.adimla(adim);
    else if (e.key === 'Home') this.olaylar.yilSecildi(YILLAR[0]);
    else if (e.key === 'End') this.olaylar.yilSecildi(YILLAR[SON]);
    else return;
    e.preventDefault();
  }
}

/** Art arda aynı çağda olan dönemler tek bölümde toplanır. Yeni dönem dosyası eklenince cetvel kendiliğinden uzar. */
function rayCiz(): string {
  const bolumler: { cag: string; bas: number; adet: number }[] = [];
  donemler.forEach(({ cag }, i) => {
    const son = bolumler.at(-1);
    if (son?.cag === cag) son.adet++;
    else bolumler.push({ cag, bas: i, adet: 1 });
  });
  const cizgiler = bolumler.map(
    (b) => `<div class="cag" style="--bas:${b.bas};--adet:${b.adet}"><span>${temiz(b.cag)}</span><i></i></div>`
  );
  const duraklar = YILLAR.map((yil, i) => `<div class="durak" style="--sira:${i}">${yilAdi(yil)}</div>`);
  return `<div class="cizgiler" style="--toplam:${YILLAR.length}">${cizgiler.join('')}${duraklar.join('')}<div class="topuz"></div><div class="onizleme" hidden></div></div>`;
}
