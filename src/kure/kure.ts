// Dönen küre. Her yılın haritası önceden hazırlanmış bir resimdir. Küre dönerken yalnızca bu resim
// bir topun üzerine giydirilir, bu yüzden hızlıdır. Küre durunca keskin sınırlar bir kez üstüne çizilir.
//   harita tuvali: resim giydirilmiş küre
//   sinir tuvali : küre dururken sınırlar ve nehirler
//   yazi tuvali  : adlar ve savaş okları
import { BUGUN } from '../model/depo';
import type { Konum, Savas } from '../model/turler';
import { maskeHazirla, type Boya } from './boya';
import { cizgileriCiz, type CizgiSahnesi } from './cizgiler';
import { dokunmayiDinle } from './dokunma';
import { EkranKartiRessami } from './ekranKartiRessami';
import { sinirla, type Bakis } from './geometri';
import { IslemciRessami } from './islemciRessami';
import { Izdusum } from './izdusum';
import { DOKUNMATIK, type Renk, type Ressam } from './ressam';
import { olaylariCiz, type OlayYeri } from './olayYerleri';
import { savasCiz } from './savasOklari';
import {
  dogaAl,
  haritaAl,
  ilAl,
  ACIK_DENIZ,
  kimlikAl,
  kimlikYeri,
  kiyiAl,
  yakinPlanAl,
  yakinPlanHazirla,
  type Cizgi,
  type DogaVerisi,
  type HaritaUlkesi,
  type IlVerisi,
  type PlanBoyu,
  type YakinPlan,
  type YilHaritasi
} from './veri';
import { Adlar, YaziDeposu, YerTutucu } from './yazilar';

const SECILI: Renk = [242, 193, 90];
const TARAF_RENGI: Record<'a' | 'b', Renk> = { a: [52, 138, 142], b: [196, 84, 58] };
const EN_UZAK = 0.8;
const EN_YAKIN = 14;
const EN_YAKIN_SAVAS = 80;
/** Bilgisayar ekranında kürenin alışılmış yarıçapı ve küçük ekran sayılan sınır. */
const OLAGAN_YARICAP = 370;
const KUCUK_YARICAP = 260;

/** Kullanıcı tarayıcısında veri tasarrufunu açtıysa hiçbir şey önceden indirilmez. */
const veriTasarrufu = () => !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;

interface Ucus {
  bas: Bakis;
  son: Bakis;
  dLon: number;
  gecen: number;
  sure: number;
}
interface AcikSavas {
  savas: Savas;
  evre: number;
  /** Okların çizilme oranı, 0 ile 1 arası. */
  ilerleme: number;
  yakinPlan: YakinPlan | null;
}

export class Kure {
  readonly iz = new Izdusum();
  harita: YilHaritasi | null = null;
  tutuluyor = false;
  /** Karşılaştırma açıkken perdenin sağında aynı bakışla çizilen ikinci küre. sol: perdenin yeri (piksel). */
  yandaki: { kure: Kure; sol: number } | null = null;

  private ressam: Ressam;
  private sinirC: CanvasRenderingContext2D;
  private yaziC: CanvasRenderingContext2D;
  private azHareketIstegi = matchMedia('(prefers-reduced-motion: reduce)');
  private depo = new YaziDeposu();
  private adlar = new Adlar(this.depo);

  private kimlik: Uint16Array = new Uint16Array(0);
  private kiyi: Cizgi[] = [];
  private doga: DogaVerisi | null = null;
  private iller: IlVerisi | null = null;
  private secili: string | null = null;
  private boya: Boya | null = null;
  private disSinir: Cizgi[] = [];
  private savas: AcikSavas | null = null;
  private olaylar: OlayYeri[] = [];
  private fare: [number, number] | null = null;
  private ustunde: HaritaUlkesi | null = null;

