// Haritadaki adlar: ülkeler, şehirler, denizler, dağlar. Üst üste binecek adlar yazılmaz.
import { BUGUN, tarihiYerler, ulkeYazisiBul } from '../model/depo';
import type { Konum } from '../model/turler';
import { sinirla } from './geometri';
import type { Izdusum } from './izdusum';
import { tuvalAc, type DogaVerisi, type HaritaUlkesi, type IlVerisi, type YilHaritasi } from './veri';

const SANS = "'Source Sans 3', sans-serif";
const SERIF = "'Source Serif 4', serif";
interface YaziBicimi {
  kalin: string;
  aile: string;
  renk: string;
  dis?: string;
  disKalinlik?: number;
  /** Uzun adlar iki satıra bölünsün mü? */
  bol?: boolean;
}
const BICIM = {
  ulke: { kalin: '600', aile: SANS, renk: '#2A1C12', dis: 'rgba(255,248,236,.55)', disKalinlik: 3, bol: true },
  secili: { kalin: '700', aile: SANS, renk: '#2A1C12', dis: 'rgba(255,240,205,.8)', disKalinlik: 4, bol: true },
  deniz: { kalin: 'italic 400', aile: SERIF, renk: '#A9BFC0', bol: true },
  sehir: { kalin: '600', aile: SANS, renk: '#2A1C12', dis: 'rgba(255,240,205,.9)', disKalinlik: 4 },
  yer: { kalin: '600', aile: SANS, renk: '#2A1C12', dis: 'rgba(255,248,236,.85)', disKalinlik: 3.5 },
  dag: { kalin: 'italic 600', aile: SERIF, renk: '#5A3A22', dis: 'rgba(255,246,230,.6)', disKalinlik: 3, bol: true },
  bolge: { kalin: 'italic 400', aile: SERIF, renk: '#3B2818', dis: 'rgba(255,246,230,.6)', disKalinlik: 3, bol: true },
  su: { kalin: 'italic 600', aile: SERIF, renk: '#1F4C54', dis: 'rgba(255,250,240,.7)', disKalinlik: 3, bol: true },
  il: { kalin: '400', aile: SANS, renk: '#3A281C', dis: 'rgba(255,248,236,.7)', disKalinlik: 3 },
  ipucu: { kalin: '600', aile: SANS, renk: '#FFFFFF', dis: '#2A1C12', disKalinlik: 5 }
} satisfies Record<string, YaziBicimi>;
export type YaziTuru = keyof typeof BICIM;

const OKYANUSLAR: [string, number, number][] = [
  ['Atlas Okyanusu', -35, 28],
  ['Büyük Okyanus', -150, 5],
  ['Büyük Okyanus', 165, 20],
  ['Hint Okyanusu', 78, -20],
  ['Güney Atlas', -15, -25]
];
/** Adı ülkenin tam ortasına yazılınca güzel durmayanlar. */
const AD_YERI: Record<string, Konum> = { 'Osmanlı İmparatorluğu': [34, 38.3], 'Roma İmparatorluğu': [1.8, 46.2], Türkiye: [35.6, 38.4] };

/** Yer dar olunca yazılan ad. */
const KISA_AD: Record<string, string> = { 'Birleşik Arap Cumhuriyeti': 'Mısır' };
/** Haritada ülke adları bundan küçük yazılmaz. */
const EN_KUCUK_AD = 12;

export interface YaziResmi {
  tuval: HTMLCanvasElement;
  w: number;
  h: number;
}
/** [sol, üst, sağ, alt] */
type Kutu = [number, number, number, number];

/** Ekranda dolu olan yerleri tutar, yeni yazının sığıp sığmadığını söyler. */
export class YerTutucu {
  private dolu: Kutu[] = [];
  constructor(
    readonly en: number,
    readonly boy: number
  ) {}

  bosMu(k: Kutu): boolean {
    if (k[0] < 4 || k[2] > this.en - 4 || k[1] < 2 || k[3] > this.boy - 2) return false;
    return !this.dolu.some((d) => k[0] < d[2] && k[2] > d[0] && k[1] < d[3] && k[3] > d[1]);
  }
  doldur(...kutular: Kutu[]): void {
    this.dolu.push(...kutular);
  }
  ekrandaMi(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x <= this.en && y <= this.boy;
  }
}

/** Her yazıyı bir kez çizip saklar, sonraki karelerde hazır resmi kullanır. */
export class YaziDeposu {
  private resimler = new Map<string, YaziResmi>();
  private olculer = new Map<string, [number, number]>();
  private cetvel = tuvalAc(1, 1).getContext('2d')!;
  olcek = 1;
  /** Bu karede daha kaç yeni yazı hazırlanabilir? Küre dönerken sınırlıdır ki kare takılmasın. */
  hak = Infinity;

