// İki katlı zaman cetveli. Üst kat bütün tarihi ve hangi yıllarda ne kadar olay olduğunu gösterir,
// alt kat seçilen çağı yakından açar. Alttaki noktalar olaylardır, savaş noktasına basınca savaş açılır.
import { donemler, YILLAR } from '../model/depo';
import type { Savas } from '../model/turler';
import { tarihinYili, yilAdi } from '../model/yil';
import { sinirla } from '../kure/geometri';
import { temiz } from './html';

interface Cag {
  ad: string;
  bas: number;
  son: number;
}
const CAGLAR: Cag[] = [
  { ad: 'İlk Çağ', bas: YILLAR[0], son: 476 },
  { ad: 'Orta Çağ', bas: 476, son: 1453 },
  { ad: 'Yeni Çağ', bas: 1453, son: 1789 },
  { ad: 'Yakın Çağ', bas: 1789, son: YILLAR[YILLAR.length - 1] }
];
/** Üst kattaki olay sütunlarının sayısı. */
const SUTUN = 72;
/** Alt katta ilk ve son yılın kenardan uzaklığı (piksel). */
const KENAR = 46;
const YAZI_ARASI = 10;
const NOKTA = 7;
const GECIS_SURESI = 420;

interface Olay {
  yil: number;
  tarih: string;
  ad: string;
  savas?: { yil: number; kayit: Savas };
}
const OLAYLAR: Olay[] = donemler
  .flatMap((d) => [
    ...d.savaslar.map((s) => ({ yil: tarihinYili(s.tarih), tarih: s.tarih, ad: s.ad, savas: { yil: d.yil, kayit: s } })),
    ...d.gelismeler.map((g) => ({ yil: tarihinYili(g.tarih), tarih: g.tarih, ad: g.metin }))
  ])
  .filter((o): o is Olay => o.yil !== null)
  .sort((a, b) => a.yil - b.yil);

/** Yılın üst kattaki yeri (yüzde). Her çağ eşit yer kaplar, yoksa olayların en sık olduğu son yüzyıllar okunmaz. */
function ustYeri(yil: number): number {
  const i = cagBul(yil);
  const { bas, son } = CAGLAR[i];
  return ((i + sinirla((yil - bas) / (son - bas), 0, 1)) / CAGLAR.length) * 100;
}
const cagBul = (yil: number) => CAGLAR.findIndex((c, i) => yil < c.son || i === CAGLAR.length - 1);

export interface CetvelOlaylari {
  yilSecildi: (yil: number) => void;
  ayniYilaBasildi: () => void;
  savasSecildi: (yil: number, savas: Savas) => void;
}

export class ZamanCetveli {
  /** En son istenen yıl. Harita yüklenirken art arda basılırsa sayım buradan sürer. */
  private hedef = YILLAR[YILLAR.length - 1];
  private ust: HTMLElement;
  private pencere: HTMLElement;
  private alt: HTMLElement;
  private cizgiler: HTMLElement;
  private yillar: HTMLElement[];
  private noktalar: HTMLElement[];
  /** Alt katta görünen yıllar. Çağ değişince yumuşakça kayar. */
  private aralik: [number, number] | null = null;
  private kare = 0;
  private suruklenen = false;
  private sonTeker = 0;

  constructor(
    private kok: HTMLElement,
    private onceki: HTMLButtonElement,
    private sonraki: HTMLButtonElement,
    private olaylar: CetvelOlaylari
  ) {
    kok.innerHTML = `<div class="tumTarih">${this.ustKat()}</div><div class="yakinTarih"><div class="yilCizgileri"></div>${OLAYLAR.map(
      (o, i) =>
        `<button type="button" tabindex="-1" class="olayNokta ${o.savas ? 'savas' : ''}" data-olay="${i}" title="${temiz(`${o.tarih}: ${o.ad}`)}"></button>`
    ).join('')}${donemler
      .map(
        (d) =>
          `<button type="button" tabindex="-1" class="yil" data-cetvel-yil="${d.yil}"><b>${yilAdi(d.yil)}</b><span>${temiz(d.kisaAd)}</span></button>`
      )
      .join('')}</div>`;
    const bul = (secici: string) => kok.querySelector<HTMLElement>(secici)!;
    this.ust = bul('.tumTarih');
    this.pencere = bul('.pencere');
    this.alt = bul('.yakinTarih');
    this.cizgiler = bul('.yilCizgileri');
    this.yillar = [...kok.querySelectorAll<HTMLElement>('.yil')];
    this.noktalar = [...kok.querySelectorAll<HTMLElement>('.olayNokta')];
    kok.setAttribute('aria-valuemax', String(YILLAR.length - 1));

    onceki.addEventListener('click', () => this.adimla(-1));
    sonraki.addEventListener('click', () => this.adimla(1));
    this.alt.addEventListener('click', (e) => this.altaBasildi(e));
    kok.addEventListener('wheel', (e) => this.tekerDondu(e), { passive: false });
    kok.addEventListener('keydown', (e) => this.tusaBasildi(e));
    this.usteBasmayiDinle();
    new ResizeObserver(() => this.yerlestir()).observe(this.alt);
    document.fonts.addEventListener('loadingdone', () => this.yerlestir());
  }

