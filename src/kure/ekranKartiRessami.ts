import type { CizgiSahnesi } from './cizgiler';
import { EkranKartiCizgileri } from './ekranKartiCizgileri';
import { ISIK, programKur, satirdanSutuna, YUZEY } from './glsl';
import { KabartmaKarolari } from './kabartmaKarolari';
import { karaAl, resimAl, type YakinPlan } from './veri';
import { DOKUNMATIK, tuvalBoyu, ZEMIN, type Gorunum, type Ressam } from './ressam';

// Aşağıdaki iki metin ekran kartında çalışan GLSL programlarıdır.
// TEPE düz haritayı topun üzerine oturtur, RENK her noktanın rengini ve ışığını hesaplar.
const TEPE = `${ISIK}attribute vec2 a; uniform mat3 M; uniform vec2 C, R; varying vec2 u; varying float isik;
void main() {
  float x = (a.x - .5) * 6.2831853, y = (.5 - a.y) * 3.14159265;
  vec3 v = M * vec3(cos(y) * cos(x), cos(y) * sin(x), sin(y));
  u = a;
  isik = aydinlik(v);
  gl_Position = vec4(C + v.xy * R, 1. - v.z, 1.); // arka yüz kendiliğinden kırpılır
}`;
const RENK = `${YUZEY}uniform sampler2D K; uniform float kenar; varying vec2 u; varying float isik;
void main() {
  float kara = texture2D(K, u).r;
  vec3 c = yuzey(u, kara, 1.);
  c = mix(c, vec3(.17, .12, .09), kenar * kara * (1. - kara)); // uzaktan bakınca kıyı ince bir çizgiyle belli olur
  gl_FragColor = vec4(c * isik, 1.);
}`;
/** Harita resmi ekran kartına bu yükseklikte dilimlerle gönderilir. */
const DILIM = 256;
const PLAN_DILIMI = 428;
const DEGISKENLER = ['M', 'C', 'R', 'A', 'B', 'S', 'K', 'gecis', 'sec', 'kenar'] as const;

/** Küreyi ekran kartıyla (WebGL) çizer. */
export class EkranKartiRessami implements Ressam {
  readonly tur = 'ekranKarti';
  private yer!: Record<(typeof DEGISKENLER)[number], WebGLUniformLocation | null>;
  private program!: WebGLProgram;
  private noktaDeposu: WebGLBuffer | null = null;
  private ucgenDeposu: WebGLBuffer | null = null;
  private cizgiler!: EkranKartiCizgileri;
  private ucgenSayisi = 0;
  /** Son dört yılın (telefonda iki) resimleri ekran kartında tutulur. */
  private dokular = new Map<number, WebGLTexture>();
  private hazirlanan = new Map<number, Promise<void>>();
  private simdiki: number | null = null;
  private onceki: number | null = null;
  /** Karanın ve suyun yeri, bütün yıllarda ortaktır. */
  private karaDokusu: WebGLTexture | null = null;
  private karaIsi: Promise<void> | null = null;
  private maskeDokusu: WebGLTexture | null = null;
  private maske: ImageData | null = null;
  /** Bütün yıllarda ortak olan ince dağ ayrıntısı. */
  private kabartma!: KabartmaKarolari;
  /** Ekran kartındaki harita resminin eni. */
  private haritaEni = 4096;
  private kayip = false;