  temizle(): void {
    this.resimler.clear();
    this.olculer.clear();
  }

  /** Yazının ekranda kaplayacağı en ve boy. Resmi hazırlamadan bulunur. */
  olc(metin: string, boy: number): [number, number] {
    let olcu = this.olculer.get(metin);
    if (!olcu) {
      this.cetvel.font = `600 100px ${SANS}`;
      const satirlar = satirlaraBol(metin);
      olcu = [Math.max(...satirlar.map((s) => this.cetvel.measureText(s).width)) / 100, satirlar.length];
      this.olculer.set(metin, olcu);
    }
    return [olcu[0] * boy, olcu[1] * boy];
  }

  /**
   * Yazı hazır değilse ve bu karenin hakkı bittiyse yakın boydaki hazır resim büyütülüp verilir,
   * o da yoksa null döner ve yazı sonraki kareye kalır.
   */
  hakVarsaAl(metin: string, boy: number, tur: YaziTuru): YaziResmi | null {
    if (this.resimler.has(metin + boy + tur) || this.hak-- > 0) return this.al(metin, boy, tur);
    for (const fark of [-2, 2, -4, 4, -6, 6]) {
      const yakin = this.resimler.get(metin + (boy + fark) + tur);
      if (!yakin) continue;
      const oran = boy / (boy + fark);
      return { tuval: yakin.tuval, w: yakin.w * oran, h: yakin.h * oran };
    }
    return null;
  }

  al(metin: string, boy: number, tur: YaziTuru): YaziResmi {
    const anahtar = metin + boy + tur;
    const hazir = this.resimler.get(anahtar);
    if (hazir) return hazir;
    const b: YaziBicimi = BICIM[tur];
    const satirlar = b.bol ? satirlaraBol(metin) : [metin];
    const aralik = boy * 1.04;
    const yazitipi = `${b.kalin} ${boy}px ${b.aile}`;
    const tuval = tuvalAc(1, 1);
    const c = tuval.getContext('2d')!;
    c.font = yazitipi;
    const w = Math.ceil(Math.max(...satirlar.map((s) => c.measureText(s).width))) + 10;
    const h = Math.ceil(satirlar.length * aralik + 10);
    tuval.width = w * this.olcek;
    tuval.height = h * this.olcek;
    c.scale(this.olcek, this.olcek);
    c.font = yazitipi;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    satirlar.forEach((satir, i) => {
      const y = h / 2 + (i - (satirlar.length - 1) / 2) * aralik;
      if (b.dis) {
        c.strokeStyle = b.dis;
        c.lineWidth = b.disKalinlik ?? 3;
        c.strokeText(satir, w / 2, y);
      }
      c.fillStyle = b.renk;
      c.fillText(satir, w / 2, y);
    });
    if (this.resimler.size > 600) this.resimler.clear();
    const resim = { tuval, w, h };
    this.resimler.set(anahtar, resim);
    return resim;
  }
}

/** Uzun adları iki satıra böler. */
function satirlaraBol(metin: string): string[] {
  if (metin.length <= 13 || !metin.includes(' ')) return [metin];
  const kelimeler = metin.split(' ');
  const bolumler = kelimeler.slice(1).map((_, i) => [kelimeler.slice(0, i + 1).join(' '), kelimeler.slice(i + 1).join(' ')]);
  return bolumler.reduce((iyi, b) => (Math.abs(b[0].length - b[1].length) < Math.abs(iyi[0].length - iyi[1].length) ? b : iyi));
}

export interface YaziSahnesi {
  harita: YilHaritasi;
  doga: DogaVerisi | null;
  iller: IlVerisi | null;
  secili: string | null;
  boyali: (ad: string) => boolean;
  /** Savaş açıkken şehir ve dağ adları yazılmaz, harita sade kalır. */
  savasAcik: boolean;
}
interface Yazi {
  resim: YaziResmi;
  x: number;
  y: number;
  nokta?: { x: number; y: number; baskent: boolean };
  belirme: number;
}

/** Hangi adların yazılacağını seçer ve onları yavaşça belirterek çizer. */
export class Adlar {
  private gorunen = new Map<string, Yazi>();
  constructor(private depo: YaziDeposu) {}

  temizle(): void {
    this.gorunen.clear();
  }

