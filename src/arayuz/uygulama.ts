// Parçaları birbirine bağlar: tıklamalar durumu değiştirir, "ciz" ekranı duruma göre yeniler.
import { BUGUN, savasBul, ulkeYazisiBul } from '../model/depo';
import type { Evre, Konum, Savas } from '../model/turler';
import { sigdir, sinirla } from '../kure/geometri';
import { Kure } from '../kure/kure';
import type { HaritaUlkesi } from '../kure/veri';
import { Arama } from './arama';
import { bosSecim, type Durum } from './durum';
import { evreleriCiz, gecmisCiz, sayfaCiz } from './sayfalar';
import { ZamanSeridi } from './zamanSeridi';

/** "Sırayla göster" her evrede bu kadar bekler (ms). */
const EVRE_SURESI = 5000;
/** Bu genişliğin altında sayfa alttan açılır. stil.css ile aynı olmalı. */
const TELEFON = 820;

function bul<T extends Element = HTMLElement>(secici: string): T {
  const oge = document.querySelector<T>(secici);
  if (!oge) throw new Error(`Sayfada ${secici} bulunamadı`);
  return oge;
}

export class Uygulama {
  private durum: Durum = { yil: BUGUN, ...bosSecim() };
  private ana = bul('main');
  private sayfa = bul('#sayfa');
  private bildirim = bul('#durum');
  private yilIstegi = 0;
  private oynatmaSayaci = 0;
  readonly kure: Kure;
  private serit: ZamanSeridi;
  private arama: Arama;