  /** Cetveli verilen yıla getirir, yıl seçildi olayı göndermez. */
  goster(yil: number): void {
    this.hedef = yil;
    const i = YILLAR.indexOf(yil);
    this.onceki.disabled = i === 0;
    this.sonraki.disabled = i === YILLAR.length - 1;
    this.kok.setAttribute('aria-valuenow', String(i));
    this.kok.setAttribute('aria-valuetext', `${yilAdi(yil)}, ${donemler[i].kisaAd}`);
    this.isaretle(yil);
    const { bas, son } = CAGLAR[cagBul(yil)];
    this.araligaGec([bas, son]);
  }

  // ---------- Üst kat ----------

  private ustKat(): string {
    const sayac = new Map<number, number>();
    for (const o of OLAYLAR) {
      const sutun = Math.min(SUTUN - 1, Math.floor((ustYeri(o.yil) / 100) * SUTUN));
      sayac.set(sutun, (sayac.get(sutun) ?? 0) + 1);
    }
    const enCok = Math.max(...sayac.values());
    const sutunlar = [...sayac].map(
      ([s, n]) =>
        `<i style="left:${((s / SUTUN) * 100).toFixed(2)}%;width:${(100 / SUTUN).toFixed(2)}%;height:${Math.round(15 + (75 * n) / enCok)}%"></i>`
    );
    const caglar = CAGLAR.map(
      (c, i) => `<span data-cag="${i}" style="left:${(i * 100) / CAGLAR.length}%;width:${100 / CAGLAR.length}%">${c.ad}</span>`
    );
    return `<div class="pencere"></div>${sutunlar.join('')}${caglar.join('')}<em></em>`;
  }

  private isaretle(yil: number): void {
    this.ust.querySelector<HTMLElement>('em')!.style.left = `${ustYeri(yil)}%`;
    this.ust.querySelectorAll<HTMLElement>('[data-cag]').forEach((s, i) => s.classList.toggle('secili', i === cagBul(yil)));
    this.yillar.forEach((d) => d.classList.toggle('orta', Number(d.dataset.cetvelYil) === yil));
  }