  // Boyutlar
  private en = 0;
  private boy = 0;
  private olcek = 1;
  /** Bilgi sayfasının sağdan ve alttan kapattığı yer. */
  private sagPay = 0;
  private altPay = 0;
  private hedefYer: { cx: number; cy: number; r: number } | null = null;

  // Hareketler
  private ucus: Ucus | null = null;
  private hiz: [number, number] | null = null;
  private hedefYakinlik: number | null = null;
  private gecis = 1;
  private secim = 0;

  // Kare döngüsü
  private kare = 0;
  private sonKare = 0;
  private sonKonum = '';
  private durmaSayaci = 0;
  private sinirGizli = false;
  private yenidenBoya = false;
  private yilIstegi = 0;
  private hazirlikSayaci = 0;
  /** Küre dönerken kullanılan çözünürlük. Cihaz yavaş kalırsa düşer, küre durunca hep tam çözünürlükle çizilir. */
  private kalite = 1;
  private sonSureler: number[] = [];
  /** Çözünürlük düşürülmeden önceki kare süresi ve çözünürlük. */
  private yavasSure = 0;
  private oncekiKalite = 1;
  private kaliteSabit = false;
  /** Bu küre yandaki küreyle birlikte mi dönüyor? */
  private birlikteDonuyor = false;
  /** Bugünkü haritanın kimlikleri, 0 denizdir. */
  private kara: Awaited<ReturnType<typeof kimlikAl>> | null = null;
  private ilkHaritaGeldi = () => {};
  /** İlk harita gelince tamamlanır. */
  readonly ilkHarita = new Promise<void>((tamam) => (this.ilkHaritaGeldi = tamam));

  constructor(
    private haritaT: HTMLCanvasElement,
    private sinirT: HTMLCanvasElement,
    private yaziT: HTMLCanvasElement,
    ulkeTiklandi: (ulke: HaritaUlkesi, nokta: Konum, yandaki: boolean) => void = () => {},
    olayTiklandi: (sira: number) => void = () => {},
    adsizYerTiklandi: (nokta: Konum, yandaki: boolean) => void = () => {}
  ) {
    this.sinirC = sinirT.getContext('2d')!;
    this.yaziC = yaziT.getContext('2d')!;
    this.ressam =
      EkranKartiRessami.dene(
        haritaT,
        () => this.yuzeyiYenile(),
        () => this.yuzeyiTazele()
      ) ?? new IslemciRessami(haritaT);
    dokunmayiDinle(yaziT, this, (nokta) => {
      const olay = this.olayBul(nokta);
      if (olay) return olayTiklandi(olay.sira);
      const yandaki = !!this.yandaki && this.iz.ekran(...nokta)[0] > this.yandaki.sol;
      const kure = yandaki ? this.yandaki!.kure : this;
      const ulke = kure.bul(nokta);
      if (ulke) ulkeTiklandi(ulke, nokta, yandaki);
      else if (kure.adsizMi(nokta)) adsizYerTiklandi(nokta, yandaki);
    });
    // Bugün her karanın bir sahibi var, bu yüzden bugünkü harita denizi karadan ayırır
    kimlikAl(BUGUN)
      .then((kimlik) => (this.kara = kimlik))
      .catch(() => {});
    new ResizeObserver(() => this.boyutla()).observe(haritaT.parentElement!);
    this.boyutla();
  }

  // ---------- Dışarıdan kullanılanlar ----------

  get azHareket(): boolean {
    return this.azHareketIstegi.matches;
  }

  /** Haritayı verilen yıla çevirir. Bu arada başka bir yıl istendiyse null döner. */
  async yilAyarla(yil: number): Promise<YilHaritasi | null> {
    const istek = ++this.yilIstegi;
    const [harita, kimlik, kiyi] = await Promise.all([haritaAl(yil), kimlikAl(yil), kiyiAl('kiyi'), this.ressam.hazirla(yil)]);
    if (istek !== this.yilIstegi) return null;
    this.harita = harita;
    this.kimlik = kimlik;
    this.kiyi = kiyi;
    this.gecis = this.ressam.goster(yil) && !this.azHareket ? 0 : 1;
    this.secili = this.savas = this.ustunde = this.iller = null;
    this.boyaAyarla(null);
    this.adlar.temizle();
    this.ilkHaritaGeldi();
    if (!this.doga) void this.ayrintilariGetir();
    return harita;
  }

