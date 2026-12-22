// Sınırlar, kıyılar, nehirler ve savaşların yakın plan haritası. Bunlar küre durunca bir kez çizilir.
import type { Izdusum } from './izdusum';
import { RADYAN } from './geometri';
import { CIZGI, type Cizgi, type DogaVerisi, type IlVerisi, type YakinPlan, type YilHaritasi } from './veri';

const NEHIR = '#3F7078';
const KENAR = '#FFF6E2';

export interface CizgiSahnesi {
  harita: YilHaritasi;
  kiyi: Cizgi[];
  doga: DogaVerisi | null;
  iller: IlVerisi | null;
  disSinir: Cizgi[];
  yakinPlan: YakinPlan | null;
}

export function cizgileriCiz(c: CanvasRenderingContext2D, iz: Izdusum, sahne: CizgiSahnesi, en: number, boy: number, olcek: number): void {
  const cizgiler = (liste: Cizgi[], renk: string, kalinlik: number, kesik: number[] = []) => {
    c.beginPath();
    for (const cizgi of liste) yolaEkle(c, iz, cizgi);
    c.strokeStyle = renk;
    c.lineWidth = kalinlik;
    c.setLineDash(kesik);
    c.stroke();
  };
  const tureGore = (tur: number) => sahne.harita.cizgiler.filter((l) => l[0] === tur);

  c.lineJoin = 'round';
  if (sahne.doga) {
    const yakinlik = iz.yakinlik;
    cizgiler(
      sahne.doga.nehir.filter((n) => n[0] <= yakinlik * 1.1),
      NEHIR,
      yakinlik > 4.6 ? 1.5 : 1
    );
    cizgiler(sahne.doga.golH.flat(), 'rgba(24,40,44,.7)', 0.8);
  }
  if (sahne.iller) cizgiler(sahne.iller.cizgiler, 'rgba(48,30,20,.45)', 1, [3, 3]);
  cizgiler(sahne.kiyi, 'rgba(24,26,24,.75)', 1);
  cizgiler(tureGore(CIZGI.eskiKiyi), 'rgba(48,30,20,.6)', 1);
  cizgiler(tureGore(CIZGI.sinir), 'rgba(48,30,20,.8)', 1.1);
  cizgiler(tureGore(CIZGI.kesinDegil), 'rgba(48,30,20,.8)', 1.1, [5, 4]);
  if (sahne.disSinir.length) cizgiler(sahne.disSinir, KENAR, 2.2);
  c.setLineDash([]);
  if (sahne.yakinPlan) yakinPlanCiz(c, iz, sahne.yakinPlan, en, boy, olcek);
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
    const haritaKenari = i > 1 && Math.abs(cizgi[i]) > 17998 && Math.abs(cizgi[i - 2]) > 17998;
    if (arkada || haritaKenari) {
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
export function yakinPlanCiz(c: CanvasRenderingContext2D, iz: Izdusum, plan: YakinPlan, en: number, boy: number, olcek: number): void {
  const [X, Y] = [24, 14];
  const { resim } = plan;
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
