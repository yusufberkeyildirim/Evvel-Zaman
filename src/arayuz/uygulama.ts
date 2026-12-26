// Parçaları birbirine bağlar: tıklamalar durumu değiştirir, "ciz" ekranı duruma göre yeniler.
import { BUGUN, savasBul, ulkeYazisiBul, YILLAR } from '../model/depo';
import type { Evre, Konum, Savas } from '../model/turler';
import { sigdir, sinirla } from '../kure/geometri';
import { Kure } from '../kure/kure';
import type { HaritaUlkesi } from '../kure/veri';
import { AltSayfa } from './altSayfa';
import { Arama } from './arama';
import { bosSecim, type Durum } from './durum';
import { evreleriCiz, gecmisCiz, sayfaCiz } from './sayfalar';
import { ZamanCetveli } from './zamanCetveli';

/** "Sırayla göster" her evrede bu kadar bekler (ms). */
const EVRE_SURESI = 5000;
/** Dönemler oynatılırken her haritada bu kadar durulur (ms). */
const DONEM_SURESI = 3200;
/** Zaman cetvelinin kürenin altında kapladığı yer (telefonda cetvel haritanın dışındadır). */
const CETVEL_PAYI = 84;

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
  private cetvel: ZamanCetveli;
  private donemSayaci = 0;
  private donemOynuyor = false;
  private altSayfa = new AltSayfa(this.ana, this.sayfa, () => this.dunyayaDon());
  private arama: Arama;

  constructor() {
    this.kure = new Kure(
      bul<HTMLCanvasElement>('#harita'),
      bul<HTMLCanvasElement>('#sinir'),
      bul<HTMLCanvasElement>('#yazi'),
      (ulke, nokta) => this.ulkeAc(ulke, nokta)
    );
    this.cetvel = new ZamanCetveli(bul('#cetvel'), {
      yilSecildi: (yil) => {
        this.donemleriDurdur();
        void this.yilSec(yil);
      },
      oynatDurdur: () => (this.donemOynuyor ? this.donemleriDurdur() : this.donemleriOynat())
    });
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
    bul('#yazi').addEventListener('pointerdown', () => this.donemleriDurdur());
    this.kureyiKaydir();
    this.yaziTipleriniBekle();
    void this.yilSec(BUGUN);
  }

  // ---------- Seçimler ----------

  private get sayfaAcik(): boolean {
    return !!(this.durum.ulke || this.durum.savasId || this.durum.donemAcik);
  }

  private async yilSec(yil: number): Promise<void> {
    const istek = ++this.yilIstegi;
    this.cetvel.goster(yil);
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
      this.komsulariHazirla(yil);
    } catch {
      if (istek !== this.yilIstegi) return;
      this.donemleriDurdur();
      this.cetvel.goster(this.durum.yil);
      this.bildir('Harita açılamadı.', () => void this.yilSec(yil));
    } finally {
      clearTimeout(bekleme);
    }
  }

  /** Cetvelde bir adım ötedeki haritalar önceden iner, böylece geçiş beklemeden başlar. */
  private komsulariHazirla(yil: number): void {
    const i = YILLAR.indexOf(yil);
    this.kure.onHazirla([YILLAR[i + 1], YILLAR[i - 1]].filter((y) => y !== undefined));
  }

  // ---------- Dönemleri oynatma ----------

  private donemleriOynat(): void {
    this.dunyayaDon();
    this.donemOynuyor = true;
    this.cetvel.oynuyorGoster(true);
    const ilerle = async () => {
      const i = YILLAR.indexOf(this.durum.yil);
      await this.yilSec(YILLAR[(i + 1) % YILLAR.length]);
      if (!this.donemOynuyor) return;
      if (this.durum.yil === BUGUN) this.donemleriDurdur();
      else this.donemSayaci = window.setTimeout(ilerle, DONEM_SURESI);
    };
    void ilerle();
  }

  private donemleriDurdur(): void {
    if (!this.donemOynuyor) return;
    clearTimeout(this.donemSayaci);
    this.donemOynuyor = false;
    this.cetvel.oynuyorGoster(false);
  }

  private ulkeAc(ulke: HaritaUlkesi, nokta?: Konum): void {
    const { yil, ulke: onceki, sekme, genis } = this.durum;
    const konum = nokta ?? ulkeYazisiBul(yil, ulke.ad)?.konum ?? ulke.merkez;
    // Bir ülkeden ötekine geçince aynı sekme açık kalır
    this.durum = { ...bosSecim(), yil, genis, ulke: ulke.ad, nokta: konum, sekme: onceki ? sekme : '' };
    this.altSayfa.ayarla(false);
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
      this.altSayfa.ayarla(false);
      this.ciz();
    }
  }

  // ---------- Savaşlar ----------

  private savasAc(id: string): void {
    this.durum.savasId = id;
    this.durum.evre = 0;
    this.altSayfa.ayarla(false); // telefonda harita da görünsün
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
    const { buyutme } = this.kure;
    if (!savas.evreler.length) {
      this.kure.uc(sigdir(savas.cerceve ?? [savas.konum], 4 * buyutme));
      return;
    }
    const noktalar = (e: Evre): Konum[] => [...e.oklar.flatMap((o) => [o.bas, o.son]), ...e.yerler.map((y) => y.konum)];
    const evreninki = noktalar(savas.evreler[this.durum.evre]);
    // Evreler bütün savaş alanından en çok 3,4 kat yakından gösterilir, yoksa nerede olduğumuz anlaşılmaz
    const butunAlan = sigdir(savas.evreler.flatMap(noktalar), 40 * buyutme, 0.01 / buyutme);
    if (evreninki.length)
      this.kure.uc(sigdir(evreninki, Math.min(70 * buyutme, 3.4 * Math.min(2, buyutme) * butunAlan.k), 0.01 / buyutme), 900);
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
    this.ana.classList.toggle('genis', this.durum.genis && !savas);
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
    // Bütün yılların haritası okunur. Telefonda küre ülkeye uçarken takılmasın diye önce uçuş biter.
    if (this.altSayfa.telefon) await new Promise((bitti) => setTimeout(bitti, 1200));
    if (!alan.isConnected) return;
    try {
      alan.innerHTML = await gecmisCiz(this.durum.nokta, this.durum.yil); // sayfa bu arada değiştiyse eski alan zaten ekranda değildir
    } catch {
      alan.remove();
    }
  }

  /** Küre, sayfanın kapatmadığı yerin ortasına kayar. */
  private kureyiKaydir(): void {
    const cetvel = this.altSayfa.telefon || window.innerHeight <= 500 ? 0 : CETVEL_PAYI;
    if (!this.sayfaAcik) this.kure.kapaliYerAyarla(0, 0, cetvel);
    else if (this.altSayfa.telefon) this.kure.kapaliYerAyarla(0, this.altSayfa.kapattigi, cetvel);
    else this.kure.kapaliYerAyarla(this.sayfa.offsetWidth, 0, cetvel);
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
    if (sekme || ulke || savas || yil || git) this.donemleriDurdur();
    if (sekme) {
      this.durum.sekme = sekme;
      this.altSayfa.ayarla(true); // sekmeye basan okumak istiyordur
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
    else if (git === 'boy') this.altSayfa.ayarla(!this.altSayfa.tam);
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