  /** Nehirler, şehirler ve il sınırları ilk haritayı bekletmesin diye ondan sonra iner. */
  private async ayrintilariGetir(): Promise<void> {
    try {
      this.doga = await dogaAl();
      this.yenile();
    } catch {
      // nehirler gelmezse harita onlarsız çalışır
    }
    // İl sınırları önceden iner, böylece ilk ülke açılınca sonradan belirmez
    await ilAl('').catch(() => {});
  }

  /** Verilen yılların haritalarını sırayla ve arka planda hazırlar. */
  onHazirla(yillar: number[]): void {
    const istek = this.yilIstegi;
    if (veriTasarrufu()) return;
    clearTimeout(this.hazirlikSayaci);
    this.hazirlikSayaci = window.setTimeout(async () => {
      for (const yil of yillar) {
        if (istek !== this.yilIstegi) return; // başka bir yıla geçildi, sıra yenisinin komşularında
        await Promise.all([haritaAl(yil), kimlikAl(yil), this.ressam.onHazirla(yil)]).catch(() => {});
      }
      this.ressam.yakiniHazirla?.();
    }, 700);
  }

  /** Bir ülkeyi seçer, ad null ise seçimi kaldırır. */
  sec(ad: string | null): void {
    if (ad === this.secili && !this.savas) return;
    this.secili = ad;
    this.savas = this.iller = null;
    this.boyaAyarla(ad ? new Map([[ad, SECILI]]) : null);
    const kod = this.harita?.ulkeler.find((u) => u.ad === ad)?.ilKodu;
    if (!kod) return;
    ilAl(kod)
      .then((iller) => {
        if (this.secili !== ad) return;
        this.iller = iller;
        this.yenile();
      })
      .catch(() => {});
  }

  /** Savaşın iki tarafını boyar, okları seçilen evreye kadar çizer. */
  savasGoster(savas: Savas, evre: number): void {
    const ayni = this.savas?.savas === savas;
    if (!ayni) {
      this.secili = this.iller = null;
      const boya: Boya = new Map();
      for (const taraf of ['a', 'b'] as const) for (const ad of savas.taraflar[taraf].haritadakiAdlar) boya.set(ad, TARAF_RENGI[taraf]);
      this.boyaAyarla(boya);
    }
    this.savas = { savas, evre, ilerleme: this.azHareket ? 1 : 0, yakinPlan: ayni ? this.savas!.yakinPlan : null };
    this.iste();
    if (!ayni) this.yakinPlaniGetir(savas);
  }

  /** Küçük resim hemen görünür, ayrıntılısı inince yerini alır. */
  private yakinPlaniGetir(savas: Savas): void {
    let tamGeldi = false;
    const gecersiz = () => tamGeldi || this.savas?.savas !== savas;
    const getir = async (boy: PlanBoyu) => {
      if (gecersiz()) return;
      const plan = await yakinPlanAl(savas.id, boy);
      if (!plan || gecersiz()) return plan?.resim.close();
      await this.ressam.planHazirla(plan);
      if (gecersiz()) return;
      tamGeldi = boy === 'tam';
      this.savas!.yakinPlan = plan;
      this.sonKonum = '';
      this.iste();
    };
    getir('tam').catch(() => {});
    // Ayrıntılısı önceden indiyse küçüğü hiç gerekmez
    setTimeout(() => getir('on').catch(() => {}), 150);
  }

