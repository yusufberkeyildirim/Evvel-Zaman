// Parçaları birbirine bağlar: tıklamalar durumu değiştirir, "ciz" ekranı duruma göre yeniler.
import { adsizYerBul, BUGUN, donemBul, savasBul, savasinYili, ulkeYazisiBul, YILLAR } from '../model/depo';
import { GAZETE_GUNLERI, gazeteAl, type Gazete } from '../model/gazete';
import type { Evre, Konum, Olay, Savas } from '../model/turler';
import { sigdir, sinirla } from '../kure/geometri';
import { Kure } from '../kure/kure';
import type { HaritaUlkesi } from '../kure/veri';
import { AltSayfa } from './altSayfa';
import { Arama } from './arama';
import { bosSecim, type Durum } from './durum';
import { gazeteCiz } from './gazete';
import { Karsilastirma } from './karsilastirma';
import { evreleriCiz, gecmisCiz, sayfaCiz } from './sayfalar';
import { ZamanSeridi } from './zamanSeridi';

/** "Sırayla göster" her evrede yazısı okunacak kadar bekler (ms). */
const evreSuresi = (evre: Evre) => Math.max(5000, 2000 + evre.metin.length * 55);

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
  /** Ekrandaki gazete. */
  private gazete: Gazete | null = null;
  private yilIstegi = 0;
  private oynatmaSayaci = 0;
  readonly kure: Kure;
  private serit: ZamanSeridi;
  private karsilastirma: Karsilastirma;
  private altSayfa = new AltSayfa(this.ana, this.sayfa, () => this.dunyayaDon());
  private arama: Arama;

  constructor() {
    this.kure = new Kure(
      bul<HTMLCanvasElement>('#harita'),
      bul<HTMLCanvasElement>('#sinir'),
      bul<HTMLCanvasElement>('#yazi'),
      (ulke, nokta, yandaki) => (yandaki ? void this.sagdakiniAc(nokta) : this.ulkeAc(ulke, nokta)),
      (sira) => this.olaySec(sira),
      (nokta, yandaki) => (yandaki ? void this.sagdakiniAc(nokta) : this.adsizYerAc(nokta))
    );
    this.karsilastirma = new Karsilastirma(bul('.sahne'), this.kure, () => this.bildir('Harita açılamadı.'));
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
      else if (this.karsilastirma.acik) this.karsilastirmaAcKapat();
    });
    window.addEventListener('resize', () => this.kureyiKaydir());
    this.kureyiKaydir();
    this.yaziTipleriniBekle();
    void this.yilSec(BUGUN);
  }

  // ---------- Seçimler ----------

  private get sayfaAcik(): boolean {
    return !!(this.durum.ulke || this.durum.adsizYer || this.durum.savasId || this.durum.donemAcik);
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
      const uzaklas = this.durum.ulke || this.durum.adsizYer || this.durum.savasId;
      this.durum.yil = yil;
      this.karsilastirma.solDegisti(yil);
      this.durum.savasId = null;
      bul('#kesik').hidden = yil === BUGUN;
      bul('#gazeteDugme').hidden = yil !== BUGUN;
      const ulke = nokta && this.kure.bul(nokta);
      if (ulke) this.ulkeAc(ulke, nokta);
      else if (nokta && this.kure.adsizMi(nokta)) this.adsizYerAc(nokta);
      else if (uzaklas) this.dunyayaDon();
      else this.ciz();
      this.komsulariHazirla(yil);
    } catch {
      if (istek !== this.yilIstegi) return;
      this.serit.goster(this.durum.yil);
      this.bildir('Harita açılamadı.', () => void this.yilSec(yil));
    } finally {
      clearTimeout(bekleme);
    }
  }

  /** Şeritte bir adım ötedeki haritalar önceden iner, böylece geçiş beklemeden başlar. */
  private komsulariHazirla(yil: number): void {
    const i = YILLAR.indexOf(yil);
    this.kure.onHazirla([YILLAR[i + 1], YILLAR[i - 1]].filter((y) => y !== undefined));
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

  /** Haritada devleti olmayan bir yere tıklandı: orada kimlerin yaşadığı anlatılır. */
  private adsizYerAc(nokta: Konum): void {
    const { yil, genis } = this.durum;
    this.durum = { ...bosSecim(), yil, genis, nokta, adsizYer: true, olay: 0 };
    this.altSayfa.ayarla(false);
    this.ciz();
    const [lon, lat] = nokta;
    this.kure.uc({ lon, lat, k: Math.max(this.kure.iz.bakis.k, 1.8) });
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

  // ---------- Gazete ----------

  private get gazeteAcik(): boolean {
    const { yil, donemAcik, ulke, savasId, sekme } = this.durum;
    return yil === BUGUN && donemAcik && !ulke && !savasId && sekme === 'Gazete';
  }

  private gazeteyiAc(): void {
    this.durum = { ...bosSecim(), yil: this.durum.yil, donemAcik: true, sekme: 'Gazete' };
    this.altSayfa.ayarla(false);
    this.ciz();
  }

  private gunSec(gun: string): void {
    this.durum.gazeteGunu = gun;
    this.durum.olay = null;
    this.altSayfa.goster(document.getElementById('gazete'));
    void this.gazeteyiYaz();
  }

  private async gazeteyiYaz(): Promise<void> {
    const alan = document.getElementById('gazete');
    const gun = this.durum.gazeteGunu ?? GAZETE_GUNLERI[GAZETE_GUNLERI.length - 1];
    if (!alan || !gun) return;
    try {
      const gazete = await gazeteAl(gun);
      if (!alan.isConnected || (this.durum.gazeteGunu ?? gun) !== gun) return; // bu arada başka bir sayfa ya da gün açıldı
      this.gazete = gazete;
      alan.innerHTML = gazeteCiz(gazete);
      this.olaylariGoster();
    } catch {
      alan.innerHTML = '<p>Gazete açılamadı. Bağlantını kontrol edip sekmeye yeniden dokun.</p>';
    }
  }

  // ---------- Karşılaştırma ----------

  private karsilastirmaAcKapat(): void {
    if (this.karsilastirma.acik) this.karsilastirma.kapat();
    else {
      this.secimiTemizle();
      this.karsilastirma.ac(this.durum.yil);
    }
    this.karsilastirmaDugmesi();
  }

  private karsilastirmaDugmesi(): void {
    const dugme = bul('.karsilastir');
    dugme.setAttribute('aria-pressed', String(this.karsilastirma.acik));
    dugme.textContent = this.karsilastirma.acik ? 'Tek harita' : 'Karşılaştır';
  }

  /** Perdenin sağında bir ülkeye tıklandı: o yıla geçilir ve ülke açılır. */
  private async sagdakiniAc(nokta: Konum): Promise<void> {
    const yil = this.karsilastirma.sagYil;
    this.karsilastirmaAcKapat();
    await this.yilSec(yil);
    const ulke = this.durum.yil === yil && this.kure.bul(nokta);
    if (ulke) this.ulkeAc(ulke, nokta);
    else if (this.durum.yil === yil && this.kure.adsizMi(nokta)) this.adsizYerAc(nokta);
  }

  // ---------- Olaylar ----------

  /** Haritada işaretlenen yerler: tıklanan adsız yer, dönemin gelişmeleri ya da gazete açıksa o günün haberleri. */
  private get olaylar(): Pick<Olay, 'tarih' | 'yer'>[] {
    const { adsizYer, nokta, yil } = this.durum;
    if (adsizYer && nokta) return [{ tarih: '', yer: { ad: adsizYerBul(yil, nokta)?.ad ?? '', konum: nokta } }];
    if (!this.gazeteAcik) return donemBul(this.durum.yil).gelismeler;
    return this.gazete?.haberler.map(({ yer }) => ({ yer, tarih: '' })) ?? []; // gün zaten gazetenin başında yazıyor
  }

  /** Dönem sayfası ya da gazete açıkken olaylar geçtikleri yerde işaretlenir. */
  private olaylariGoster(): void {
    const { donemAcik, ulke, savasId, sekme, olay } = this.durum;
    const acik = this.durum.adsizYer || this.gazeteAcik || (donemAcik && !ulke && !savasId && (sekme === '' || sekme === 'Dönem'));
    this.kure.olaylariGoster(
      this.olaylar.flatMap(({ yer, tarih }, sira) => (acik && yer ? [{ ...yer, tarih, sira, secili: sira === olay }] : []))
    );
    this.sayfa.querySelectorAll<HTMLElement>('[data-olay]').forEach((d) => {
      d.setAttribute('aria-pressed', String(Number(d.dataset.olay) === olay));
    });
  }

  private olaySec(sira: number): void {
    const yer = this.olaylar[sira]?.yer;
    if (!yer) return;
    this.durum.olay = sira;
    this.durum.genis = false; // geniş okurken harita görünmez
    this.ana.classList.remove('genis');
    this.altSayfa.ayarla(false);
    this.kureyiKaydir();
    this.olaylariGoster();
    this.altSayfa.goster(this.sayfa.querySelector<HTMLElement>(`[data-olay="${sira}"]`));
    const [lon, lat] = yer.konum;
    this.kure.uc({ lon, lat, k: Math.max(this.kure.iz.bakis.k, 3 * this.kure.buyutme) });
  }

  // ---------- Savaşlar ----------

  private savasAc(id: string): void {
    this.durum.savasId = id;
    this.durum.evre = 0;
    this.altSayfa.ayarla(false); // telefonda harita da görünsün
    this.ciz();
    this.evreyeUc();
  }

  /** Bugünkü ülkenin sayfasından eski bir dönemin savaşı seçildiyse önce o yıla geçilir. */
  private async savasiBulVeAc(id: string): Promise<void> {
    const yil = savasBul(this.durum.yil, id) ? this.durum.yil : savasinYili(id);
    const savas = yil !== undefined && savasBul(yil, id);
    if (savas) await this.aramadanSavasAc(yil, savas);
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
    this.altSayfa.evreyeKay(this.sayfa.querySelector<HTMLElement>('#evre .simdi'));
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
      this.oynatmaSayaci = sonMu ? 0 : window.setTimeout(() => goster(evre + 1), evreSuresi(savas.evreler[evre]));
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
    if (this.sayfaAcik && this.karsilastirma.acik) this.karsilastirmaAcKapat(); // sayfa perdenin yerini alır
    this.ana.classList.toggle('acik', this.sayfaAcik);
    this.ana.classList.toggle('genis', this.durum.genis && !savas);
    this.sayfa.inert = !this.sayfaAcik;
    this.kureyiKaydir();
    if (this.sayfaAcik) this.sayfa.innerHTML = sayfaCiz(this.durum, harita);
    if (savas) {
      this.kure.savasGoster(savas, this.durum.evre);
      this.evreleriYaz(savas);
    } else this.kure.sec(this.durum.ulke);
    this.olaylariGoster();
    this.kure.savaslariHazirla([...this.sayfa.querySelectorAll<HTMLElement>('[data-savas]')].map((d) => d.dataset.savas!));
    void this.gecmisiYaz();
    void this.gazeteyiYaz();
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
    if (!this.sayfaAcik) this.kure.kapaliYerAyarla(0, 0);
    else if (this.altSayfa.telefon) this.kure.kapaliYerAyarla(0, this.altSayfa.kapattigi);
    else this.kure.kapaliYerAyarla(this.sayfa.offsetWidth, 0);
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
    const { sekme, ulke, savas, evre, olay, gun, yil, git } = dugme.dataset;
    if (sekme) {
      this.durum.sekme = sekme;
      this.durum.olay = null; // seçim öteki sekmenin olayıydı
      this.altSayfa.ayarla(true); // sekmeye basan okumak istiyordur
      this.ciz();
    } else if (ulke) this.adiylaAc(ulke);
    else if (savas) void this.savasiBulVeAc(savas);
    else if (olay) this.olaySec(Number(olay));
    else if (gun) this.gunSec(gun);
    else if (evre) {
      this.oynatmayiBitir();
      this.evreSec(Number(evre));
    } else if (yil) void this.yilSec(Number(yil));
    else if (git === 'dunya') this.dunyayaDon();
    else if (git === 'karsilastir') this.karsilastirmaAcKapat();
    else if (git === 'gazete') this.gazeteyiAc();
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
