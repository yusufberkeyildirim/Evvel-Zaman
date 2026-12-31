// Parçaları birbirine bağlar: tıklamalar durumu değiştirir, "ciz" ekranı duruma göre yeniler.
import { adresOku, sade, SITE, type Adres } from '../model/adres';
import { adsizYerBul, BUGUN, donemBul, savasBul, savasinYili, ulkeYazisiBul, YILLAR } from '../model/depo';
import { GAZETE_GUNLERI, gazeteAl, type Gazete } from '../model/gazete';
import type { Evre, Konum, Olay, Savas } from '../model/turler';
import { sigdir, sinirla } from '../kure/geometri';
import { Kure } from '../kure/kure';
import { kimlikAl, type HaritaUlkesi } from '../kure/veri';
import { AltSayfa } from './altSayfa';
import { Arama } from './arama';
import { bosSecim, type Durum } from './durum';
import { gazeteCiz } from './gazete';
import { Karsilastirma } from './karsilastirma';
import { odagiKoru, odakla, odakSecicisi } from './odak';
import { gazeteninGunu, paylas, paylasilacak, sayfaninAdi, sayfaninAdresi } from './paylas';
import { evreleriCiz, gecmisAdlari, gecmisCiz, sayfaCiz } from './sayfalar';
import { ZamanSeridi } from './zamanSeridi';

/** "Sırayla göster" her evrede yazısı okunacak kadar bekler (ms). */
const evreSuresi = (evre: Evre) => Math.max(5000, 2000 + evre.metin.length * 55);

function bul<T extends Element = HTMLElement>(secici: string): T {
  const oge = document.querySelector<T>(secici);
  if (!oge) throw new Error(`Sayfada ${secici} bulunamadı`);
  return oge;
}

/** Tarayıcının geçmişinde her adımla birlikte saklanır, geri dönünce sayfa bırakıldığı gibi açılır. */
interface Kayit {
  adres: string;
  durum: Durum;
  /** Sayfanın ne kadar aşağısında kalındı ve telefonda bütün ekranı kaplıyor muydu? */
  kaydirma: number;
  tam: boolean;
  /** Basılan düğme. */
  odak: string | null;
  /** Savaş bir sayfanın listesinden mi açıldı? Öyleyse "geri" düğmesi o sayfaya döner. */
  listeden: boolean;
}