  /** Adlar hâlâ belirmekteyse true döner, yani bir kare daha gerekir. */
  ciz(c: CanvasRenderingContext2D, iz: Izdusum, sahne: YaziSahnesi, yer: YerTutucu, dt: number, aninda: boolean): boolean {
    const istenen = this.sec(iz, sahne, yer);
    let suruyor = false;
    istenen.forEach((yazi, anahtar) => {
      yazi.belirme = aninda ? 1 : Math.min(1, (this.gorunen.get(anahtar)?.belirme ?? 0) + dt / 130);
      if (yazi.belirme < 1) suruyor = true;
      c.globalAlpha = yazi.belirme;
      if (yazi.nokta) {
        const { x, y, baskent } = yazi.nokta;
        c.fillStyle = '#2A1C12';
        c.strokeStyle = '#FFF6E8';
        c.lineWidth = 1.5;
        c.beginPath();
        if (baskent) c.rect(x - 4, y - 4, 8, 8);
        else c.arc(x, y, 3.2, 0, 7);
        c.fill();
        c.stroke();
      }
      c.drawImage(yazi.resim.tuval, yazi.x, yazi.y, yazi.resim.w, yazi.resim.h);
    });
    c.globalAlpha = 1;
    this.gorunen = istenen;
    return suruyor || this.depo.hak < 0; // sonraki kareye kalan yazı varsa
  }

  /** Önemli olandan başlayarak sığan adları seçer. */
  /** Ülkenin adı şu an haritada yazıyor mu? */
  yaziyorMu(u: HaritaUlkesi): boolean {
    return this.gorunen.has(u.ad + u.i);
  }