  /**
   * Ekran kartı kullanılamıyorsa null döner.
   * geriGeldi: ekran kartı sıfırlanıp yeniden kurulunca, yenidenCiz: haritaya yeni bir ayrıntı eklenince çağrılır.
   */
  static dene(tuval: HTMLCanvasElement, geriGeldi: () => void, yenidenCiz: () => void): EkranKartiRessami | null {
    const zorla = new URLSearchParams(location.search).has('ekranKarti'); // yalnızca denemeler için
    const gl = tuval.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: true, // karoların kapladığı yerde altta kalan harita hesaplanmaz
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: !zorla
    });
    return gl && new EkranKartiRessami(tuval, gl, geriGeldi, yenidenCiz);
  }

  private constructor(
    private tuval: HTMLCanvasElement,
    private gl: WebGLRenderingContext,
    geriGeldi: () => void,
    private yenidenCiz: () => void
  ) {
    this.kur();
    tuval.addEventListener('webglcontextlost', (olay) => {
      olay.preventDefault();
      this.kayip = true;
    });
    tuval.addEventListener('webglcontextrestored', async () => {
      this.dokular.clear();
      this.maskeDokusu = this.karaDokusu = this.karaIsi = this.onceki = null;
      this.kur();
      if (this.simdiki !== null) await this.hazirla(this.simdiki);
      this.kayip = false;
      this.maskeKoy(this.maske);
      geriGeldi();
    });
  }

  private kur(): void {
    const gl = this.gl;
    const program = programKur(gl, TEPE, RENK, ['a']);
    this.program = program;
    this.cizgiler = new EkranKartiCizgileri(gl);
    this.kabartma = new KabartmaKarolari(gl, DOKUNMATIK ? 60 : 160, this.yenidenCiz); // yüz karo yaklaşık 26 MB
    gl.useProgram(program);
    this.yer = Object.fromEntries(DEGISKENLER.map((ad) => [ad, gl.getUniformLocation(program, ad)])) as typeof this.yer;

    // Topun yüzeyi: 128 x 64 dörtgen, her biri iki üçgen
    const [X, Y] = [128, 64];
    const noktalar: number[] = [];
    const ucgenler: number[] = [];
    for (let y = 0; y <= Y; y++) for (let x = 0; x <= X; x++) noktalar.push(x / X, y / Y);
    for (let y = 0; y < Y; y++) {
      for (let x = 0; x < X; x++) {
        const ust = y * (X + 1) + x;
        const alt = ust + X + 1;
        ucgenler.push(ust, alt, ust + 1, ust + 1, alt, alt + 1);
      }
    }
    this.ucgenSayisi = ucgenler.length;
    this.noktaDeposu = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.noktaDeposu);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(noktalar), gl.STATIC_DRAW);
    this.ucgenDeposu = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ucgenDeposu);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ucgenler), gl.STATIC_DRAW);
    gl.uniform1i(this.yer.A, 0);
    gl.uniform1i(this.yer.B, 1);
    gl.uniform1i(this.yer.S, 2);
    gl.uniform1i(this.yer.K, 6);
    gl.clearColor(ZEMIN[0] / 255, ZEMIN[1] / 255, ZEMIN[2] / 255, 1);
  }

  async hazirla(yil: number): Promise<void> {
    const elde = this.dokular.get(yil);
    if (elde) {
      this.dokular.delete(yil); // sona alınır ki en son silinsin
      this.dokular.set(yil, elde);
      return;
    }
    // Arka planda zaten hazırlanıyorsa ikinci kez başlatılmaz, bitmesi beklenir
    let is = this.hazirlanan.get(yil);
    if (!is) {
      is = this.dokuKur(yil).finally(() => this.hazirlanan.delete(yil));
      this.hazirlanan.set(yil, is);
    }
    return is;
  }

  onHazirla(yil: number): Promise<unknown> {
    return DOKUNMATIK ? resimAl(yil) : this.hazirla(yil); // telefonun belleği az, orada yalnızca indirilir
  }

  /** Zayıf ekran kartları 4096 noktalık resmi alamaz, onlara küçültülür. */
  private resimAc(dosya: Blob): Promise<ImageBitmap> {
    const kucuk = this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE) < 4096;
    return createImageBitmap(dosya, kucuk ? { resizeWidth: 2048, resizeHeight: 1024 } : undefined);
  }

  private async karaKur(): Promise<void> {
    const resim = await this.resimAc(await karaAl('kara'));
    this.karaDokusu = await this.dokuyaYukle(resim.width, resim.height, this.gl.LUMINANCE, DILIM, (y) =>
      createImageBitmap(resim, 0, y, resim.width, DILIM)
    );
    resim.close();
  }

  private async dokuKur(yil: number): Promise<void> {
    const gl = this.gl;
    this.karaIsi ??= this.karaKur().catch((hata) => {
      this.karaIsi = null; // sonraki istekte yeniden denenir
      throw hata;
    });
    await this.karaIsi;
    const resim = await this.resimAc(await resimAl(yil));
    this.haritaEni = resim.width;
    this.dokular.set(
      yil,
      await this.dokuyaYukle(resim.width, resim.height, gl.RGB, DILIM, (y) => createImageBitmap(resim, 0, y, resim.width, DILIM))
    );
    resim.close();
    for (const [eskiYil, eskiDoku] of this.dokular) {
      if (this.dokular.size <= (DOKUNMATIK ? 2 : 4)) break;
      if (eskiYil === this.simdiki || eskiYil === this.onceki || eskiYil === yil) continue;
      this.dokular.delete(eskiYil);
      gl.deleteTexture(eskiDoku);
    }
  }

  incelik(g: Pick<Gorunum, 'yaricap'>): number {
    return this.kabartma.guc(g, this.haritaEni);
  }

  yakiniHazirla(): void {
    this.kabartma.hazirla();
  }

  async planHazirla(plan: YakinPlan): Promise<void> {
    const { resim } = plan;
    const { width: en, height: boy } = resim;
    const cizgiler = this.cizgiler; // ekran kartı bu arada sıfırlanırsa yenisine karışmasın
    const dilimAl = (y: number) => createImageBitmap(resim, 0, y, en, Math.min(PLAN_DILIMI, boy - y));
    cizgiler.planKoy(plan, await this.dokuyaYukle(en, boy, this.gl.RGB, PLAN_DILIMI, dilimAl, false));
    resim.close();
  }

  /** Resim tek seferde yüklenirse o an kare atlanır, bu yüzden dilim dilim gönderilir. Hep büyütülerek görünen resme küçük kopya gerekmez. */
  private async dokuyaYukle(
    en: number,
    boy: number,
    bicim: number,
    dilimBoyu: number,
    dilimAl: (y: number) => Promise<ImageBitmap>,
    kucukKopyalar = true
  ): Promise<WebGLTexture> {
    const gl = this.gl;
    const doku = gl.createTexture()!;
    const bagla = () => {
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, doku);
    };
    bagla();
    gl.texImage2D(gl.TEXTURE_2D, 0, bicim, en, boy, 0, bicim, gl.UNSIGNED_BYTE, null);
    for (let y = 0; y < boy; y += dilimBoyu) {
      const dilim = await dilimAl(y);
      bagla();
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, bicim, gl.UNSIGNED_BYTE, dilim);
      dilim.close();
      await new Promise((bitti) => setTimeout(bitti, 12));
    }
    bagla();
    if (!kucukKopyalar) {
      this.dokuAyari(gl.LINEAR);
      return doku;
    }
    gl.generateMipmap(gl.TEXTURE_2D);
    this.dokuAyari(gl.LINEAR_MIPMAP_LINEAR);
    const keskin = gl.getExtension('EXT_texture_filter_anisotropic');
    if (keskin) gl.texParameterf(gl.TEXTURE_2D, keskin.TEXTURE_MAX_ANISOTROPY_EXT, DOKUNMATIK ? 2 : 4);
    return doku;
  }

  goster(yil: number): boolean {
    this.onceki = this.simdiki;
    this.simdiki = yil;
    return this.onceki !== null;
  }

  maskeKoy(maske: ImageData | null): void {
    this.maske = maske;
    if (!maske) return;
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE2);
    this.maskeDokusu ??= gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.maskeDokusu);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, maske);
    this.dokuAyari(gl.LINEAR);
  }

  private dokuAyari(kucultme: number): void {
    const gl = this.gl;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, kucultme);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  ciz(g: Gorunum, olcek: number, cizgiler?: CizgiSahnesi): void {
    if (this.kayip || this.simdiki === null) return;
    const { gl, yer, tuval } = this;
    tuvalBoyu(tuval, g.en, g.boy, olcek);
    gl.viewport(0, 0, tuval.width, tuval.height);
    gl.disable(gl.SCISSOR_TEST);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (g.gizliAlt) {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, Math.floor(g.gizliAlt * olcek), tuval.width, tuval.height);
    }
    const simdi = this.dokular.get(this.simdiki)!;
    const once = this.onceki === null ? simdi : (this.dokular.get(this.onceki) ?? simdi);
    const incelik = this.incelik(g);
    for (const [birim, doku] of [
      [0, simdi],
      [1, once],
      [2, this.maskeDokusu ?? simdi],
      [6, this.karaDokusu]
    ] as const) {
      gl.activeTexture(gl.TEXTURE0 + birim);
      gl.bindTexture(gl.TEXTURE_2D, doku);
    }
    // Önce ince karolar çizilir. Derinlik ölçüldüğü için arkalarında kalan harita ekran kartını yormaz
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthRange(0, 0.4);
    this.kabartma.ciz(g, this.haritaEni, incelik, olcek);
    gl.depthRange(0.5, 1);
    gl.useProgram(this.program);
    this.yuzeyiBagla();
    gl.uniformMatrix3fv(yer.M, false, satirdanSutuna(g.matris));
    gl.uniform2f(yer.C, (2 * g.cx) / g.en - 1, 1 - (2 * g.cy) / g.boy);
    gl.uniform2f(yer.R, (2 * g.yaricap) / g.en, (2 * g.yaricap) / g.boy);
    gl.uniform1f(yer.gecis, g.gecis);
    gl.uniform1f(yer.sec, g.secim);
    gl.uniform1f(yer.kenar, incelik ? 2.4 : 1.2); // karo gelene kadar kıyı çizgisiz kalmasın
    gl.drawElements(gl.TRIANGLES, this.ucgenSayisi, gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    this.kabartma.saydamlariCiz(g, olcek);
    if (!cizgiler) return;
    this.cizgiler.ciz(g, olcek, cizgiler, incelik);
    if (!cizgiler.yakinPlan) return;
    this.yuzeyiBagla();
    this.cizgiler.yakinPlanCiz(g, cizgiler.yakinPlan, this.ucgenSayisi);
  }

  private yuzeyiBagla(): void {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.noktaDeposu);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ucgenDeposu);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }
}