export class Uygulama {
  private durum: Durum = { yil: adresOku(location.search).yil, ...bosSecim() };
  private ana = bul('main');
  private sayfa = bul('#sayfa');
  private bildirim = bul('#durum');
  /** Ekrandaki gazete. */
  private gazete: Gazete | null = null;
  private yilIstegi = 0;
  /** Yeni bir yılın haritası iniyor. */
  private haritaBekleniyor = false;
  /** Site açılırken ya da geri tuşuna basılınca: adresteki sayfanın haritası henüz inmedi, belki de inemedi. */
  private adresOnde = false;
  private savasListeden = false;
  /** Dönülecek yer (piksel). Sayfanın sonradan gelen parçaları inene kadar oraya kaydırılamayabilir. */
  private donulecekYer: number | null = null;
  private kaydirmaSayaci = 0;
  /** Sayfayı açan düğme. Sayfa kapanınca klavye odağı ona döner. */
  private acanDugme: Element | null = null;
  private oynatmaSayaci = 0;
  private paylasSayaci = 0;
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
      ulke: (yil, ad) => void this.aramadanUlkeAc(yil, ad),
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
    this.kaydirmayiDinle();
    // Dokunmada bu olay sayfa açıldıktan sonra gelir, başlığa verilen odağı geri almasın
    bul('#yazi').addEventListener('mousedown', (e) => this.sayfa.contains(document.activeElement) && e.preventDefault());
    window.addEventListener('popstate', () => {
      this.arama.kapat();
      void this.adrestekiniAc(true);
    });
    void this.adrestekiniAc();
  }

  // ---------- Seçimler ----------

  private get sayfaAcik(): boolean {
    return !!(this.durum.ulke || this.durum.adsizYer || this.durum.savasId || this.durum.donemAcik);
  }

  /** Yılı değiştirir. Aynı yerde o yıl hangi ülke varsa o açılır. adim: tarayıcının geri tuşu şimdiki yıla dönsün mü? */
  private async yilSec(yil: number, adim = false): Promise<void> {
    if (!(await this.haritayiGetir(yil, () => void this.yilSec(yil, adim)))) return;
    const { nokta, ulke, adsizYer, savasId } = this.durum;
    const yeniUlke = nokta && this.kure.bul(nokta);
    if (yeniUlke) this.ulkeAc(yeniUlke, nokta, adim, yil);
    else if (nokta && this.kure.adsizMi(nokta)) this.adsizYerAc(nokta, adim, yil);
    else if (ulke || adsizYer || savasId) this.dunyayaDon(adim, yil);
    else {
      const { tam } = this.altSayfa;
      this.sayfaAc({ ...this.durum, yil }, adim);
      this.altSayfa.ayarla(tam); // dönem sayfası okunurken yıl değişti
    }
  }

  /** Verilen yılın haritasını ekrana getirir. Harita açılmadıysa ya da bu arada başka bir yıl istendiyse false döner. */
  private async haritayiGetir(yil: number, yenidenDene: () => void, birlikteInen?: Promise<unknown>): Promise<boolean> {
    const istek = ++this.yilIstegi;
    this.serit.goster(yil);
    if (!this.haritaBekleniyor && this.kure.harita?.yil === yil) {
      this.bildir(null);
      return true;
    }
    this.haritaBekleniyor = true;
    const ilkMi = !this.kure.harita;
    const bekleme = window.setTimeout(() => istek === this.yilIstegi && this.bildir('Harita açılıyor'), 350);
    try {
      const [harita] = await Promise.all([this.kure.yilAyarla(yil), birlikteInen]);
      if (!harita || istek !== this.yilIstegi) return false; // bu arada başka bir yıl seçildi
      this.haritaBekleniyor = false;
      this.bildir(null);
      this.karsilastirma.solDegisti(yil);
      bul('#kesik').hidden = yil === BUGUN;
      bul('#gazeteDugme').hidden = yil !== BUGUN;
      this.komsulariHazirla(yil);
      if (ilkMi) this.arama.haritaGeldi();
      return true;
    } catch {
      if (istek !== this.yilIstegi) return false;
      this.haritaBekleniyor = false;
      this.serit.goster(this.durum.yil);
      this.bildir('Harita açılamadı.', yenidenDene);
      if (!this.kure.harita && yil !== BUGUN) void this.bugunuGoster(yenidenDene);
      return false;
    } finally {
      clearTimeout(bekleme);
    }
  }

  /** Bağlantıdaki yılın haritası inmediyse ekran boş kalmasın. Adres değişmez, "Yeniden dene" onu açar. */
  private async bugunuGoster(yenidenDene: () => void): Promise<void> {
    if (!(await this.haritayiGetir(BUGUN, yenidenDene))) return;
    this.durum = { ...bosSecim(), yil: BUGUN };
    this.ciz();
    this.bildir('Harita açılamadı.', yenidenDene);
  }

  /** Şeritte bir adım ötedeki haritalar önceden iner, böylece geçiş beklemeden başlar. */
  private komsulariHazirla(yil: number): void {
    const i = YILLAR.indexOf(yil);
    this.kure.onHazirla([YILLAR[i + 1], YILLAR[i - 1]].filter((y) => y !== undefined));
  }

  /** Her sayfa buradan açılır ve kapanır. adim: tarayıcının geri tuşu önceki sayfaya dönsün mü? */
  private sayfaAc(durum: Durum, adim = true): void {
    const acikti = this.sayfaAcik;
    if (adim) this.adresiYaz(false); // önceki sayfanın neresinde kalındığı saklansın
    if (!acikti) this.acanDugme = document.activeElement;
    this.savasListeden = false;
    this.durum = durum;
    this.beklenendenVazgec();
    this.altSayfa.ayarla(false);
    this.ciz();
    this.adresiYaz(adim);
    if (this.sayfaAcik) {
      if (adim) odakla(this.sayfa.querySelector('h2'));
    } else if (acikti) this.odagiGeriVer();
  }

  /** Geri dönülen sayfanın haritası beklenirken okur başka bir şeye bastı: o sayfa sonradan gelip üstüne açılmasın. */
  private beklenendenVazgec(): void {
    if (!this.adresOnde) return;
    this.adresOnde = false;
    if (!this.haritaBekleniyor) return this.bildir(null);
    const { yil } = this.durum;
    void this.haritayiGetir(yil, () => void this.yilSec(yil)).then((geldi) => geldi && this.ciz());
  }

  private ulkeAc(ulke: HaritaUlkesi, nokta?: Konum, adim = true, yil = this.durum.yil): void {
    const { ulke: onceki, sekme, genis } = this.durum;
    const konum = nokta ?? ulkeYazisiBul(yil, ulke.ad)?.konum ?? ulke.merkez;
    // Bir ülkeden ötekine geçince aynı sekme açık kalır
    this.sayfaAc({ ...bosSecim(), yil, genis, ulke: ulke.ad, nokta: konum, sekme: onceki ? sekme : '' }, adim);
    this.kure.ulkeyeUc(ulke);
  }

  /** Haritada devleti olmayan bir yere tıklandı: orada kimlerin yaşadığı anlatılır. */
  private adsizYerAc(nokta: Konum, adim = true, yil = this.durum.yil): void {
    this.sayfaAc({ ...bosSecim(), yil, genis: this.durum.genis, nokta, adsizYer: true, olay: 0 }, adim);
    this.adsizYereUc(nokta);
  }
  private adsizYereUc([lon, lat]: Konum): void {
    this.kure.uc({ lon, lat, k: Math.max(this.kure.iz.bakis.k, 1.8) });
  }

  private adiylaAc(ad: string): void {
    const ulke = this.kure.harita?.buyuktenKucuge.find((u) => u.ad === ad);
    if (ulke) this.ulkeAc(ulke);
  }

  /** Aramada seçilen ülke başka bir yıldaysa önce o yıla geçilir. */
  private async aramadanUlkeAc(yil: number, ad: string): Promise<void> {
    if (!(await this.haritayiGetir(yil, () => void this.aramadanUlkeAc(yil, ad)))) return;
    const ulke = this.kure.harita?.buyuktenKucuge.find((u) => u.ad === ad);
    if (ulke) this.ulkeAc(ulke, undefined, true, yil);
    else this.secimiTemizle(false, yil);
  }

  private secimiTemizle(adim = true, yil = this.durum.yil): void {
    this.sayfaAc({ ...bosSecim(), yil }, adim);
  }

  private dunyayaDon(adim = true, yil = this.durum.yil): void {
    this.secimiTemizle(adim, yil);
    this.dunyayaUc();
  }
  private dunyayaUc(): void {
    const { lon, lat } = this.kure.iz.bakis;
    this.kure.uc({ lon, lat: sinirla(lat, -30, 38), k: 1 });
  }

  private donemAcKapat(): void {
    if (this.durum.donemAcik && !this.durum.savasId) this.dunyayaDon();
    else this.sayfaAc({ ...bosSecim(), yil: this.durum.yil, donemAcik: true });
  }

  // ---------- Adres ve geri tuşu ----------

  /** Ekrandaki sayfayı adrese yazar. adim false ise geri tuşuna yeni bir adım eklenmez. */
  private adresiYaz(adim: boolean): void {
    if (this.adresOnde) return; // yoksa geri dönülen sayfanın yerine ekrandaki yazılırdı
    const adres = sayfaninAdresi(this.durum);
    const kayit: Kayit = {
      adres,
      durum: this.durum,
      kaydirma: this.donulecekYer ?? this.sayfa.querySelector('.govde')?.scrollTop ?? 0,
      tam: this.altSayfa.tam,
      odak: odakSecicisi(this.sayfa),
      listeden: this.savasListeden
    };
    try {
      if (adim && adres !== location.search) history.pushState(kayit, '', adres || location.pathname);
      else history.replaceState(kayit, '', adres || location.pathname);
    } catch {
      // Safari çok sık yazılan adresi reddeder, sayfa yine de çalışır
    }
    document.title = [sayfaninAdi(this.durum), 'Evvel Zaman'].filter(Boolean).join(' | ');
  }

  /** Adresteki sayfayı açar: site açılırken ve geri ya da ileri tuşuna basılınca. */
  private async adrestekiniAc(geriTusu = false): Promise<void> {
    const adres = adresOku(location.search);
    const kayit = history.state as Kayit | null;
    // Devleti olmayan yer, bugünkü haritaya bakılarak denizden ayrılır
    const kara = adres.yer ? kimlikAl(BUGUN).catch(() => null) : undefined;
    this.adresOnde = true;
    if (!(await this.haritayiGetir(adres.yil, () => void this.adrestekiniAc(geriTusu), kara))) return;
    this.adresOnde = false;

    const acikti = this.sayfaAcik;
    const yakindaydi = this.durum.ulke || this.durum.adsizYer || this.durum.savasId;
    const kayitli = kayit && this.kayitGecerliMi(kayit, adres.yil) ? kayit : null;
    this.durum = kayitli ? { ...bosSecim(), ...kayitli.durum } : this.adrestenDurum(adres);
    const savas = savasBul(adres.yil, this.durum.savasId);
    if (savas && !savas.evreler[this.durum.evre]) this.durum.evre = 0; // yazı yenilenince evreleri azalmış olabilir
    this.savasListeden = kayitli?.listeden ?? false;
    this.altSayfa.ayarla(kayitli?.tam ?? false);
    this.donulecekYer = kayitli?.kaydirma || null;
    this.ciz(true);
    this.yerineKaydir();
    this.adresiYaz(false);

    const { ulke, savasId, adsizYer, nokta } = this.durum;
    const secilen = this.kure.harita?.buyuktenKucuge.find((u) => u.ad === ulke);
    if (savasId) this.evreyeUc();
    else if (secilen) this.kure.ulkeyeUc(secilen);
    else if (adsizYer && nokta) this.adsizYereUc(nokta);
    else if (yakindaydi) this.dunyayaUc();

    if (!geriTusu) return;
    if (this.sayfaAcik) odakla((kayitli?.odak && this.sayfa.querySelector(kayitli.odak)) || this.sayfa.querySelector('h2'));
    else if (acikti) this.odagiGeriVer();
  }

  /** Saklanan sayfa, sitenin yeni sürümünde adı değişmiş ya da kaldırılmış olabilir. */
  private kayitGecerliMi({ adres, durum }: Kayit, yil: number): boolean {
    if (adres !== location.search || durum?.yil !== yil) return false;
    const ulkeVar = !durum.ulke || this.kure.harita!.ulkeler.some((u) => u.ad === durum.ulke);
    return ulkeVar && (!durum.savasId || !!savasBul(yil, durum.savasId));
  }

  /** Tanınmayan bir ad yazılıysa o yılın dünyası açılır. */
  private adrestenDurum({ yil, ulke: ad, savasId, yer, sekme = '', gazeteGunu = null }: Adres): Durum {
    const bos: Durum = { ...bosSecim(), yil };
    if (savasId) return { ...bos, savasId };
    const ulke = ad ? this.kure.harita!.buyuktenKucuge.find((u) => sade(u.ad) === ad) : yer && this.kure.bul(yer);
    if (ulke) return { ...bos, ulke: ulke.ad, nokta: yer ?? ulkeYazisiBul(yil, ulke.ad)?.konum ?? ulke.merkez, sekme };
    if (yer && this.kure.adsizMi(yer)) return { ...bos, nokta: yer, adsizYer: true, olay: 0 };
    return !ad && sekme ? { ...bos, donemAcik: true, sekme, gazeteGunu } : bos;
  }

  /** Sayfanın sonradan gelen parçaları indikçe yeniden denenir. Bu arada okur kendisi kaydırırsa vazgeçilir. */
  private yerineKaydir(): void {
    const govde = this.sayfa.querySelector('.govde');
    if (this.donulecekYer === null || !govde) return;
    govde.scrollTop = this.donulecekYer;
    if (Math.abs(govde.scrollTop - this.donulecekYer) < 2) this.donulecekYer = null;
  }

  private kaydirmayiDinle(): void {
    for (const olay of ['pointerdown', 'wheel', 'keydown'])
      this.sayfa.addEventListener(olay, () => (this.donulecekYer = null), { capture: true, passive: true });
    // Geri tuşuna basılınca adres hemen değişir, bu yüzden kalınan yer önceden yazılır
    this.sayfa.addEventListener(
      'scroll',
      () => {
        clearTimeout(this.kaydirmaSayaci);
        this.kaydirmaSayaci = window.setTimeout(() => this.adresiYaz(false), 200);
      },
      { capture: true, passive: true }
    );
  }

  /** Sayfa kapanınca klavye odağı boşta kalmasın. */
  private odagiGeriVer(): void {
    const { activeElement } = document;
    if (activeElement && activeElement !== document.body && !this.sayfa.contains(activeElement)) return;
    const acan = this.acanDugme;
    odakla(acan?.isConnected && acan !== document.body && !this.sayfa.contains(acan) ? acan : bul('#serit'));
  }

  // ---------- Gazete ----------

  private get gazeteAcik(): boolean {
    return !!gazeteninGunu(this.durum);
  }

  private gazeteyiAc(): void {
    this.sayfaAc({ ...bosSecim(), yil: this.durum.yil, donemAcik: true, sekme: 'Gazete' });
  }

  private gunSec(gun: string): void {
    this.durum.gazeteGunu = gun;
    this.durum.olay = null;
    this.altSayfa.goster(document.getElementById('gazete'));
    this.adresiYaz(false);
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
      odagiKoru(alan, () => (alan.innerHTML = gazeteCiz(gazete)));
      this.yerineKaydir();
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
    if (!(await this.haritayiGetir(yil, () => void this.yilSec(yil)))) return;
    const ulke = this.kure.bul(nokta);
    if (ulke) this.ulkeAc(ulke, nokta, true, yil);
    else if (this.kure.adsizMi(nokta)) this.adsizYerAc(nokta, true, yil);
    else this.secimiTemizle(false, yil);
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
    const listeden = this.sayfaAcik && !this.durum.savasId;
    this.sayfaAc({ ...this.durum, savasId: id, evre: 0 });
    this.savasListeden = listeden;
    this.adresiYaz(false);
    this.evreyeUc();
  }

  /** Bugünkü ülkenin sayfasından eski bir dönemin savaşı seçildiyse önce o yıla geçilir. */
  private async savasiBulVeAc(id: string): Promise<void> {
    const yil = savasBul(this.durum.yil, id) ? this.durum.yil : savasinYili(id);
    const savas = yil !== undefined && savasBul(yil, id);
    if (savas) await this.aramadanSavasAc(yil, savas);
  }

  private async aramadanSavasAc(yil: number, savas: Savas): Promise<void> {
    if (yil === this.durum.yil && !this.haritaBekleniyor) return this.savasAc(savas.id);
    if (!(await this.haritayiGetir(yil, () => void this.aramadanSavasAc(yil, savas)))) return;
    this.sayfaAc({ ...bosSecim(), yil, savasId: savas.id });
    this.evreyeUc();
  }

  private evreSec(evre: number): void {
    const savas = savasBul(this.durum.yil, this.durum.savasId);
    if (!savas?.evreler[evre]) return;
    this.durum.evre = evre;
    this.kure.savasGoster(savas, evre);
    this.evreyeUc();
    this.evreleriYaz(savas);
    const { ad, metin } = savas.evreler[evre];
    bul('#duyuru').textContent = `${evre + 1}. evre, ${ad}. ${metin}`;
    this.adresiYaz(false);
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
    if (alan) odagiKoru(alan, () => (alan.innerHTML = evreleriCiz(savas.evreler, this.durum.evre, this.oynatmaSayaci > 0)));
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
    if (this.savasListeden) {
      this.savasListeden = false; // ikinci kez basılırsa bir adım daha gidilmesin
      history.back(); // sayfa, okunduğu yerden açılır
      return;
    }
    const ulke = this.kure.harita?.buyuktenKucuge.find((u) => u.ad === this.durum.ulke);
    this.sayfaAc({ ...this.durum, savasId: null, sekme: 'Savaşlar', donemAcik: !ulke });
    if (ulke) this.kure.ulkeyeUc(ulke);
    else this.kure.uc({ ...this.kure.iz.bakis, k: 1.4 });
  }

  // ---------- Paylaşma ----------

  /** Paylaşma penceresi kendini gösterir, bağlantı kopyalandıysa ya da kopyalanamadıysa düğmede ve ekran okuyucuya söylenir. */
  private async sayfayiPaylas(dugme: HTMLElement): Promise<void> {
    const duyuru = bul('#duyuru');
    duyuru.textContent = ''; // aynı söz ikinci kez de okunsun
    const sonuc = await paylas(paylasilacak(this.durum));
    if (sonuc === 'pencere') return;
    const kopyalandi = sonuc === 'kopyalandi';
    const metin = kopyalandi ? 'Bağlantı kopyalandı' : 'Bağlantı kopyalanamadı. Bir daha dene.';
    duyuru.textContent = metin;
    clearTimeout(this.paylasSayaci);
    dugme.classList.toggle('kopyalandi', kopyalandi);
    dugme.querySelector('span')!.textContent = kopyalandi ? 'Kopyalandı' : 'Paylaş';
    if (kopyalandi) delete dugme.dataset.not;
    else dugme.dataset.not = metin; // düğmenin altında görünür
    this.paylasSayaci = window.setTimeout(
      () => {
        dugme.classList.remove('kopyalandi');
        dugme.querySelector('span')!.textContent = 'Paylaş';
        delete dugme.dataset.not;
        if (duyuru.textContent === metin) duyuru.textContent = '';
      },
      kopyalandi ? 2000 : 5000
    );
  }

  // ---------- Ekran ----------

  /** yerineDon: geri dönülen sayfa, kalınan yere kaydırılacak. */
  private ciz(yerineDon = false): void {
    this.oynatmayiBitir();
    if (!yerineDon) this.donulecekYer = null;
    clearTimeout(this.kaydirmaSayaci);
    bul('#duyuru').textContent = '';
    const { harita } = this.kure;
    if (!harita) return;
    const savas = savasBul(this.durum.yil, this.durum.savasId);
    if (this.sayfaAcik && this.karsilastirma.acik) this.karsilastirmaAcKapat(); // sayfa perdenin yerini alır
    this.ana.classList.toggle('acik', this.sayfaAcik);
    this.ana.classList.toggle('genis', this.durum.genis && !savas);
    this.sayfa.inert = !this.sayfaAcik;
    this.kureyiKaydir();
    if (this.sayfaAcik) odagiKoru(this.sayfa, () => (this.sayfa.innerHTML = sayfaCiz(this.durum, harita)));
    // Bildirimin metni bağlantının sonundadır, sayfanın adresi ona eklenir
    const bildirim = this.sayfa.querySelector<HTMLAnchorElement>('a[href*="/issues/new?"]');
    if (bildirim) bildirim.href += encodeURIComponent(`\nSayfanın adresi: ${SITE}${sayfaninAdresi(this.durum)}\n`);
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
    const { yil, ulke, nokta } = this.durum;
    if (!alan || !nokta) return;
    // Bütün yılların haritası okunur. Telefonda küre ülkeye uçarken takılmasın diye önce uçuş biter.
    if (this.altSayfa.telefon) await new Promise((bitti) => setTimeout(bitti, 1200));
    if (ulkeYazisiBul(yil, ulke)) await this.yaklasinca(alan); // yazının sonuna inmeyen okura haritalar boşuna inmesin
    if (!alan.isConnected) return;
    const adlar = await gecmisAdlari(nokta);
    if (!alan.isConnected) return;
    odagiKoru(alan, () => (alan.innerHTML = gecmisCiz(yil, adlar)));
    this.yerineKaydir();
  }

  /** Sayfa kaydırılıp alanın yarım ekran yakınına gelinince biter. */
  private yaklasinca(alan: Element): Promise<void> {
    return new Promise((bitti) => {
      const gozcu = new IntersectionObserver(
        (kayitlar) => {
          if (!kayitlar.some((k) => k.isIntersecting)) return;
          gozcu.disconnect();
          bitti();
        },
        { root: alan.closest('.govde'), rootMargin: '50%' }
      );
      gozcu.observe(alan);
    });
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
      const adim = this.adresOnde; // adres başka sayfanınsa onun üstüne yazılmasın
      this.beklenendenVazgec();
      this.ciz();
      this.adresiYaz(adim);
    } else if (ulke && yil) void this.aramadanUlkeAc(Number(yil), ulke);
    else if (ulke) this.adiylaAc(ulke);
    else if (savas) void this.savasiBulVeAc(savas);
    else if (olay) this.olaySec(Number(olay));
    else if (gun) this.gunSec(gun);
    else if (evre) {
      this.oynatmayiBitir();
      this.evreSec(Number(evre));
    } else if (yil) void this.yilSec(Number(yil), true);
    else if (git === 'dunya') this.dunyayaDon();
    else if (git === 'karsilastir') this.karsilastirmaAcKapat();
    else if (git === 'gazete') this.gazeteyiAc();
    else if (git === 'donem') this.donemAcKapat();
    else if (git === 'oynat') this.oynatDurdur();
    else if (git === 'geri') this.savastanGeri();
    else if (git === 'paylas') void this.sayfayiPaylas(dugme);
    else if (git === 'boy') this.altSayfa.ayarla(!this.altSayfa.tam);
    else if (git === 'genis') {
      this.durum.genis = !this.durum.genis;
      this.ciz();
      this.adresiYaz(false);
    }
  }

  private yaziTipleriniBekle(): void {
    const tipler = ["600 16px 'Source Sans 3'", "700 16px 'Source Sans 3'", "italic 400 16px 'Source Serif 4'"];
    Promise.all(tipler.map((t) => document.fonts.load(t, 'ağşİ')))
      .then(() => this.kure.yaziTipiGeldi())
      .catch(() => {});
  }
}