  /** Listedeki savaşların haritalarını önceden indirir. */
  savaslariHazirla(savaslar: string[]): void {
    if (savaslar.length && !veriTasarrufu()) void yakinPlanHazirla(savaslar, ['on', 'tam']);
  }

  /** Dönemin olaylarını geçtikleri yerde işaretler. Boş liste işaretleri kaldırır. */
  olaylariGoster(olaylar: OlayYeri[]): void {
    if (!olaylar.length && !this.olaylar.length) return;
    this.olaylar = olaylar;
    this.iste();
  }

  /** Noktaya en yakın olay işareti, parmakla da tutulabilsin diye payı geniştir. */
  private olayBul(nokta: Konum): OlayYeri | null {
    const [x, y] = this.iz.ekran(...nokta);
    const uzaklik = (o: OlayYeri) => {
      const [ox, oy, z] = this.iz.ekran(...o.konum);
      return z < 0.2 ? Infinity : Math.hypot(ox - x, oy - y);
    };
    const enYakin = this.olaylar.reduce<OlayYeri | null>((iyi, o) => (!iyi || uzaklik(o) < uzaklik(iyi) ? o : iyi), null);
    return enYakin && uzaklik(enYakin) <= (DOKUNMATIK ? 22 : 12) ? enYakin : null;
  }

  /** Telefonda küre küçük kalır. Aynı ayrıntının görünmesi için yakınlık sınırları bununla çarpılır. */
  get buyutme(): number {
    const { r } = this.ortaYer();
    return this.telefon && r < KUCUK_YARICAP ? OLAGAN_YARICAP / r : 1;
  }

  bul([lon, lat]: Konum): HaritaUlkesi | null {
    return this.harita?.ulkeler[this.kimlik[kimlikYeri(lon, lat)] - 1] ?? null;
  }

  /** Kara olduğu hâlde bu yılın haritasında hiçbir devlete ait değil mi? */
  adsizMi(nokta: Konum): boolean {
    const kara = this.kara?.[kimlikYeri(...nokta)] ?? 0;
    return kara > 0 && kara < ACIK_DENIZ && !this.bul(nokta);
  }

  uc(hedef: Bakis, sure?: number): void {
    this.hareketiDurdur();
    const bas = { ...this.iz.bakis };
    const dLon = ((((hedef.lon - bas.lon + 540) % 360) + 360) % 360) - 180; // kısa yoldan dön
    if (this.azHareket) this.iz.bakis = { ...hedef };
    else this.ucus = { bas, son: hedef, dLon, gecen: 0, sure: sure ?? sinirla(420 + Math.hypot(dLon, hedef.lat - bas.lat) * 4, 480, 900) };
    this.iste();
  }

  ulkeyeUc(ulke: HaritaUlkesi): void {
    const [lon, lat] = ulke.merkez;
    const doluluk = this.buyutme > 1 ? 0.95 : 0.74; // küçük ekranda ülke haritayı daha çok doldurur
    this.uc({ lon, lat, k: sinirla(doluluk / Math.sin(Math.min(ulke.yaricap, 1.3)), 1, 5.2 * this.buyutme) });
  }

  /** Yumuşak yakınlaşma (tekerlek ve düğmeler). */
  zum(carpan: number): void {
    this.ucus = null;
    this.hedefYakinlik = sinirla((this.hedefYakinlik ?? this.iz.bakis.k) * carpan, EN_UZAK, this.enYakin);
    this.iste();
  }

  /** Bilgi sayfası haritanın sağını ya da altını kapatınca küre boş kalan yerin ortasına kayar. */
  kapaliYerAyarla(sag: number, alt: number): void {
    if (sag === this.sagPay && alt === this.altPay) return;
    this.sagPay = sag;
    this.altPay = alt;
    this.hedefYer = this.ortaYer();
    if (this.azHareket || !this.harita) this.hedefeOtur();
    this.iste();
  }

