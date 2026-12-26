// İki yılın haritasını yan yana gösterir: aynı küre, ortada sağa sola çekilen bir perde.
// Solda zaman şeridinde seçili yıl, sağda listeden seçilen yıl durur.
import { BUGUN, YILLAR } from '../model/depo';
import { yilAdi } from '../model/yil';
import { sinirla } from '../kure/geometri';
import { Kure } from '../kure/kure';

/** Perde ekranın kenarına bu orandan fazla yaklaşmaz. */
const KENAR = 0.12;

export class Karsilastirma {
  acik = false;
  sagYil = BUGUN;
  private solYil = BUGUN;
  private oran = 0.5;
  private kok = document.createElement('div');
  private kap: HTMLElement;
  private perde: HTMLElement;
  private secim: HTMLSelectElement;
  private solYazi: HTMLElement;
  private kure: Kure | null = null;

  constructor(
    private sahne: HTMLElement,
    private solKure: Kure,
    private hataOldu: () => void
  ) {
    this.kok.className = 'karsilastirma';
    this.kok.hidden = true;
    this.kok.innerHTML = `<div class="sagKure" aria-hidden="true"><canvas></canvas><canvas></canvas><canvas></canvas></div>
      <div class="perde" role="slider" tabindex="0" aria-label="Perdeyi kaydır" aria-valuemin="0" aria-valuemax="100"><i><svg viewBox="0 0 18 18"><path d="M6 5L2 9l4 4M12 5l4 4-4 4" /></svg></i></div>
      <b class="solYil"></b>
      <label class="sagYil"><select aria-label="Sağdaki yıl">${YILLAR.map((y) => `<option value="${y}">${yilAdi(y)}</option>`).join('')}</select></label>`;
    sahne.querySelector('#yazi')!.after(this.kok);
    this.kap = this.kok.querySelector('.sagKure')!;
    this.perde = this.kok.querySelector('.perde')!;
    this.secim = this.kok.querySelector('select')!;
    this.solYazi = this.kok.querySelector('.solYil')!;
    this.secim.addEventListener('change', () => void this.sagaKoy(Number(this.secim.value)));
    this.perdeyiDinle();
    new ResizeObserver(() => this.perdeyiKoy(this.oran)).observe(sahne);
  }

  ac(yil: number): void {
    this.acik = true;
    this.kok.hidden = false;
    // İkinci küre ancak ilk karşılaştırmada kurulur, açılışı yavaşlatmaz
    this.kure ??= new Kure(
      ...(this.kap.querySelectorAll('canvas') as unknown as [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement])
    );
    this.solYil = yil;
    this.solYazi.textContent = yilAdi(yil);
    this.perdeyiKoy(0.5);
    void this.sagaKoy(yil === BUGUN ? 1914 : BUGUN);
  }

  kapat(): void {
    this.acik = false;
    this.kok.hidden = true;
    this.solKure.yandaki = null;
  }

  /** Şeritte yıl değişti. Sağdakiyle aynı yıla gelindiyse sağa eski yıl geçer. */
  solDegisti(yil: number): void {
    if (!this.acik || yil === this.solYil) return;
    const eski = this.solYil;
    this.solYil = yil;
    this.solYazi.textContent = yilAdi(yil);
    if (yil === this.sagYil) void this.sagaKoy(eski);
    else this.secenekleriYenile();
  }

  private async sagaKoy(yil: number): Promise<void> {
    this.sagYil = yil;
    this.secenekleriYenile();
    try {
      const harita = await this.kure!.yilAyarla(yil);
      if (!harita || !this.acik) return;
      this.perdeyiKoy(this.oran);
    } catch {
      this.hataOldu();
    }
  }

  private secenekleriYenile(): void {
    for (const s of this.secim.options) s.disabled = Number(s.value) === this.solYil;
    this.secim.value = String(this.sagYil);
  }

  private perdeyiKoy(oran: number): void {
    this.oran = sinirla(oran, KENAR, 1 - KENAR);
    if (!this.acik) return;
    const sol = Math.round(this.sahne.clientWidth * this.oran);
    this.kok.style.setProperty('--perde', `${sol}px`);
    this.perde.setAttribute('aria-valuenow', String(Math.round(this.oran * 100)));
    if (!this.kure?.harita) return;
    this.solKure.yandaki = { kure: this.kure, sol };
    this.solKure.iste();
  }

  private perdeyiDinle(): void {
    const { perde } = this;
    perde.addEventListener('pointerdown', (e) => perde.setPointerCapture(e.pointerId));
    perde.addEventListener('pointermove', (e) => {
      if (!perde.hasPointerCapture(e.pointerId)) return;
      const kutu = this.sahne.getBoundingClientRect();
      this.perdeyiKoy((e.clientX - kutu.left) / kutu.width);
    });
    perde.addEventListener('keydown', (e) => {
      const adim = { ArrowLeft: -0.04, ArrowRight: 0.04 }[e.key];
      if (!adim) return;
      e.preventDefault();
      this.perdeyiKoy(this.oran + adim);
    });
  }
}
