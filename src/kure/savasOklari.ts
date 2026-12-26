// Savaşın okları ve yerleri: geçmiş evreler soluk, seçilen evre canlı çizilir.
import type { AdliYer, Evre, Ok, TarafKodu } from '../model/turler';
import type { Izdusum } from './izdusum';
import type { YaziDeposu, YerTutucu } from './yazilar';

const OK_RENGI: Record<TarafKodu, string> = { a: '#0F5458', b: '#9A2B1C' };
const ACIK = '#FFF6E8';
const KOYU = '#2A1C12';

/** ilerleme: seçilen evrenin oklarının ne kadarı çizildi, 0 ile 1 arası. */
export function savasCiz(
  c: CanvasRenderingContext2D,
  iz: Izdusum,
  evreler: Evre[],
  secilen: number,
  ilerleme: number,
  depo: YaziDeposu,
  yer: YerTutucu
): void {
  const yerler = new Map<string, AdliYer & { simdi: boolean }>();
  evreler.slice(0, secilen + 1).forEach((evre, i) => {
    const simdi = i === secilen;
    for (const ok of evre.oklar) okCiz(c, iz, ok, simdi, simdi ? Math.max(0.02, 1 - (1 - ilerleme) ** 2) : 1, yer);
    for (const y of evre.yerler) {
      yerler.delete(y.ad); // aynı yer yeni evrede de geçiyorsa öne alınır
      yerler.set(y.ad, { ...y, simdi });
    }
  });
  c.globalAlpha = 1;
  for (const y of [...yerler.values()].reverse()) yerCiz(c, iz, y, depo, yer);
}

function okCiz(c: CanvasRenderingContext2D, iz: Izdusum, ok: Ok, simdi: boolean, oran: number, yer: YerTutucu): void {
  const p = iz.ekran(...ok.bas);
  const q = iz.ekran(...ok.son);
  if (p[2] < 0.1 || q[2] < 0.1) return;
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  // Eğrinin büküldüğü nokta
  const kx = (p[0] + q[0]) / 2 + dy * ok.kavis;
  const ky = (p[1] + q[1]) / 2 - dx * ok.kavis;
  const kalinlik = simdi ? 6 : 4;
  const uc = Math.min(simdi ? 17 : 12, Math.max(9, Math.hypot(dx, dy) * 0.4));

  // Eğrinin "oran" kadarlık bölümü
  const ax = p[0] + (kx - p[0]) * oran;
  const ay = p[1] + (ky - p[1]) * oran;
  const bx = kx + (q[0] - kx) * oran;
  const by = ky + (q[1] - ky) * oran;
  const X = ax + (bx - ax) * oran;
  const Y = ay + (by - ay) * oran;
  const yon = Math.atan2(by - ay, bx - ax);
  const [cos, sin] = [Math.cos(yon), Math.sin(yon)];

  c.globalAlpha = simdi ? 1 : 0.5;
  c.lineCap = 'butt';
  for (const [renk, gen, pay] of [
    [ACIK, kalinlik + 4, 2.5],
    [OK_RENGI[ok.taraf], kalinlik, 0]
  ] as const) {
    c.strokeStyle = c.fillStyle = renk;
    c.lineWidth = gen;
    c.beginPath();
    c.moveTo(p[0], p[1]);
    c.quadraticCurveTo(ax, ay, X - cos * uc * 0.8, Y - sin * uc * 0.8);
    c.stroke();
    const yan = uc * 0.62 + pay;
    c.beginPath();
    c.moveTo(X + cos * pay, Y + sin * pay);
    c.lineTo(X - cos * uc - sin * yan, Y - sin * uc + cos * yan);
    c.lineTo(X - cos * uc + sin * yan, Y - sin * uc - cos * yan);
    c.closePath();
    c.fill();
  }
  // Yazılar okun üstüne gelmesin
  for (let j = 1; j < 6; j++) {
    const w = j / 6;
    const v = 1 - w;
    const ox = v * v * p[0] + 2 * v * w * kx + w * w * q[0];
    const oy = v * v * p[1] + 2 * v * w * ky + w * w * q[1];
    yer.doldur([ox - 7, oy - 7, ox + 7, oy + 7]);
  }
}

function yerCiz(c: CanvasRenderingContext2D, iz: Izdusum, y: AdliYer & { simdi: boolean }, depo: YaziDeposu, yer: YerTutucu): void {
  const [px, py, z] = iz.ekran(...y.konum);
  if (z < 0.2 || !yer.ekrandaMi(px, py)) return;
  const { tuval, w, h } = depo.al(y.ad, y.simdi ? 17 : 15, 'sehir');
  const r = y.simdi ? 6 : 4.5;
  c.fillStyle = y.simdi ? ACIK : KOYU;
  c.strokeStyle = y.simdi ? KOYU : ACIK;
  c.lineWidth = y.simdi ? 3 : 1.5;
  c.beginPath();
  c.arc(px, py, r, 0, 7);
  c.fill();
  c.stroke();
  // Sırayla sağı, solu, üstü, altı ve köşeleri dener
  const secenekler = [
    [px + 8, py - h / 2],
    [px - 8 - w, py - h / 2],
    [px - w / 2, py - 8 - h],
    [px - w / 2, py + 8],
    [px + 4, py - 4 - h],
    [px + 4, py + 4],
    [px - 4 - w, py - 4 - h],
    [px - 4 - w, py + 4]
  ];
  const secilen = secenekler.find(([a, b]) => yer.bosMu([a, b, a + w, b + h])) ?? (y.simdi ? secenekler[2] : undefined);
  yer.doldur([px - r, py - r, px + r, py + r]);
  if (!secilen) return;
  const [a, b] = secilen;
  yer.doldur([a, b, a + w, b + h]);
  c.drawImage(tuval, a, b, w, h);
}
