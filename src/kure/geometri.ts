// Küre üzerindeki hesaplar. Burada ekrana bir şey çizilmez.
import type { Konum } from '../model/turler';

export const RADYAN = Math.PI / 180;

/** Kürenin baktığı nokta ve yakınlık (k = 1 bütün dünya). */
export interface Bakis {
  lon: number;
  lat: number;
  k: number;
}

/** Küre yüzeyindeki noktaları içine alan top. */
export interface Kapsam {
  orta: [number, number, number];
  yaricap: number;
}

/** Kapsamın ekrana düşüp düşmediği. Görünmeyen yerler hiç çizilmez. */
export function gorunurMu(
  g: { matris: number[]; cx: number; cy: number; yaricap: number; en: number; boy: number },
  { orta: [a, b, c], yaricap }: Kapsam
): boolean {
  const m = g.matris;
  if (m[6] * a + m[7] * b + m[8] * c < -yaricap) return false; // kürenin arkasında
  const x = g.cx + (m[0] * a + m[1] * b + m[2] * c) * g.yaricap;
  const y = g.cy - (m[3] * a + m[4] * b + m[5] * c) * g.yaricap;
  const r = yaricap * g.yaricap + 4;
  return x + r > 0 && x - r < g.en && y + r > 0 && y - r < g.boy;
}

export function sinirla(deger: number, enAz: number, enCok: number): number {
  return Math.max(enAz, Math.min(enCok, deger));
}

/** x, y noktası kapalı çizginin içinde mi? Çizgi [x0, y0, x1, y1, ...] biçimindedir. */
export function icinde(halka: number[], x: number, y: number): boolean {
  let ic = false;
  for (let i = 0, j = halka.length - 2; i < halka.length; j = i, i += 2) {
    const [xi, yi, xj, yj] = [halka[i], halka[i + 1], halka[j], halka[j + 1]];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ic = !ic;
  }
  return ic;
}

/** Verilen noktaların hepsini gösteren bakışı bulur. enDar: gösterilecek en küçük alan (küre yarıçapına oranı). */
export function sigdir(noktalar: Konum[], enCok = 10, enDar = 0.01): Bakis {
  const vektorler = noktalar.map(([lon, lat]) => {
    const x = lon * RADYAN;
    const y = lat * RADYAN;
    return [Math.cos(y) * Math.cos(x), Math.cos(y) * Math.sin(x), Math.sin(y)];
  });
  const toplam = [0, 1, 2].map((i) => vektorler.reduce((t, v) => t + v[i], 0));
  const boy = Math.hypot(...toplam);
  const orta = toplam.map((t) => t / boy);
  const uzaklik = vektorler.map((v) => {
    const kosinus = Math.min(1, v[0] * orta[0] + v[1] * orta[1] + v[2] * orta[2]);
    return Math.sqrt(Math.max(0, 1 - kosinus ** 2));
  });
  return {
    lon: Math.atan2(orta[1], orta[0]) / RADYAN,
    lat: Math.asin(orta[2]) / RADYAN,
    k: sinirla(0.62 / Math.max(enDar, ...uzaklik), 1.3, enCok)
  };
}

/** Kürenin dönüşünü 3x3 matris olarak verir (satır satır dokuz sayı). */
export function donusMatrisi(bakis: Bakis): number[] {
  const l = bakis.lon * RADYAN;
  const p = bakis.lat * RADYAN;
  const [sl, cl, sp, cp] = [Math.sin(l), Math.cos(l), Math.sin(p), Math.cos(p)];
  return [-sl, cl, 0, -sp * cl, -sp * sl, cp, cp * cl, cp * sl, sp];
}
