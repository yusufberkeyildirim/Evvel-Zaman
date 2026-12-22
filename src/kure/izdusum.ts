import type { Konum } from '../model/turler';
import { donusMatrisi, RADYAN, sinirla, type Bakis } from './geometri';

/** Boylam ve enlemi ekrandaki noktaya, ekrandaki noktayı boylam ve enleme çevirir. */
export class Izdusum {
  bakis: Bakis = { lon: 28, lat: 30, k: 1 };
  /** Kürenin ekrandaki merkezi ve k = 1 iken yarıçapı. */
  cx = 0;
  cy = 0;
  r = 1;
  matris: number[] = donusMatrisi(this.bakis);

  /** Yakınlık da hesaba katılmış yarıçap. */
  get yaricap(): number {
    return this.r * this.bakis.k;
  }

  /** İnternet haritalarındaki yakınlık derecesinin karşılığı. Hangi adın ne zaman görüneceğini belirler. */
  get yakinlik(): number {
    return Math.log2((2 * Math.PI * this.yaricap) / 256);
  }

  guncelle(): void {
    this.matris = donusMatrisi(this.bakis);
  }

  /** [x, y, z] verir. z eksiyse nokta kürenin arka yüzündedir. */
  ekran(lon: number, lat: number): [number, number, number] {
    const m = this.matris;
    const kos = Math.cos(lat * RADYAN);
    const a = kos * Math.cos(lon * RADYAN);
    const b = kos * Math.sin(lon * RADYAN);
    const c = Math.sin(lat * RADYAN);
    const R = this.yaricap;
    return [this.cx + (m[0] * a + m[1] * b) * R, this.cy - (m[3] * a + m[4] * b + m[5] * c) * R, m[6] * a + m[7] * b + m[8] * c];
  }

  /** Ekrandaki nokta kürenin dışındaysa null. */
  konum(x: number, y: number): Konum | null {
    const a = (x - this.cx) / this.yaricap;
    const b = (this.cy - y) / this.yaricap;
    const uzaklik = a * a + b * b;
    if (uzaklik > 1) return null;
    const z = Math.sqrt(1 - uzaklik);
    const m = this.matris;
    const v = [0, 1, 2].map((i) => m[i] * a + m[3 + i] * b + m[6 + i] * z);
    return [Math.atan2(v[1], v[0]) / RADYAN, Math.asin(sinirla(v[2], -1, 1)) / RADYAN];
  }
}