  private sec(iz: Izdusum, sahne: YaziSahnesi, yer: YerTutucu): Map<string, Yazi> {
    const { harita, doga, secili } = sahne;
    const { yil } = harita;
    const secilen = new Map<string, Yazi>();
    const yakinlik = iz.yakinlik;

    const ortala = (anahtar: string, ad: string, lon: number, lat: number, boy: number, tur: YaziTuru, kaymalar = [0]): boolean => {
      const [x, y, z] = iz.ekran(lon, lat);
      if (z < 0.42 || !yer.ekrandaMi(x, y)) return false;
      const resim = this.depo.hakVarsaAl(ad, boy, tur);
      if (!resim) return false;
      const kutu: Kutu = [x - resim.w / 2, y - resim.h / 2, x + resim.w / 2, y + resim.h / 2];
      const kay = kaymalar.find((d) => yer.bosMu([kutu[0], kutu[1] + d * resim.h, kutu[2], kutu[3] + d * resim.h]));
      if (kay === undefined) return false;
      kutu[1] += kay * resim.h;
      kutu[3] += kay * resim.h;
      yer.doldur(kutu);
      secilen.set(anahtar, { resim, x: kutu[0], y: kutu[1], belirme: 0 });
      return true;
    };
    /** Noktanın sağına, sığmazsa soluna yazar. */
    const noktayla = (anahtar: string, ad: string, [lon, lat]: Konum, boy: number, tur: YaziTuru, baskent: boolean): boolean => {
      const [x, y, z] = iz.ekran(lon, lat);
      if (z < 0.42 || x < 4 || y < 4 || !yer.ekrandaMi(x, y)) return false;
      const resim = this.depo.hakVarsaAl(ad, boy, tur);
      if (!resim) return false;
      const sag: Kutu = [x + 5, y - resim.h / 2, x + 5 + resim.w, y + resim.h / 2];
      const sol: Kutu = [x - 5 - resim.w, sag[1], x - 5, sag[3]];
      const kutu = [sag, sol].find((k) => yer.bosMu(k));
      if (!kutu) return false;
      yer.doldur(kutu, [x - 4, y - 4, x + 4, y + 4]);
      secilen.set(anahtar, { resim, x: kutu[0], y: kutu[1], nokta: { x, y, baskent }, belirme: 0 });
      return true;
    };
    const ulkeAdi = (u: HaritaUlkesi, vurgulu: boolean) => {
      const genislik = Math.sqrt(u.alan) * iz.yaricap;
      const [lon, lat] = AD_YERI[u.ad] ?? u.merkez;
      const boy = 2 * Math.round(sinirla(genislik / 6.5, vurgulu ? 20 : 13, vurgulu ? 28 : 23) / 2);
      if (vurgulu) return void ortala(u.ad + u.i, u.ad, lon, lat, boy, 'secili');
      // Kenara yakın ülkeler yandan görünür, adlarına daha az yer kalır
      const pay = (iz.yaricap * (1 + iz.ekran(lon, lat)[2])) / 2;
      const [en, yukseklik] = [u.govde[0] * pay, u.govde[1] * pay];
      const kisa = KISA_AD[u.ad] ?? u.ad.replace(/ \(.*\)$/, ''); // yer yetmezse "Cezayir (Fransa)" yerine "Cezayir"
      const kaymalar = yukseklik > 2 * boy ? [0, -0.6, 0.6] : [0];
      for (const ad of new Set([u.ad, kisa])) {
        for (const b of new Set([boy, EN_KUCUK_AD])) {
          const [w, h] = this.depo.olc(ad, b);
          // Büyük ama ince uzun ülkelerin adı biraz taşsa da yazılır
          const sigar = (w <= en * 1.12 && h <= yukseklik * 1.05) || (genislik >= 46 && ad === kisa);
          if (sigar && ortala(u.ad + u.i, ad, lon, lat, b, 'ulke', kaymalar)) return;
        }
      }
    };

    const yazi = ulkeYazisiBul(yil, secili);
    const baskent = yazi?.baskent;
    if (baskent && iz.bakis.k > 1.25) noktayla('baskent', baskent.ad, baskent.konum, 16, 'sehir', true);
    const seciliUlke = harita.buyuktenKucuge.find((u) => u.ad === secili);
    if (seciliUlke) ulkeAdi(seciliUlke, true);
    const genisler = (enAz: number) => harita.buyuktenKucuge.filter((u) => Math.sqrt(u.alan) * iz.yaricap >= enAz);
    if (sahne.savasAcik)
      genisler(30)
        .filter((u) => sahne.boyali(u.ad))
        .forEach((u) => ulkeAdi(u, true));
    genisler(12)
      .filter((u) => !sahne.boyali(u.ad))
      .forEach((u) => ulkeAdi(u, false));
    const okyanusBoyu = iz.yaricap < 200 ? 15 : 19;
    for (const [ad, lon, lat] of OKYANUSLAR) {
      const [x, y] = iz.ekran(lon, lat);
      // Kürenin kenarına çok yakınsa yazı boşluğa taşar
      if (iz.yaricap - Math.hypot(x - iz.cx, y - iz.cy) > okyanusBoyu) ortala(ad + lon, ad, lon, lat, okyanusBoyu, 'deniz');
    }
    if (!doga) return secilen;

    for (const [ad, lon, lat, esik] of doga.deniz) {
      if (yakinlik >= esik + 0.3) ortala('deniz' + ad, ad, lon, lat, yakinlik > esik + 1.4 ? 18 : 16, 'deniz');
    }
    const yazilan = new Set(baskent ? [baskent.ad] : []);
    const sehir = (ad: string, konum: Konum, baskent: boolean) => {
      if (!yazilan.has(ad) && noktayla('sehir' + ad, ad, konum, baskent ? 16 : 15, 'yer', baskent)) yazilan.add(ad);
    };
    if (!sahne.savasAcik && yil === BUGUN) {
      for (const [ad, lon, lat, esik, baskent] of doga.sehir) if (yakinlik >= esik) sehir(ad, [lon, lat], !!baskent);
    } else if (!sahne.savasAcik) {
      for (const s of tarihiYerler.sehirler)
        if (yakinlik >= s.onem && yil >= s.ilkYil && yil <= s.sonYil) sehir(s.ad, s.konum, s.onem < 4.1);
    }
    if (sahne.iller && yakinlik > 4.4) {
      for (const [ad, lon, lat] of sahne.iller.adlar) if (!yazilan.has(ad)) ortala('il' + ad, ad, lon, lat, 14, 'il');
    }
    for (const b of tarihiYerler.bolgeler) {
      if (yakinlik >= b.onem && yil >= b.ilkYil && yil <= b.sonYil && !yazilan.has(b.ad))
        ortala('tarihi' + b.ad, b.ad, ...b.konum, 17, 'bolge');
    }
    if (!sahne.savasAcik) {
      for (const [ad, lon, lat, esik, tur] of doga.bolge) {
        if (yakinlik >= esik + 0.35 && yakinlik < esik + 2.6) ortala('bolge' + ad, ad, lon, lat, 15, tur === 'd' ? 'dag' : 'bolge');
      }
    }
    for (const [ad, lon, lat, esik] of doga.gol) if (yakinlik >= esik) ortala('gol' + ad, ad, lon, lat, 14, 'su');
    for (const [ad, lon, lat, esik] of doga.nehirAd) if (yakinlik >= esik + 0.3) ortala('nehir' + ad, ad, lon, lat, 14, 'su');
    return secilen;
  }
}