  /** Öteki kürenin baktığı yere aynı karede geçer, böylece perdenin iki yanı hiç kaymaz. */
  esle(oteki: Kure, donuyor: boolean): void {
    const { bakis, cx, cy, r } = oteki.iz;
    this.hedefYer = null;
    Object.assign(this.iz, { bakis: { ...bakis }, cx, cy, r });
    this.kalite = oteki.kalite;
    this.birlikteDonuyor = donuyor;
    cancelAnimationFrame(this.kare);
    this.dongu(performance.now());
  }

  yaziTipiGeldi(): void {
    this.depo.temizle();
    this.iste();
  }

  // ---------- Dokunma için ----------

  hareketiDurdur(): void {
    this.ucus = this.hiz = this.hedefYakinlik = null;
  }
  cevir(dLon: number, dLat: number): void {
    const b = this.iz.bakis;
    b.lon += dLon;
    b.lat = sinirla(b.lat + dLat, -85, 85);
    this.iste();
  }
  savur(lonHizi: number, latHizi: number): void {
    if (!this.azHareket) this.hiz = [lonHizi, latHizi];
  }
  yakinlastir(carpan: number): void {
    this.iz.bakis.k = sinirla(this.iz.bakis.k * carpan, EN_UZAK, this.enYakin);
    this.iste();
  }
  fareUstunde(p: [number, number] | null): void {
    if (this.yandaki) {
      const { kure, sol } = this.yandaki;
      const sagda = !!p && p[0] > sol;
      kure.fareUstunde(sagda ? p : null);
      if (sagda) p = null;
    }
    const nokta = p && this.iz.konum(...p);
    this.fare = p;
    this.ustunde = nokta && this.bul(nokta);
    this.yaziT.style.cursor = this.ustunde || (nokta && (this.olayBul(nokta) || this.adsizMi(nokta))) ? 'pointer' : '';
    this.iste();
  }

  // ---------- Boyutlar ve boya ----------

  private get enYakin(): number {
    return (this.savas ? EN_YAKIN_SAVAS : EN_YAKIN) * this.buyutme;
  }

  private boyutla(): void {
    const { clientWidth: en, clientHeight: boy } = this.haritaT.parentElement!;
    if (!en || !boy) return;
    this.en = en;
    this.boy = boy;
    this.olcek = Math.min(DOKUNMATIK ? 3 : 2, window.devicePixelRatio || 1); // telefon ekranının noktaları daha sık
    if (this.olcek !== this.depo.olcek) this.depo.temizle();
    this.depo.olcek = this.olcek;
    this.hedefYer = this.ortaYer();
    this.hedefeOtur();
    for (const tuval of [this.sinirT, this.yaziT]) {
      tuval.width = Math.round(en * this.olcek);
      tuval.height = Math.round(boy * this.olcek);
    }
    this.sonKonum = '';
    this.iste();
  }

  private get telefon(): boolean {
    return this.en <= 820 || this.boy <= 460;
  }

  private ortaYer() {
    const en = this.en - this.sagPay;
    const boy = this.boy - this.altPay;
    const sigan = Math.min(en, boy) / 2 - Math.min(36, en * 0.05);
    // Dik tutulan telefonda küre yanlardan biraz taşar, yoksa altı ve üstü boş kalır
    const r = this.telefon && boy > en * 1.25 ? Math.min(en * 0.6, boy * 0.45) : sigan;
    return { cx: en / 2, cy: boy / 2, r: Math.max(60, r) };
  }
  private hedefeOtur(): void {
    if (this.hedefYer) Object.assign(this.iz, this.hedefYer);
    this.hedefYer = null;
  }

