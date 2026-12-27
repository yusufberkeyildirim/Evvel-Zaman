// Dönem bilgisi açıkken o yılların olayları geçtikleri yerde işaretlenir.
import type { AdliYer } from '../model/turler';
import type { Izdusum } from './izdusum';
import type { YaziDeposu, YerTutucu } from './yazilar';

export interface OlayYeri extends AdliYer {
  /** Olayın dönem dosyasındaki sırası. */
  sira: number;
  /** Adın yanına yazılır. Boşsa yalnızca ad görünür. */
  tarih: string;
  secili: boolean;
}

const SARI = '#F2C15A';
const KOYU = '#2A1C12';

export function olaylariCiz(c: CanvasRenderingContext2D, iz: Izdusum, olaylar: OlayYeri[], depo: YaziDeposu, yer: YerTutucu): void {
  const gorunen = [...olaylar]
    .sort((a, b) => Number(b.secili) - Number(a.secili)) // seçilen olayın adı yer kapmada öndedir
    .map((o) => ({ o, ekran: iz.ekran(...o.konum) }))
    .filter(({ ekran: [x, y, z] }) => z > 0.2 && yer.ekrandaMi(x, y));
  for (const { o, ekran } of gorunen) {
    const r = o.secili ? 9 : 6;
    yer.doldur([ekran[0] - r, ekran[1] - r, ekran[0] + r, ekran[1] + r]);
  }
  for (const { o, ekran } of gorunen) adYaz(c, o, ekran[0], ekran[1], depo, yer);
  // İşaretler adların üstünde kalsın, seçilen en üstte
  for (const { o, ekran } of gorunen.reverse()) isaretCiz(c, ekran[0], ekran[1], o.secili);
}

function isaretCiz(c: CanvasRenderingContext2D, x: number, y: number, secili: boolean): void {
  c.beginPath();
  c.arc(x, y, secili ? 9 : 6, 0, 7);
  c.fillStyle = secili ? KOYU : SARI;
  c.fill();
  c.lineWidth = secili ? 3 : 2;
  c.strokeStyle = secili ? SARI : KOYU;
  c.stroke();
  if (!secili) return;
  c.beginPath();
  c.arc(x, y, 3.5, 0, 7);
  c.fillStyle = SARI;
  c.fill();
}

function adYaz(c: CanvasRenderingContext2D, o: OlayYeri, x: number, y: number, depo: YaziDeposu, yer: YerTutucu): void {
  if (!o.ad) return;
  const resim = depo.hakVarsaAl(o.tarih ? `${o.ad}, ${o.tarih}` : o.ad, o.secili ? 17 : 15, 'sehir');
  if (!resim) return;
  const { tuval, w, h } = resim;
  const bosluk = o.secili ? 10 : 7;
  const secenekler = [
    [x + bosluk, y - h / 2],
    [x - bosluk - w, y - h / 2],
    [x - w / 2, y - bosluk - h],
    [x - w / 2, y + bosluk]
  ];
  const secilen = secenekler.find(([a, b]) => yer.bosMu([a, b, a + w, b + h]));
  if (!secilen) return;
  const [a, b] = secilen;
  yer.doldur([a, b, a + w, b + h]);
  c.drawImage(tuval, a, b, w, h);
}
