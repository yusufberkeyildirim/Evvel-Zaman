import { SU } from './glsl';
import { HARITA_BOY, HARITA_EN, karaAl, resimAl, tuvalAc, type YakinPlan } from './veri';
import { tuvalBoyu, ZEMIN, type Gorunum, type Ressam } from './ressam';

/** Ekran kartı yoksa küreyi işlemciyle, nokta nokta çizer. */
export class IslemciRessami implements Ressam {
  readonly tur = 'islemci';
  private c: CanvasRenderingContext2D;
  private resimler = new Map<number, Uint32Array>();
  private simdiki: Uint32Array | null = null;
  /** Her noktanın ne kadarı kara, 0 ile 255 arası. */
  private kara: Uint8ClampedArray | null = null;
  private boyali: Uint32Array | null = null;
  private goruntu: ImageData | null = null;
  /** Yükseklikten harita satırına hazır tablo, her noktada asin hesaplamamak için. */
  private satirTablosu = Uint16Array.from({ length: 8193 }, (_, i) =>
    Math.min(HARITA_BOY - 1, (0.5 - Math.asin(i / 4096 - 1) / Math.PI) * HARITA_BOY)
  );

  constructor(private tuval: HTMLCanvasElement) {
    this.c = tuval.getContext('2d', { alpha: false })!;
  }

  async hazirla(yil: number): Promise<void> {
    if (this.resimler.has(yil)) return;
    this.kara ??= (await noktalar(await karaAl('kara'))).filter((_, i) => i % 4 === 0);
    const renkler = await noktalar(await resimAl(yil));
    for (let i = 0; i < renkler.length; i++) if (i % 4 < 3) renkler[i] = SU[i % 4] + ((renkler[i] - SU[i % 4]) * this.kara[i >> 2]) / 255;
    this.resimler.set(yil, new Uint32Array(renkler.buffer));
    if (this.resimler.size > 3) this.resimler.delete(this.resimler.keys().next().value!);
  }

  incelik(): number {
    return 0;
  }

  onHazirla(yil: number): Promise<unknown> {
    return resimAl(yil); // resmi açmak burada küreyi takar, yalnızca indirilir
  }

  goster(yil: number): boolean {
    this.simdiki = this.resimler.get(yil) ?? null;
    this.boyali = null;
    return false;
  }

  /** Resmin kenarları küreye karışsın diye saydamlaştırılır. */
  async planHazirla(plan: YakinPlan): Promise<void> {
    const { resim } = plan;
    const tuval = tuvalAc(resim.width, resim.height);
    const c = tuval.getContext('2d')!;
    c.drawImage(resim, 0, 0);
    resim.close();
    c.globalCompositeOperation = 'destination-in';
    for (const [x, y] of [
      [tuval.width, 0],
      [0, tuval.height]
    ]) {
      const gecis = c.createLinearGradient(0, 0, x, y);
      gecis.addColorStop(0, 'transparent');
      gecis.addColorStop(0.05, '#000');
      gecis.addColorStop(0.95, '#000');
      gecis.addColorStop(1, 'transparent');
      c.fillStyle = gecis;
      c.fillRect(0, 0, tuval.width, tuval.height);
    }
    plan.tuval = tuval;
  }

  maskeKoy(maske: ImageData | null): void {
    this.boyali = null;
    if (!maske || !this.simdiki) return;
    const a = new Uint8Array(this.simdiki.buffer);
    const m = maske.data;
    const b = new Uint8Array(a.length);
    for (let i = 0; i < a.length; i += 4) {
      const isik = a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11;
      const secili = m[i + 3] > 127 && this.kara![i >> 2] > 127;
      for (let j = i; j < i + 3; j++) b[j] = Math.min(255, secili ? (m[j] * isik) / 114.75 : (isik + (a[j] - isik) * 0.62) * 0.74);
      b[i + 3] = 255;
    }
    this.boyali = new Uint32Array(b.buffer);
  }