  private boyaAyarla(boya: Boya | null): void {
    this.boya = boya;
    this.disSinir = [];
    if (boya && this.harita) {
      const maske = maskeHazirla(this.harita, this.kimlik, this.kiyi, boya);
      this.disSinir = maske.disSinir;
      this.ressam.maskeKoy(maske.resim);
      this.secim = this.ressam.tur === 'ekranKarti' && !this.azHareket && this.secim < 0.5 ? 0.2 : 1;
    } else this.ressam.maskeKoy(null);
    this.yenidenBoya = true;
    this.sonKonum = '';
    this.iste();
  }

  // ---------- Kare döngüsü ----------

  /** Bir kare çizilmesini ister. Hareket yoksa hiçbir şey çizilmez, bilgisayar yorulmaz. */
  iste(): void {
    if (this.kare) return;
    this.sonKare = performance.now();
    this.kare = requestAnimationFrame((t) => this.dongu(t));
  }

  /** Küre dururken yeni bir veri geldiyse sınırları ve adları yeniden çizer. */
  private yenile(): void {
    this.iste();
    if (!this.sinirGizli) this.sinirlariCiz();
  }

  /** Haritaya yeni bir ayrıntı eklendi: küre duruyorsa bile yüzeyi yeniden çizilir. */
  private yuzeyiTazele(): void {
    this.yenidenBoya = true;
    this.iste();
  }

  /** Ekran kartı sıfırlandı: her şey baştan çizilir. */
  private yuzeyiYenile(): void {
    if (this.savas) {
      this.savas.yakinPlan = null;
      this.yakinPlaniGetir(this.savas.savas);
    }
    this.sonKonum = '';
    this.iste();
  }

  private dongu(t: number): void {
    this.kare = 0;
    if (!this.harita) return;
    const gecen = Math.max(1, t - this.sonKare);
    const dt = Math.min(50, gecen);
    this.sonKare = t;

    const suruyor = this.hareketEttir(dt) || this.birlikteDonuyor;
    this.birlikteDonuyor = false;
    const { bakis, cx, cy, r } = this.iz;
    const konum = [bakis.lon, bakis.lat, bakis.k, this.en, this.boy, cx, cy, r].join();
    const degisti = konum !== this.sonKonum;
    this.sonKonum = konum;
    if (degisti) this.ustunde = null;
    this.iz.guncelle();

    const hizli = this.ressam.tur === 'ekranKarti';
    if (suruyor && hizli) this.hiziOlc(gecen);
    if (suruyor || degisti) this.sinirlariBeklet();
    // Sayfa yerine oturduysa arkasında kalan bölüm hareket sürerken çizilmez, küre durunca tamamlanır
    const gizliAlt = this.hedefYer ? 0 : Math.max(0, this.altPay - 20);
    // Yalnızca yazılar değişiyorsa küre yeniden çizilmez
    if (suruyor || degisti || this.yenidenBoya) {
      const hareketli = suruyor || this.tutuluyor;
      const cizgiler = this.savasiKartCizer || (this.sinirGizli && this.kalite > 0.5) ? this.cizgiSahnesi() : undefined;
      const hareketOlcegi = Math.min(2, this.olcek) * this.kalite;
      this.ressam.ciz(this.gorunum(gizliAlt), !hizli ? 0.5 : hareketli ? hareketOlcegi : this.olcek, cizgiler);
    }
    this.yenidenBoya = false;

    const yaziSuruyor = this.yazilariCiz(dt, suruyor);
    this.yandaki?.kure.esle(this, suruyor);
    if ((suruyor || yaziSuruyor) && !this.kare) this.kare = requestAnimationFrame((s) => this.dongu(s));
  }

