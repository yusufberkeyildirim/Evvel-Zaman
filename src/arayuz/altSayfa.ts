// Telefonda bilgi sayfası alttan açılır: önce ekranın yarısını, yukarı çekilince tamamını kaplar.

/** Telefon düzeninin koşulu. stil.css içindeki "Telefon" bölümüyle aynı olmalı. */
const TELEFON = '(max-width: 820px) and (orientation: portrait), (max-width: 820px) and (min-height: 501px)';
/** Yarım açık sayfanın haritadan kapattığı oran. stil.css içindeki --yarim ile birlikte 1 eder. */
const YARIM = 0.52;
/** Bu kadar pikselden kısa hareket sürükleme değil, dokunma sayılır. */
const EN_AZ_HAREKET = 8;

interface Surukleme {
  parmak: number;
  basX: number;
  basY: number;
  /** Sayfanın üst kenarı, sürükleme başlarken ve şimdi. */
  basUst: number;
  ust: number;
  sonY: number;
  sonAn: number;
  /** Aşağı doğru artı (piksel / milisaniye). */
  hiz: number;
  basladi: boolean;
}

export class AltSayfa {
  private telefonMu = matchMedia(TELEFON);
  private surukleme: Surukleme | null = null;
  private sonSurukleme = -999;

  constructor(
    private ana: HTMLElement,
    private sayfa: HTMLElement,
    private kapat: () => void
  ) {
    sayfa.addEventListener('pointerdown', (e) => this.tut(e));
    sayfa.addEventListener('pointermove', (e) => this.cek(e));
    sayfa.addEventListener('pointerup', () => this.birak());
    sayfa.addEventListener('pointercancel', () => this.birak());
    // Sürüklemenin sonunda parmağın altında kalan düğmeye basılmış sayılmasın
    sayfa.addEventListener(
      'click',
      (e) => {
        if (performance.now() - this.sonSurukleme < 80) e.stopPropagation();
      },
      { capture: true }
    );
  }

  get telefon(): boolean {
    return this.telefonMu.matches;
  }
  get tam(): boolean {
    return this.ana.classList.contains('tam');
  }
  /** Yarım açık sayfanın haritanın altından kapattığı yükseklik. */
  get kapattigi(): number {
    return Math.round(this.ana.clientHeight * YARIM);
  }

  /** true: bütün ekran, false: yarım ekran. */
  ayarla(tam: boolean): void {
    this.ana.classList.toggle('tam', tam);
    if (tam) return;
    const govde = this.sayfa.querySelector('.govde');
    if (govde) govde.scrollTop = 0; // yarım açıkken yazı kaymaz, başı görünsün
  }

  /** Sayfadaki bir satırı görünür yere getirir. Yarım açık telefonda sayfanın altı ekran dışında olduğu için satır en üste alınır. */
  goster(satir: HTMLElement | null): void {
    const govde = this.sayfa.querySelector('.govde');
    if (!govde || !satir) return;
    const kutu = govde.getBoundingClientRect();
    const { top, bottom } = satir.getBoundingClientRect();
    if (!this.telefon && top >= kutu.top && bottom <= kutu.bottom) return;
    const pay = this.telefon ? 0 : (kutu.height - (bottom - top)) / 2;
    govde.scrollBy({ top: top - kutu.top - pay, behavior: 'smooth' });
  }

  /** Seçilen evrenin yazısı ekranın dışında kaldıysa sayfayı ona kaydırır. Evre düğmelerinin yeri "scroll-padding" ile ayrılır. */
  evreyeKay(satir: HTMLElement | null): void {
    const govde = this.sayfa.querySelector('.govde');
    if (!govde || !satir) return;
    const pay = getComputedStyle(govde);
    const kutu = govde.getBoundingClientRect();
    const ust = kutu.top + (parseFloat(pay.scrollPaddingTop) || 0);
    const alt = Math.min(kutu.bottom, window.innerHeight) - (parseFloat(pay.scrollPaddingBottom) || 0);
    const { top, bottom } = satir.getBoundingClientRect();
    if (top >= ust && bottom <= alt) return;
    govde.scrollBy({ top: top < ust ? top - ust : Math.min(top - ust, bottom - alt), behavior: 'smooth' });
  }

  private tut(e: PointerEvent): void {
    if (!this.telefon || !e.isPrimary || e.button !== 0) return;
    // Sayfa tam açıkken yazılar kayar, yalnızca başlıktan tutulunca sayfa iner
    if (this.tam && !(e.target as Element).closest('.bas')) return;
    const ust = this.tam ? 0 : this.ana.clientHeight - this.kapattigi;
    this.surukleme = {
      parmak: e.pointerId,
      basX: e.clientX,
      basY: e.clientY,
      basUst: ust,
      ust,
      sonY: e.clientY,
      sonAn: e.timeStamp,
      hiz: 0,
      basladi: false
    };
  }

  private cek(e: PointerEvent): void {
    const s = this.surukleme;
    if (!s || e.pointerId !== s.parmak) return;
    const dy = e.clientY - s.basY;
    if (!s.basladi) {
      const dx = Math.abs(e.clientX - s.basX);
      if (dx > EN_AZ_HAREKET && dx > Math.abs(dy)) this.surukleme = null; // yana kaydırma sekmelerindir
      if (Math.abs(dy) < EN_AZ_HAREKET || !this.surukleme) return;
      s.basladi = true;
      this.sayfa.setPointerCapture(e.pointerId);
      this.sayfa.classList.add('suruklenen');
    }
    const gecen = Math.max(1, e.timeStamp - s.sonAn);
    s.hiz = s.hiz * 0.5 + ((e.clientY - s.sonY) / gecen) * 0.5;
    s.sonY = e.clientY;
    s.sonAn = e.timeStamp;
    s.ust = Math.max(0, s.basUst + dy);
    this.sayfa.style.transform = `translateY(${s.ust}px)`;
  }

  private birak(): void {
    const s = this.surukleme;
    this.surukleme = null;
    if (!s?.basladi) return;
    this.sonSurukleme = performance.now();
    const boy = this.ana.clientHeight;
    const varis = s.ust + s.hiz * 160; // hızla fırlatılırsa biraz daha gider
    this.sayfa.classList.remove('suruklenen');
    void this.sayfa.offsetTop; // önce bırakıldığı yer işlensin ki oradan kayarak otursun
    this.sayfa.style.transform = '';
    if (varis > boy * 0.75) this.kapat();
    else this.ayarla(varis < boy * 0.28);
  }
}
