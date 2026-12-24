// Fare, parmak ve tekerlek hareketlerini küreye iletir.
import type { Konum } from '../model/turler';
import { RADYAN, sinirla } from './geometri';
import type { Kure } from './kure';

type Nokta = [number, number];
interface Tutus {
  son: Nokta;
  oynadi: boolean;
  /** Son hareketler: [an, boylam farkı, enlem farkı]. Bırakınca kürenin ne hızla kayacağını belirler. */
  iz: [number, number, number][];
}

export function dokunmayiDinle(alan: HTMLCanvasElement, kure: Kure, tiklandi: (nokta: Konum) => void): void {
  const parmaklar = new Map<number, Nokta>();
  let tutus: Tutus | null = null;
  const yeri = (e: PointerEvent): Nokta => {
    const kutu = alan.getBoundingClientRect();
    return [e.clientX - kutu.left, e.clientY - kutu.top];
  };
  const parmakArasi = () => {
    const [a, b] = [...parmaklar.values()];
    return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
  };

  alan.addEventListener('pointerdown', (e) => {
    parmaklar.set(e.pointerId, yeri(e));
    alan.setPointerCapture(e.pointerId);
    kure.hareketiDurdur();
    tutus = { son: yeri(e), oynadi: parmaklar.size > 1, iz: [] };
    kure.tutuluyor = true;
  });

  alan.addEventListener('pointermove', (e) => {
    const p = yeri(e);
    if (!tutus) {
      if (e.pointerType !== 'touch') kure.fareUstunde(p);
      return;
    }
    if (parmaklar.size > 1) {
      const once = parmakArasi();
      parmaklar.set(e.pointerId, p);
      kure.yakinlastir(parmakArasi() / once);
      tutus.son = p;
      return;
    }
    const dx = p[0] - tutus.son[0];
    const dy = p[1] - tutus.son[1];
    if (!tutus.oynadi && Math.hypot(dx, dy) < (e.pointerType === 'touch' ? 10 : 5)) return; // elin titremesi sürükleme sayılmaz
    tutus.oynadi = true;
    tutus.son = p;
    alan.style.cursor = 'grabbing';
    const derece = 1 / RADYAN / kure.iz.yaricap;
    const dLon = (-dx * derece) / Math.max(0.35, Math.cos(kure.iz.bakis.lat * RADYAN));
    const dLat = dy * derece;
    kure.cevir(dLon, dLat);
    tutus.iz.push([performance.now(), dLon, dLat]);
    if (tutus.iz.length > 8) tutus.iz.shift();
  });

  alan.addEventListener('pointerup', (e) => {
    parmaklar.delete(e.pointerId);
    const [kalan] = parmaklar.values();
    if (tutus && kalan) {
      // İki parmaktan biri kalktı: küre zıplamasın diye sürükleme kalan parmaktan sürer
      tutus.son = kalan;
      tutus.iz = [];
    }
    if (!tutus || kalan) return;
    const { oynadi, iz } = tutus;
    tutus = null;
    kure.tutuluyor = false;
    alan.style.cursor = '';
    if (oynadi) {
      const simdi = performance.now();
      const son = iz.filter(([an]) => simdi - an < 90);
      if (son.length > 1) {
        const sure = Math.max(16, simdi - son[0][0]);
        kure.savur(son.reduce((t, i) => t + i[1], 0) / sure, son.reduce((t, i) => t + i[2], 0) / sure);
      }
      kure.iste();
      return;
    }
    const nokta = kure.iz.konum(...yeri(e));
    if (nokta) tiklandi(nokta);
  });

  alan.addEventListener('pointercancel', (e) => {
    parmaklar.delete(e.pointerId);
    tutus = null;
    kure.tutuluyor = false;
  });
  alan.addEventListener('pointerleave', () => kure.fareUstunde(null));
  alan.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      kure.zum(Math.exp(-sinirla(e.deltaY, -240, 240) * 0.002));
    },
    { passive: false }
  );
}