  ciz(g: Gorunum, olcek: number): void {
    const harita = this.boyali ?? this.simdiki;
    if (!harita) return;
    tuvalBoyu(this.tuval, g.en, g.boy, olcek);
    const { width: W, height: H } = this.tuval;
    if (this.goruntu?.width !== W || this.goruntu.height !== H) this.goruntu = this.c.createImageData(W, H);
    const nokta = new Uint32Array(this.goruntu!.data.buffer);
    const m = g.matris;
    const [R, cx, cy] = [g.yaricap * olcek, g.cx * olcek, g.cy * olcek];
    const birim = HARITA_BOY / Math.PI;
    nokta.fill(0xff000000 | (ZEMIN[2] << 16) | (ZEMIN[1] << 8) | ZEMIN[0]);

    for (let y = Math.max(0, Math.ceil(cy - R)); y < Math.min(H, cy + R); y++) {
      const b = (cy - y) / R;
      const genislik = Math.sqrt(Math.max(0, 1 - b * b)) * R;
      const x0 = Math.max(0, Math.ceil(cx - genislik));
      const x1 = Math.min(W, Math.floor(cx + genislik) + 1);
      for (let x = x0, i = y * W + x0; x < x1; x++, i++) {
        // Ekrandaki noktanın küre üzerindeki yeri
        const a = (x - cx) / R;
        const z = Math.sqrt(Math.max(0, 1 - a * a - b * b));
        const X = m[0] * a + m[3] * b + m[6] * z;
        const Y = m[1] * a + m[4] * b + m[7] * z;
        const Z = m[5] * b + m[8] * z;
        const u = hizliAci(Y, X) * birim + HARITA_BOY;
        const renk =
          olcek < 1
            ? harita[(this.satirTablosu[((Z + 1) * 4096) | 0] << 11) + (u & (HARITA_EN - 1))]
            : yumusakRenk(harita, u - 0.5, (0.5 - Math.asin(Z > 1 ? 1 : Z < -1 ? -1 : Z) / Math.PI) * HARITA_BOY - 0.5);
        const isik = ((0.6 + 0.52 * Math.max(0, -0.42 * a + 0.45 * b + 0.788 * z)) * 256) | 0;
        const r = Math.min(255, ((renk & 255) * isik) >> 8);
        const ye = Math.min(255, (((renk >> 8) & 255) * isik) >> 8);
        const ma = Math.min(255, (((renk >> 16) & 255) * isik) >> 8);
        nokta[i] = 0xff000000 | (ma << 16) | (ye << 8) | r;
      }
    }
    this.c.putImageData(this.goruntu!, 0, 0);
  }
}

async function noktalar(dosya: Blob): Promise<Uint8ClampedArray<ArrayBuffer>> {
  const resim = await createImageBitmap(dosya, { resizeWidth: HARITA_EN, resizeHeight: HARITA_BOY });
  const c = tuvalAc(HARITA_EN, HARITA_BOY).getContext('2d', { willReadFrequently: true })!;
  c.drawImage(resim, 0, 0);
  resim.close();
  return c.getImageData(0, 0, HARITA_EN, HARITA_BOY).data;
}

/** Math.atan2'nin yaklaşık ama çok daha hızlı hâli. */
function hizliAci(Y: number, X: number): number {
  const ax = X < 0 ? -X : X;
  const ay = Y < 0 ? -Y : Y;
  const q = ax > ay ? ay / ax : ax / (ay || 1e-9);
  const s = q * q;
  let t = ((-0.0464964749 * s + 0.15931422) * s - 0.327622764) * s * q + q;
  if (ay > ax) t = 1.57079633 - t;
  if (X < 0) t = 3.14159265 - t;
  return Y < 0 ? -t : t;
}

/** Komşu dört noktanın ağırlıklı ortalaması, küre dururken pürüzsüz görüntü verir. */
function yumusakRenk(harita: Uint32Array, u: number, v: number): number {
  const x = Math.floor(u);
  const y = Math.floor(v);
  const a = u - x;
  const b = v - y;
  const ust = Math.max(0, y) << 11;
  const alt = Math.min(HARITA_BOY - 1, y + 1) << 11;
  const sol = x & (HARITA_EN - 1);
  const sag = (x + 1) & (HARITA_EN - 1);
  const [p, q, r, s] = [harita[ust + sol], harita[ust + sag], harita[alt + sol], harita[alt + sag]];
  const [A, B, C, D] = [(1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b];
  const kanal = (k: number) => (((p >> k) & 255) * A + ((q >> k) & 255) * B + ((r >> k) & 255) * C + ((s >> k) & 255) * D) | 0;
  return kanal(0) | (kanal(8) << 8) | (kanal(16) << 16);
}
