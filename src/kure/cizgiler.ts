// Sınırlar, kıyılar, nehirler ve savaşların yakın plan haritası. Küre durunca bir kez en ince hâliyle çizilir.
// Küre hareket ederken aynı çizgileri ekran kartı çizer (ekranKartiCizgileri.ts).
import type { Izdusum } from './izdusum';
import { gorunurMu, RADYAN, type Kapsam } from './geometri';
import { CIZGI, type Cizgi, type DogaVerisi, type IlVerisi, type YakinPlan, type YilHaritasi } from './veri';

export interface CizgiSahnesi {
  harita: YilHaritasi;
  kiyi: Cizgi[];
  doga: DogaVerisi | null;
  iller: IlVerisi | null;
  disSinir: Cizgi[];
  yakinPlan: YakinPlan | null;
}

export interface CizgiKatmani {
  ad: string;
  /** Çizgilerin geldiği nesne. Bu değişmedikçe çizgiler de değişmemiştir. */
  kaynak: object;
  cizgiler: () => Cizgi[];
  renk: [r: number, g: number, b: number, saydamlik: number];
  kalinlik: number;
  /** Kesik çizginin dolu ve boş parçalarının boyu. */
  kesik?: [number, number];
  /** Verilirse yalnızca ilk sayısı bunu aşmayan çizgiler çizilir (nehirler yaklaştıkça belirir). */
  esik?: number;
}

/** Alttan üste doğru çizilecek çizgiler. incelik 1'e yaklaştıkça kıyı ve göl çizgileri yerini ince karolara bırakır. Hem dururken hem hareket ederken aynı liste kullanılır. */
export function cizgiKatmanlari(sahne: CizgiSahnesi, yakinlik: number, incelik: number): CizgiKatmani[] {
  const { harita, doga, iller, kiyi, disSinir } = sahne;
  const tureGore = (tur: number) => () => harita.cizgiler.filter((l) => l[0] === tur);
  const kaba = 1 - incelik;
  const katmanlar: CizgiKatmani[] = [];
  if (doga) {
    const nehir = { ad: 'nehir', kaynak: doga, cizgiler: () => doga.nehir, esik: yakinlik * 1.1 };
    katmanlar.push(
      { ...nehir, renk: [63, 112, 120, 1], kalinlik: yakinlik > 4.6 ? 1.5 : 1 },
      { ad: 'gol', kaynak: doga, cizgiler: () => doga.golH.flat(), renk: [24, 40, 44, 0.7 * (yakinlik > 3.6 ? kaba : 0)], kalinlik: 0.8 }
    );
  }
  if (iller)
    katmanlar.push({ ad: 'il', kaynak: iller, cizgiler: () => iller.cizgiler, renk: [48, 30, 20, 0.45], kalinlik: 1, kesik: [3, 3] });
  katmanlar.push(
    { ad: 'kiyi', kaynak: kiyi, cizgiler: () => kiyi, renk: [24, 26, 24, 0.75 * kaba], kalinlik: 1 },
    { ad: 'eskiKiyi', kaynak: harita, cizgiler: tureGore(CIZGI.eskiKiyi), renk: [48, 30, 20, 0.6], kalinlik: 1 },
    { ad: 'sinir', kaynak: harita, cizgiler: tureGore(CIZGI.sinir), renk: [48, 30, 20, 0.8], kalinlik: 1.1 },
    { ad: 'kesinDegil', kaynak: harita, cizgiler: tureGore(CIZGI.kesinDegil), renk: [48, 30, 20, 0.8], kalinlik: 1.1, kesik: [5, 4] }
  );
  if (disSinir.length) {
    const dis = { kaynak: disSinir, kalinlik: 2.2 };
    katmanlar.push(
      { ...dis, ad: 'disKiyi', cizgiler: () => disSinir.filter((l) => l[0] === CIZGI.kiyi), renk: [255, 246, 226, kaba] },
      { ...dis, ad: 'dis', cizgiler: () => disSinir.filter((l) => l[0] !== CIZGI.kiyi), renk: [255, 246, 226, 1] }
    );
  }
  return katmanlar.filter((k) => k.renk[3] > 0);
}

export function cizgileriCiz(
  c: CanvasRenderingContext2D,
  iz: Izdusum,
  sahne: CizgiSahnesi,
  en: number,
  boy: number,
  olcek: number,
  incelik: number
): void {
  c.lineJoin = 'round';
  const g = { matris: iz.matris, cx: iz.cx, cy: iz.cy, yaricap: iz.yaricap, en, boy };
  for (const { cizgiler, esik = Infinity, renk, kalinlik, kesik = [] } of cizgiKatmanlari(sahne, iz.yakinlik, incelik)) {
    c.beginPath();
    for (const cizgi of cizgiler()) if (cizgi[0] <= esik && gorunurMu(g, kapsamAl(cizgi))) yolaEkle(c, iz, cizgi);
    c.strokeStyle = `rgba(${renk.join()})`;
    c.lineWidth = kalinlik;
    c.setLineDash(kesik);
    c.stroke();
  }
  c.setLineDash([]);
  if (sahne.yakinPlan) yakinPlanCiz(c, iz, sahne.yakinPlan, en, boy, olcek);
}