  constructor() {
    this.kure = new Kure(
      bul<HTMLCanvasElement>('#harita'),
      bul<HTMLCanvasElement>('#sinir'),
      bul<HTMLCanvasElement>('#yazi'),
      (ulke, nokta) => this.ulkeAc(ulke, nokta)
    );
    this.serit = new ZamanSeridi(
      bul('#serit'),
      bul<HTMLButtonElement>('#onceki'),
      bul<HTMLButtonElement>('#sonraki'),
      (yil) => void this.yilSec(yil),
      () => this.donemAcKapat()
    );
    this.arama = new Arama(bul<HTMLFormElement>('#arama'), bul<HTMLInputElement>('#sorgu'), bul('#oneri'), () => this.kure.harita, {
      ulke: (ulke) => this.ulkeAc(ulke),
      savas: (yil, savas) => void this.aramadanSavasAc(yil, savas),
      kita: (bakis) => {
        this.secimiTemizle();
        this.kure.uc(bakis);
      }
    });
    bul('#yakin').addEventListener('click', () => this.kure.zum(1.6));
    bul('#uzak').addEventListener('click', () => this.kure.zum(1 / 1.6));
    document.addEventListener('click', (e) => this.tiklandi(e));
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (this.arama.acik) this.arama.kapat();
      else if (this.sayfaAcik) this.dunyayaDon();
    });
    window.addEventListener('resize', () => this.kureyiKaydir());
    this.yaziTipleriniBekle();
    void this.yilSec(BUGUN);
  }

  // ---------- Seçimler ----------

  private get sayfaAcik(): boolean {
    return !!(this.durum.ulke || this.durum.savasId || this.durum.donemAcik);
  }

  private async yilSec(yil: number): Promise<void> {
    const istek = ++this.yilIstegi;
    this.serit.goster(yil);
    const bekleme = window.setTimeout(() => this.bildir('Harita açılıyor'), 350);
    try {
      const harita = await this.kure.yilAyarla(yil);
      if (!harita || istek !== this.yilIstegi) return; // bu arada başka bir yıl seçildi
      this.bildir(null);
      const { nokta } = this.durum;
      const uzaklas = this.durum.ulke || this.durum.savasId;
      this.durum.yil = yil;
      this.durum.savasId = null;
      bul('#kesik').hidden = yil === BUGUN;
      const ulke = nokta && this.kure.bul(nokta);
      if (ulke) this.ulkeAc(ulke, nokta);
      else if (uzaklas) this.dunyayaDon();
      else this.ciz();
    } catch {
      if (istek !== this.yilIstegi) return;
      this.serit.goster(this.durum.yil);
      this.bildir('Harita açılamadı.', () => void this.yilSec(yil));
    } finally {
      clearTimeout(bekleme);
    }
  }

  private ulkeAc(ulke: HaritaUlkesi, nokta?: Konum): void {
    const { yil, ulke: onceki, sekme, genis } = this.durum;
    const konum = nokta ?? ulkeYazisiBul(yil, ulke.ad)?.konum ?? ulke.merkez;
    // Bir ülkeden ötekine geçince aynı sekme açık kalır
    this.durum = { ...bosSecim(), yil, genis, ulke: ulke.ad, nokta: konum, sekme: onceki ? sekme : '' };
    this.ciz();
    this.kure.ulkeyeUc(ulke);
  }

  private adiylaAc(ad: string): void {
    const ulke = this.kure.harita?.buyuktenKucuge.find((u) => u.ad === ad);
    if (ulke) this.ulkeAc(ulke);
  }

  private secimiTemizle(): void {
    this.durum = { ...bosSecim(), yil: this.durum.yil };
    this.ciz();
  }

  private dunyayaDon(): void {
    this.secimiTemizle();
    const { lon, lat } = this.kure.iz.bakis;
    this.kure.uc({ lon, lat: sinirla(lat, -30, 38), k: 1 });
  }

  private donemAcKapat(): void {
    if (this.durum.donemAcik && !this.durum.savasId) this.dunyayaDon();
    else {
      this.durum = { ...bosSecim(), yil: this.durum.yil, donemAcik: true };
      this.ciz();
    }
  }

  // ---------- Savaşlar ----------

  private savasAc(id: string): void {
    this.durum.savasId = id;
    this.durum.evre = 0;
    this.ciz();
    this.evreyeUc();
  }

  private async aramadanSavasAc(yil: number, savas: Savas): Promise<void> {
    if (yil !== this.durum.yil) {
      this.durum = { ...bosSecim(), yil: this.durum.yil };
      await this.yilSec(yil);
      if (this.durum.yil !== yil) return;
    }
    this.savasAc(savas.id);
  }

  private evreSec(evre: number): void {
    const savas = savasBul(this.durum.yil, this.durum.savasId);
    if (!savas?.evreler[evre]) return;
    this.durum.evre = evre;
    this.kure.savasGoster(savas, evre);
    this.evreyeUc();
    this.evreleriYaz(savas);
  }

  /** Harita, seçilen evrenin oklarına ve yerlerine yakınlaşır. */
  private evreyeUc(): void {
    const savas = savasBul(this.durum.yil, this.durum.savasId);
    if (!savas) return;
    if (!savas.evreler.length) {
      this.kure.uc(sigdir(savas.cerceve ?? [savas.konum], 4));
      return;
    }
    const noktalar = (e: Evre): Konum[] => [...e.oklar.flatMap((o) => [o.bas, o.son]), ...e.yerler.map((y) => y.konum)];
    const evreninki = noktalar(savas.evreler[this.durum.evre]);
    // Evreler bütün savaş alanından en çok 3,4 kat yakından gösterilir, yoksa nerede olduğumuz anlaşılmaz
    const butunAlan = sigdir(savas.evreler.flatMap(noktalar), 40);
    if (evreninki.length) this.kure.uc(sigdir(evreninki, Math.min(70, 3.4 * butunAlan.k)), 900);
  }

  private evreleriYaz(savas: Savas): void {
    const alan = document.getElementById('evre');
    if (alan) alan.innerHTML = evreleriCiz(savas.evreler, this.durum.evre, this.oynatmaSayaci > 0);
  }

  private oynatDurdur(): void {
    const savas = savasBul(this.durum.yil, this.durum.savasId);
    if (!savas) return;
    if (this.oynatmaSayaci) {
      this.oynatmayiBitir();
      this.evreleriYaz(savas);
      return;
    }
    const goster = (evre: number) => {
      const sonMu = evre >= savas.evreler.length - 1;
      this.oynatmaSayaci = sonMu ? 0 : window.setTimeout(() => goster(evre + 1), EVRE_SURESI);
      this.evreSec(evre);
    };
    goster(this.durum.evre >= savas.evreler.length - 1 ? 0 : this.durum.evre);
  }
  private oynatmayiBitir(): void {
    clearTimeout(this.oynatmaSayaci);
    this.oynatmaSayaci = 0;
  }

  private savastanGeri(): void {
    this.durum.savasId = null;
    this.durum.sekme = 'Savaşlar';
    this.durum.donemAcik = !this.durum.ulke;
    const ulke = this.kure.harita?.buyuktenKucuge.find((u) => u.ad === this.durum.ulke);
    this.ciz();
    if (ulke) this.kure.ulkeyeUc(ulke);
    else this.kure.uc({ ...this.kure.iz.bakis, k: 1.4 });
  }

  // ---------- Ekran ----------

  private ciz(): void {
    this.oynatmayiBitir();
    const { harita } = this.kure;
    if (!harita) return;
    const savas = savasBul(this.durum.yil, this.durum.savasId);
    this.ana.classList.toggle('acik', this.sayfaAcik);
    this.ana.classList.toggle('genis', this.durum.genis && !!this.durum.ulke && !savas);
    this.sayfa.inert = !this.sayfaAcik;
    this.kureyiKaydir();
    if (this.sayfaAcik) this.sayfa.innerHTML = sayfaCiz(this.durum, harita);
    if (savas) {
      this.kure.savasGoster(savas, this.durum.evre);
      this.evreleriYaz(savas);
    } else this.kure.sec(this.durum.ulke);
    void this.gecmisiYaz();
  }

  private async gecmisiYaz(): Promise<void> {
    const alan = document.getElementById('gecmis');
    if (!alan || !this.durum.nokta) return;
    try {
      alan.innerHTML = await gecmisCiz(this.durum.nokta, this.durum.yil); // sayfa bu arada değiştiyse eski alan zaten ekranda değildir
    } catch {
      alan.remove();
    }
  }

  /** Küre, sayfanın kapatmadığı yerin ortasına kayar. Telefonda harita zaten sayfanın üstünde biter. */
  private kureyiKaydir(): void {
    this.kure.sagPayAyarla(this.sayfaAcik && window.innerWidth > TELEFON ? this.sayfa.offsetWidth : 0);
  }

  private bildir(yazi: string | null, yenidenDene?: () => void): void {
    this.bildirim.hidden = !yazi;
    this.bildirim.textContent = yazi;
    if (!yenidenDene) return;
    const dugme = document.createElement('button');
    dugme.type = 'button';
    dugme.textContent = 'Yeniden dene';
    dugme.addEventListener('click', yenidenDene);
    this.bildirim.append(dugme);
  }

  private tiklandi(e: MouseEvent): void {
    const dugme = (e.target as Element).closest<HTMLElement>('button');
    if (!dugme) return;
    const { sekme, ulke, savas, evre, yil, git } = dugme.dataset;
    if (sekme) {
      this.durum.sekme = sekme;
      this.ciz();
    } else if (ulke) this.adiylaAc(ulke);
    else if (savas) this.savasAc(savas);
    else if (evre) {
      this.oynatmayiBitir();
      this.evreSec(Number(evre));
    } else if (yil) void this.yilSec(Number(yil));
    else if (git === 'dunya') this.dunyayaDon();
    else if (git === 'donem') this.donemAcKapat();
    else if (git === 'oynat') this.oynatDurdur();
    else if (git === 'geri') this.savastanGeri();
    else if (git === 'genis') {
      this.durum.genis = !this.durum.genis;
      this.ciz();
    }
  }

  private yaziTipleriniBekle(): void {
    const tipler = ["600 16px 'Source Sans 3'", "700 16px 'Source Sans 3'", "italic 400 16px 'Source Serif 4'"];
    Promise.all(tipler.map((t) => document.fonts.load(t, 'ağşİ')))
      .then(() => this.kure.yaziTipiGeldi())
      .catch(() => {});
  }
}