  /** Parmak ya da fare üst katta gezerken en yakın dönem işaretlenir, bırakınca açılır. */
  private usteBasmayiDinle(): void {
    const yilBul = (e: PointerEvent) => {
      const kutu = this.ust.getBoundingClientRect();
      const yer = ((e.clientX - kutu.left) / kutu.width) * 100;
      return YILLAR.reduce((iyi, y) => (Math.abs(ustYeri(y) - yer) < Math.abs(ustYeri(iyi) - yer) ? y : iyi));
    };
    this.ust.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      this.ust.setPointerCapture(e.pointerId);
      this.suruklenen = true;
      this.isaretle(yilBul(e));
    });
    this.ust.addEventListener('pointermove', (e) => {
      if (this.suruklenen) this.isaretle(yilBul(e));
    });
    this.ust.addEventListener('pointerup', (e) => {
      if (!this.suruklenen) return;
      this.suruklenen = false;
      const yil = yilBul(e);
      if (yil !== this.hedef) this.olaylar.yilSecildi(yil);
    });
    this.ust.addEventListener('pointercancel', () => {
      this.suruklenen = false;
      this.isaretle(this.hedef);
    });
  }

  // ---------- Alt kat ----------

  private araligaGec(son: [number, number]): void {
    cancelAnimationFrame(this.kare);
    const bas = this.aralik;
    if (!bas || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.aralik = son;
      this.yerlestir();
      return;
    }
    if (bas[0] === son[0] && bas[1] === son[1]) {
      this.yerlestir();
      return;
    }
    const t0 = performance.now();
    const adim = (t: number) => {
      const x = sinirla((t - t0) / GECIS_SURESI, 0, 1);
      const e = 1 - (1 - x) ** 3;
      this.aralik = [bas[0] + (son[0] - bas[0]) * e, bas[1] + (son[1] - bas[1]) * e];
      this.yerlestir();
      if (x < 1) this.kare = requestAnimationFrame(adim);
    };
    this.kare = requestAnimationFrame(adim);
  }

  private yerlestir(): void {
    if (!this.aralik) return;
    const en = this.alt.clientWidth;
    const [bas, son] = this.aralik;
    const yer = (yil: number) => KENAR + ((yil - bas) / (son - bas)) * (en - 2 * KENAR);
    const icinde = (yil: number) => yil >= bas - 1 && yil <= son + 1;

    this.pencere.style.left = `${ustYeri(bas)}%`;
    this.pencere.style.width = `${ustYeri(son - 0.5) - ustYeri(bas)}%`;

    // Çizgiler: araları en az 9 piksel olacak yuvarlak yıllar
    const siklik = [1, 2, 5, 10, 25, 50, 100, 250].find((s) => (s / (son - bas)) * (en - 2 * KENAR) >= 9) ?? 500;
    let html = '';
    for (let y = Math.ceil(bas / siklik) * siklik; y <= son; y += siklik)
      html += `<i class="${y % (siklik * 5) === 0 ? 'uzun' : ''}" style="left:${yer(y).toFixed(1)}px"></i>`;
    this.cizgiler.innerHTML = html;

    // Olaylar iki sıraya dizilir, yeri dolu olan en yakın boş yere geçer
    const dolu = new Set<string>();
    this.noktalar.forEach((nokta, i) => {
      const { yil } = OLAYLAR[i];
      nokta.hidden = !icinde(yil);
      if (nokta.hidden) return;
      const orta = Math.round(yer(yil) / NOKTA);
      for (let uzak = 0; uzak < 12; uzak++) {
        const bos = [orta + uzak, orta - uzak].flatMap((x) => [`${x} 0`, `${x} 1`]).find((k) => !dolu.has(k));
        if (!bos) continue;
        dolu.add(bos);
        const [sutun, sira] = bos.split(' ').map(Number);
        nokta.style.transform = `translate(${sutun * NOKTA}px, ${-sira * NOKTA}px)`;
        break;
      }
    });

    // Yıllar: birbirine değecek olanlar yana itilir, yerlerini alttaki çizgi gösterir
    const gorunen = this.yillar.filter((d) => {
      d.hidden = !icinde(Number(d.dataset.cetvelYil));
      return !d.hidden;
    });
    const genislik = gorunen.map((d) => d.offsetWidth);
    const orta = gorunen.map((d) => yer(Number(d.dataset.cetvelYil)));
    for (let tur = 0; tur < 30; tur++) {
      for (let i = 1; i < orta.length; i++) {
        const eksik = (genislik[i - 1] + genislik[i]) / 2 + YAZI_ARASI - (orta[i] - orta[i - 1]);
        if (eksik <= 0) continue;
        orta[i - 1] -= eksik / 2;
        orta[i] += eksik / 2;
      }
      orta.forEach((x, i) => (orta[i] = sinirla(x, genislik[i] / 2, en - genislik[i] / 2)));
    }
    gorunen.forEach((d, i) => {
      const sol = orta[i] - genislik[i] / 2;
      d.style.transform = `translateX(${sol.toFixed(1)}px)`;
      d.style.setProperty('--ucu', `${(yer(Number(d.dataset.cetvelYil)) - sol).toFixed(1)}px`);
    });
  }

  private altaBasildi(e: MouseEvent): void {
    const dugme = (e.target as Element).closest<HTMLElement>('button');
    if (!dugme) return;
    const olay = dugme.dataset.olay && OLAYLAR[Number(dugme.dataset.olay)];
    if (olay) {
      if (olay.savas) this.olaylar.savasSecildi(olay.savas.yil, olay.savas.kayit);
      return;
    }
    const yil = Number(dugme.dataset.cetvelYil);
    if (yil === this.hedef) this.olaylar.ayniYilaBasildi();
    else this.olaylar.yilSecildi(yil);
  }

  // ---------- Adım adım gezme ----------

  private adimla(adim: number): void {
    const yil = YILLAR[YILLAR.indexOf(this.hedef) + adim];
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
    else if (e.key === 'End') this.olaylar.yilSecildi(YILLAR[YILLAR.length - 1]);
    else return;
    e.preventDefault();
  }
}