  /** Süren hareketleri bir adım ilerletir. Hareket bitmediyse true döner. */
  private hareketEttir(dt: number): boolean {
    const b = this.iz.bakis;
    let suruyor = false;
    if (this.ucus) {
      const u = this.ucus;
      u.gecen += dt;
      const x = Math.min(1, u.gecen / u.sure);
      const e = 1 - (1 - x) ** 3; // hızlı başlar, yumuşak durur
      b.lon = u.bas.lon + u.dLon * e;
      b.lat = u.bas.lat + (u.son.lat - u.bas.lat) * e;
      b.k = u.bas.k * (u.son.k / u.bas.k) ** e;
      if (x >= 1) this.ucus = null;
      suruyor = true;
    }
    if (this.hiz && !this.tutuluyor) {
      b.lon += this.hiz[0] * dt;
      b.lat = sinirla(b.lat + this.hiz[1] * dt, -85, 85);
      const surtunme = Math.exp(-dt * 0.004);
      this.hiz = [this.hiz[0] * surtunme, this.hiz[1] * surtunme];
      if (Math.hypot(...this.hiz) * this.iz.yaricap < 0.7) this.hiz = null;
      suruyor = true;
    }
    if (this.hedefYakinlik) {
      b.k += (this.hedefYakinlik - b.k) * (1 - Math.exp(-dt * 0.016));
      if (Math.abs(this.hedefYakinlik - b.k) < 0.003 * b.k) {
        b.k = this.hedefYakinlik;
        this.hedefYakinlik = null;
      }
      suruyor = true;
    }
    if (this.hedefYer) {
      const oran = 1 - Math.exp(-dt * 0.013);
      let fark = 0;
      for (const ad of ['cx', 'cy', 'r'] as const) {
        this.iz[ad] += (this.hedefYer[ad] - this.iz[ad]) * oran;
        fark = Math.max(fark, Math.abs(this.hedefYer[ad] - this.iz[ad]));
      }
      if (fark < 0.4) this.hedefeOtur();
      suruyor = true;
    }
    if (this.gecis < 1) {
      this.gecis = Math.min(1, this.gecis + dt / 420);
      suruyor = true;
    }
    if (this.boya ? this.secim < 1 : this.secim > 0) {
      const aninda = this.ressam.tur === 'islemci';
      this.secim = aninda ? (this.boya ? 1 : 0) : sinirla(this.secim + (this.boya ? dt : -dt) / 180, 0, 1);
      suruyor = true;
    }
    return suruyor;
  }

  private gorunum(gizliAlt = 0) {
    const { matris, cx, cy, yaricap } = this.iz;
    return { matris, cx, cy, yaricap, en: this.en, boy: this.boy, gecis: this.gecis, secim: this.secim, gizliAlt };
  }

  /** Kareler yetişmiyorsa çözünürlüğü düşürür. Düşürmek hızlandırmadıysa sorun çözünürlük değildir, geri alır. */
  private hiziOlc(ms: number): void {
    if (this.kaliteSabit) return;
    this.sonSureler.push(ms);
    if (this.sonSureler.length < 20) return;
    // Ortanca süreye bakılır: bir savaş açılırken takılan tek kare çözünürlüğü düşürmesin
    const sure = this.sonSureler.sort((a, b) => a - b)[10];
    this.sonSureler = [];
    if (sure < 24) return;
    if (this.yavasSure && sure > this.yavasSure * 0.85) {
      this.kalite = this.oncekiKalite;
      this.kaliteSabit = true; // örneğin pil tasarrufundaki telefon ekranı zaten yarı hızda yeniler
      return;
    }
    if (this.kalite <= 0.5) return;
    this.yavasSure = sure;
    this.oncekiKalite = this.kalite;
    this.kalite = this.kalite > 0.75 ? 0.7 : 0.5;
  }

  // ---------- Sınırlar: hareket ederken gizlenir, durunca çizilir ----------

  private sinirlariBeklet(): void {
    if (!this.sinirGizli) this.sinirGoster(false);
    clearTimeout(this.durmaSayaci);
    this.durmaSayaci = window.setTimeout(() => this.durdu(), 110);
  }