/** Haritanın sol ve sağ kenarı boyunca giden parça gerçek bir sınır değildir. */
export function haritaKenari(cizgi: Cizgi, i: number): boolean {
  return i > 1 && Math.abs(cizgi[i]) > 17998 && Math.abs(cizgi[i - 2]) > 17998;
}

const kapsamlar = new WeakMap<Cizgi, Kapsam>();
/** Çizginin geçtiği yer. Çizgi değişmediği için bir kez hesaplanır. */
function kapsamAl(cizgi: Cizgi): Kapsam {
  let kapsam = kapsamlar.get(cizgi);
  if (kapsam) return kapsam;
  const noktalar: Kapsam['orta'][] = [];
  for (let i = 1; i < cizgi.length; i += 2) {
    const lon = (cizgi[i] * RADYAN) / 100;
    const lat = (cizgi[i + 1] * RADYAN) / 100;
    noktalar.push([Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)]);
  }
  const orta = [0, 1, 2].map((j) => noktalar.reduce((t, n) => t + n[j], 0) / (noktalar.length || 1)) as Kapsam['orta'];
  const yaricap = noktalar.reduce((r, n) => Math.max(r, Math.hypot(n[0] - orta[0], n[1] - orta[1], n[2] - orta[2])), 0);
  kapsam = { orta, yaricap };
  kapsamlar.set(cizgi, kapsam);
  return kapsam;
}

function yolaEkle(c: CanvasRenderingContext2D, iz: Izdusum, cizgi: Cizgi): void {
  const m = iz.matris;
  const R = iz.yaricap;
  let kalemInik = false;
  for (let i = 1; i < cizgi.length; i += 2) {
    const lon = (cizgi[i] * RADYAN) / 100;
    const lat = (cizgi[i + 1] * RADYAN) / 100;
    const kos = Math.cos(lat);
    const [a, b, d] = [kos * Math.cos(lon), kos * Math.sin(lon), Math.sin(lat)];
    const arkada = m[6] * a + m[7] * b + m[8] * d < 0.02;
    if (arkada || haritaKenari(cizgi, i)) {
      kalemInik = false;
      continue;
    }
    const x = iz.cx + (m[0] * a + m[1] * b) * R;
    const y = iz.cy - (m[3] * a + m[4] * b + m[5] * d) * R;
    if (kalemInik) c.lineTo(x, y);
    else c.moveTo(x, y);
    kalemInik = true;
  }
}

/** Resmi küçük parçalara bölüp kürenin eğimine oturtur. */
function yakinPlanCiz(c: CanvasRenderingContext2D, iz: Izdusum, plan: YakinPlan, en: number, boy: number, olcek: number): void {
  const [X, Y] = [24, 14];
  const resim = plan.tuval;
  if (!resim) return;
  const w = resim.width / X;
  const h = resim.height / Y;
  const noktalar: [number, number, number][] = [];
  for (let y = 0; y <= Y; y++) {
    for (let x = 0; x <= X; x++) {
      noktalar.push(iz.ekran(plan.bati + ((plan.dogu - plan.bati) * x) / X, plan.kuzey - ((plan.kuzey - plan.guney) * y) / Y));
    }
  }
  for (let y = 0; y < Y; y++) {
    for (let x = 0; x < X; x++) {
      const i = y * (X + 1) + x;
      const kose = [noktalar[i], noktalar[i + 1], noktalar[i + X + 1], noktalar[i + X + 2]];
      const [a, b, q, r] = kose;
      const xler = kose.map((n) => n[0]);
      const yler = kose.map((n) => n[1]);
      if (a[2] < 0.05 || r[2] < 0.05) continue;
      if (Math.max(...xler) < 0 || Math.min(...xler) > en || Math.max(...yler) < 0 || Math.min(...yler) > boy) continue;
      // Parçanın yatay ve dikey kenarlarının ortalaması
      const yatay = [(b[0] + r[0] - a[0] - q[0]) / 2, (b[1] + r[1] - a[1] - q[1]) / 2];
      const dikey = [(q[0] + r[0] - a[0] - b[0]) / 2, (q[1] + r[1] - a[1] - b[1]) / 2];
      const x0 = (a[0] + b[0] + q[0] + r[0]) / 4 - (yatay[0] + dikey[0]) / 2;
      const y0 = (a[1] + b[1] + q[1] + r[1]) / 4 - (yatay[1] + dikey[1]) / 2;
      const [ax, ay, bx, by] = [yatay[0] / w, yatay[1] / w, dikey[0] / h, dikey[1] / h];
      // Parçalar birbirinin üstüne biraz taşar, aralarında çizgi kalmaz
      const tasma = 1.2 + 2 * Math.hypot(a[0] - x0, a[1] - y0);
      const tasX = tasma / Math.hypot(ax, ay);
      const tasY = tasma / Math.hypot(bx, by);
      const sx = Math.max(0, x * w - tasX);
      const sy = Math.max(0, y * h - tasY);
      const sw = Math.min(resim.width, (x + 1) * w + tasX) - sx;
      const sh = Math.min(resim.height, (y + 1) * h + tasY) - sy;
      c.setTransform(ax * olcek, ay * olcek, bx * olcek, by * olcek, x0 * olcek, y0 * olcek);
      c.drawImage(resim, sx, sy, sw, sh, sx - x * w, sy - y * h, sw, sh);
    }
  }
  c.setTransform(olcek, 0, 0, olcek, 0, 0);
}