  private durdu(): void {
    if (this.kare && (this.ucus || this.hiz || this.hedefYakinlik || this.hedefYer)) return;
    // Ekran kartı tam çözünürlükle, işlemci pürüzsüz ama tek kat çizer
    if (this.ressam.tur === 'islemci') this.ressam.ciz(this.gorunum(), 1);
    else this.ressam.ciz(this.gorunum(), this.olcek, this.savasiKartCizer ? this.cizgiSahnesi() : undefined);
    this.sinirlariCiz();
    this.sinirGoster(true, this.ressam.tur === 'islemci' ? 'opacity .14s' : 'none');
  }

  private sinirGoster(gorunsun: boolean, gecis = 'none'): void {
    this.sinirGizli = !gorunsun;
    this.sinirT.style.transition = gecis;
    this.sinirT.style.opacity = gorunsun ? '1' : '0';
  }
  private sinirTemizle(): void {
    this.sinirC.setTransform(this.olcek, 0, 0, this.olcek, 0, 0);
    this.sinirC.clearRect(0, 0, this.en, this.boy);
  }
  /** Savaş açıkken küre dururken de her şeyi ekran kartı çizer: büyük yakın planı tuvale aktarmak telefonda takılma yapar. */
  private get savasiKartCizer(): boolean {
    return !!this.savas && this.ressam.tur === 'ekranKarti';
  }
  private cizgiSahnesi(): CizgiSahnesi {
    return {
      harita: this.harita!,
      kiyi: this.kiyi,
      doga: this.doga,
      iller: this.iller,
      disSinir: this.disSinir,
      yakinPlan: this.savas?.yakinPlan ?? null
    };
  }
  private sinirlariCiz(): void {
    if (!this.harita) return;
    this.sinirTemizle();
    if (this.savasiKartCizer) return;
    cizgileriCiz(this.sinirC, this.iz, this.cizgiSahnesi(), this.en, this.boy, this.olcek, this.ressam.incelik(this.iz));
  }

  // ---------- Yazılar ve savaş okları ----------

  private yazilariCiz(dt: number, hareketVar: boolean): boolean {
    const c = this.yaziC;
    const yer = new YerTutucu(this.en - this.sagPay, this.boy - this.altPay);
    c.setTransform(this.olcek, 0, 0, this.olcek, 0, 0);
    c.clearRect(0, 0, this.en, this.boy);
    c.strokeStyle = '#5B4637'; // kürenin kenarı
    c.lineWidth = 2;
    c.beginPath();
    c.arc(this.iz.cx, this.iz.cy, this.iz.yaricap, 0, 7);
    c.stroke();

    let suruyor = false;
    this.depo.hak = hareketVar ? 3 : Infinity;
    const s = this.savas;
    if (s?.savas.evreler.length) {
      if (!this.ucus && !this.hedefYer) s.ilerleme = Math.min(1, s.ilerleme + dt / 1000);
      savasCiz(c, this.iz, s.savas.evreler, s.evre, s.ilerleme, this.depo, yer);
      suruyor = s.ilerleme < 1;
    }
    if (this.olaylar.length) olaylariCiz(c, this.iz, this.olaylar, this.depo, yer);
    const sahne = {
      harita: this.harita!,
      doga: this.doga,
      iller: this.iller,
      secili: this.secili,
      savasAcik: !!s,
      boyali: (ad: string) => !!this.boya?.has(ad)
    };
    if (this.adlar.ciz(c, this.iz, sahne, yer, dt, this.azHareket)) suruyor = true;

    // Adı haritada zaten yazan ülkenin adı farenin yanında yinelenmez
    if (this.ustunde && this.fare && !this.tutuluyor && !hareketVar && !this.adlar.yaziyorMu(this.ustunde)) {
      const { tuval, w, h } = this.depo.al(this.ustunde.ad, 16, 'ipucu');
      c.drawImage(tuval, sinirla(this.fare[0] + 12, 0, yer.en - w - 6), Math.min(yer.boy - h, this.fare[1] + 14), w, h);
    }
    return suruyor;
  }
}
