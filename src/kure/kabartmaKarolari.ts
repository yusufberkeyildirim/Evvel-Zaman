// Yaklaşınca dağları ve kıyıları keskinleştiren ince ayrıntı. Dünya küçük karelere (karo) bölünmüştür,
// yalnızca ekranda görünen karolar iner. Harita, karodaki dağ ışığı ve kıyıyla yeniden çizilir.
import { degiskenYerleri, ISIK, programKur, satirdanSutuna, YUZEY } from './glsl';
import { sinirla } from './geometri';
import type { Gorunum } from './ressam';
import { kabartmaKarosuAl, kabartmaListesiAl } from './veri';

/** Karolar üç boydur: 1. boyda dünya 16 x 8, 3. boyda 64 x 32 karodur. */
const EN_INCE = 3;
const KARO = 512;
/** Komşu karolarla ek yeri görünmesin diye her karonun çevresinde bir noktalık taşma vardır. */
const DOSYA_ENI = KARO + 2;
const DOSYA_BOYU = 2 * DOSYA_ENI;
/** Dörtgen ağın bir kenarındaki parça sayısı. */
const AG = 12;
const BELIRME = 220;
/** Bir karo noktası ekranda bundan büyük görününce daha ince boya geçilir. */
const EN_COK_BUYUTME = 1.35;
const AYNI_ANDA = 6;

const TEPE = `${ISIK}attribute vec2 a; uniform mat3 M; uniform vec2 C, O; uniform vec4 yer, parca; varying vec2 u, h; varying float isik;
void main() {
  float x = mix(yer.x, yer.z, a.x), y = mix(yer.y, yer.w, a.y);
  vec3 v = M * vec3(cos(y) * cos(x), cos(y) * sin(x), sin(y));
  u = mix(parca.xy, parca.zw, a);
  h = vec2(x / 6.2831853 + .5, .5 - y / 3.14159265);
  isik = aydinlik(v);
  gl_Position = vec4(C + v.xy * O, 1. - v.z, 1.);
}`;
// Karonun üst yarısı dağların ışığı, alt yarısı karadır (kıyı tam 0,5). nokta: bir karo noktasının ekrandaki boyu.
const RENK = `${YUZEY}uniform sampler2D K; uniform float guc, nokta, olcek; varying vec2 u, h; varying float isik;
void main() {
  float dag = .35 + 1.3 * texture2D(K, u).r;
  float k = 2. * texture2D(K, u + vec2(0., .5)).r - 1.;
  float kiyi = 1.2 * nokta * k / max(.02, 1. - k * k); // kıyıya uzaklık, ekran noktasıyla
  vec3 c = yuzey(h, clamp(kiyi + .5, 0., 1.), dag);
  float cizgi = clamp(.55 * olcek + .5 - abs(kiyi), 0., 1.);
  float secili = sec > 0. ? sec * smoothstep(.4, .6, texture2D(S, h).a) : 0.;
  c = mix(c, vec3(.10, .10, .09), .7 * cizgi * (1. - secili));
  c = mix(c * isik, vec3(1., .96, .89), clamp(1.1 * olcek + .5 - abs(kiyi), 0., 1.) * secili);
  gl_FragColor = vec4(c, 1.) * guc;
}`;

type KaroYeri = [boy: number, x: number, y: number];
type KaroCizimi = [hedef: KaroYeri, kaynak: KaroYeri, karo: Karo, guc: number];
interface Karo {
  doku: WebGLTexture;
  geldi: number;
}

const adi = ([boy, x, y]: KaroYeri) => `${boy}/${x}_${y}`;
/** Ekvatorun ekrandaki boyu, ekran noktasıyla. */
const ekvatorBoyu = (g: Pick<Gorunum, 'yaricap'>) => 2 * Math.PI * g.yaricap * Math.min(2, window.devicePixelRatio || 1);
const enSayisi = (boy: number) => 8 << boy;

export class KabartmaKarolari {
  private program: WebGLProgram;
  private yer;
  private ag: WebGLBuffer | null;
  private ucgenler: WebGLBuffer | null;
  private liste: Set<string> | null = null;
  private listeIstendi = false;
  /** Son kullanılan sonda durur, yer kalmayınca baştaki silinir. */
  private karolar = new Map<string, Karo>();
  private istenen: KaroYeri[] = [];
  private saydamlar: KaroCizimi[] = [];
  private inen = new Set<string>();
  private inmeyen = new Set<string>();
  private sayac = 0;
  /** Ekvatorun tuvaldeki boyu. */
  private ekvator = 0;

  /** yenidenCiz: yeni karo gelince çağrılır. enCok: ekran kartında tutulacak karo sayısı. */
  constructor(
    private gl: WebGLRenderingContext,
    private enCok: number,
    private yenidenCiz: () => void
  ) {
    this.program = programKur(gl, TEPE, RENK, ['a']);
    this.yer = degiskenYerleri(gl, this.program, [
      'M',
      'C',
      'O',
      'yer',
      'parca',
      'A',
      'B',
      'S',
      'K',
      'guc',
      'gecis',
      'sec',
      'nokta',
      'olcek'
    ] as const);
    const noktalar: number[] = [];
    const ucgenler: number[] = [];
    for (let y = 0; y <= AG; y++) for (let x = 0; x <= AG; x++) noktalar.push(x / AG, y / AG);
    for (let y = 0; y < AG; y++) {
      for (let x = 0; x < AG; x++) {
        const ust = y * (AG + 1) + x;
        const alt = ust + AG + 1;
        ucgenler.push(ust, alt, ust + 1, ust + 1, alt, alt + 1);
      }
    }
    this.ag = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ag);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(noktalar), gl.STATIC_DRAW);
    this.ucgenler = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ucgenler);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ucgenler), gl.STATIC_DRAW);
  }

  /** Hangi karoların olduğu önceden öğrenilir, ilk yaklaşmada beklenmez. */
  hazirla(): void {
    if (this.listeIstendi) return;
    this.listeIstendi = true;
    kabartmaListesiAl('liste')
      .then((liste) => {
        this.liste = new Set(
          Object.entries(liste).flatMap(([boy, siralar]) =>
            siralar.map((s) => adi([Number(boy), s % enSayisi(Number(boy)), Math.floor(s / enSayisi(Number(boy)))]))
          )
        );
        this.yenidenCiz();
      })
      .catch(() => {
        this.listeIstendi = false; // sonraki yaklaşmada yeniden denenir
      });
  }

  /** Karoların belirginliği. haritaEni: altta duran harita resminin eni. O resim keskin göründüğü sürece karo gerekmez. */
  guc(g: Pick<Gorunum, 'yaricap'>, haritaEni: number): number {
    return this.liste ? sinirla(ekvatorBoyu(g) / haritaEni - 1, 0, 1) : 0;
  }

  /**
   * Tam belirmiş karoları çizer, öbürlerini saydamlariCiz'e bırakır.
   * 0, 1 ve 2. doku birimlerinde haritalar ve seçim maskesi bağlı olmalıdır.
   */
  ciz(g: Gorunum, haritaEni: number, guc: number, olcek: number): void {
    const cevre = ekvatorBoyu(g);
    this.ekvator = 2 * Math.PI * g.yaricap * olcek;
    this.istenen = [];
    this.saydamlar = [];
    if (cevre > haritaEni) this.hazirla();
    if (!guc || !this.liste) return;
    const boy = Math.min(EN_INCE, Math.max(1, Math.ceil(Math.log2(cevre / (8 * KARO * EN_COK_BUYUTME)))));
    const gorunen: { k: KaroYeri; uzaklik: number }[] = [];
    for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) this.gorunenleriBul(g, [1, x, y], boy, gorunen);
    if (!gorunen.length) return;
    gorunen.sort((a, b) => a.uzaklik - b.uzaklik); // ekranın ortası önce iner

    const simdi = performance.now();
    let beliriyor = false;
    const opaklar: KaroCizimi[] = [];
    const ekle = (...cizim: KaroCizimi) => (cizim[3] === 1 ? opaklar : this.saydamlar).push(cizim);
    const kabalar = new Map<string, KaroYeri>();
    for (const { k } of gorunen) {
      const karo = this.kullan(k);
      if (!karo && !this.inmeyen.has(adi(k))) this.istenen.push(k);
      const belirme = karo ? Math.min(1, (simdi - karo.geldi) / BELIRME) : 0;
      if (karo && belirme === 1) {
        ekle(k, k, karo, guc);
        continue;
      }
      if (karo) beliriyor = true;
      // İncesi gelene kadar aynı yerin daha kaba karosu görünür
      let ust = k;
      let kaba: Karo | undefined;
      while (!kaba && ust[0] > 1) {
        ust = [ust[0] - 1, ust[1] >> 1, ust[2] >> 1];
        kaba = this.kullan(ust);
      }
      if (kaba) {
        const kabaBelirme = Math.min(1, (simdi - kaba.geldi) / BELIRME);
        if (kabaBelirme < 1) beliriyor = true;
        ekle(k, ust, kaba, guc * kabaBelirme);
      } else if (k[0] > 1 && this.liste.has(adi(ust)) && !this.inmeyen.has(adi(ust))) kabalar.set(adi(ust), ust);
      if (karo) ekle(k, k, karo, guc * belirme);
    }
    if (opaklar.length) this.hazirlan(g, olcek);
    for (const cizim of opaklar) this.karoCiz(...cizim);
    this.istenen.unshift(...kabalar.values());
    this.yerAc(gorunen.length);
    if (this.istenen.length && !this.sayac) this.sayac = window.setTimeout(() => this.indir(), 90); // hızla geçilen yerler boşuna inmesin
    if (beliriyor) this.yenidenCiz();
  }

  private hazirlan(g: Gorunum, olcek: number): void {
    const { gl, yer } = this;
    const m = g.matris;
    gl.useProgram(this.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ag);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ucgenler);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix3fv(yer.M, false, satirdanSutuna(m));
    gl.uniform2f(yer.C, (2 * g.cx) / g.en - 1, 1 - (2 * g.cy) / g.boy);
    gl.uniform2f(yer.O, (2 * g.yaricap) / g.en, (2 * g.yaricap) / g.boy);
    gl.uniform1i(yer.A, 0);
    gl.uniform1i(yer.B, 1);
    gl.uniform1i(yer.S, 2);
    gl.uniform1i(yer.K, 5);
    gl.uniform1f(yer.gecis, g.gecis);
    gl.uniform1f(yer.sec, g.secim);
    gl.uniform1f(yer.olcek, olcek);
    gl.activeTexture(gl.TEXTURE5);
  }

  /** Belirmekte olan karoları haritanın üstüne çizer. */
  saydamlariCiz(g: Gorunum, olcek: number): void {
    if (!this.saydamlar.length) return;
    this.hazirlan(g, olcek);
    for (const cizim of this.saydamlar) this.karoCiz(...cizim);
  }

  /** Karoyu ekranda görünüyorsa dörde böle böle istenen boya iner. */
  private gorunenleriBul(g: Gorunum, k: KaroYeri, boy: number, sonuc: { k: KaroYeri; uzaklik: number }[]): void {
    const aci = (2 * Math.PI) / enSayisi(k[0]);
    const lon = (k[1] + 0.5) * aci - Math.PI;
    const lat = Math.PI / 2 - (k[2] + 0.5) * aci;
    const kos = Math.cos(lat);
    const [a, b, c] = [kos * Math.cos(lon), kos * Math.sin(lon), Math.sin(lat)];
    const m = g.matris;
    const pay = aci * 0.72; // ortasından köşesine
    if (m[6] * a + m[7] * b + m[8] * c < -pay) return; // kürenin arkasında
    const x = g.cx + (m[0] * a + m[1] * b + m[2] * c) * g.yaricap;
    const y = g.cy - (m[3] * a + m[4] * b + m[5] * c) * g.yaricap;
    const r = pay * g.yaricap;
    if (x + r < 0 || x - r > g.en || y + r < 0 || y - r > g.boy - g.gizliAlt) return;
    if (k[0] === boy) {
      if (this.liste!.has(adi(k))) sonuc.push({ k, uzaklik: Math.hypot(x - g.cx, y - g.cy) });
      return;
    }
    for (const [i, j] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1]
    ])
      this.gorunenleriBul(g, [k[0] + 1, k[1] * 2 + i, k[2] * 2 + j], boy, sonuc);
  }

  private kullan(k: KaroYeri): Karo | undefined {
    const ad = adi(k);
    const karo = this.karolar.get(ad);
    if (!karo) return;
    this.karolar.delete(ad);
    this.karolar.set(ad, karo);
    return karo;
  }

  /** "hedef" karosunun yerine, "kaynak" karosunun oraya düşen parçasını çizer. */
  private karoCiz(hedef: KaroYeri, kaynak: KaroYeri, { doku }: Karo, guc: number): void {
    const { gl, yer } = this;
    const aci = (2 * Math.PI) / enSayisi(hedef[0]);
    const bati = hedef[1] * aci - Math.PI;
    const kuzey = Math.PI / 2 - hedef[2] * aci;
    const kat = 1 << (hedef[0] - kaynak[0]);
    const boy = KARO / kat;
    const x = 1 + (hedef[1] - kaynak[1] * kat) * boy;
    const y = 1 + (hedef[2] - kaynak[2] * kat) * boy;
    gl.uniform4f(yer.yer, bati, kuzey, bati + aci, kuzey - aci);
    gl.uniform4f(yer.parca, x / DOSYA_ENI, y / DOSYA_BOYU, (x + boy) / DOSYA_ENI, (y + boy) / DOSYA_BOYU);
    gl.uniform1f(yer.nokta, this.ekvator / (enSayisi(kaynak[0]) * KARO));
    gl.uniform1f(yer.guc, guc);
    gl.bindTexture(gl.TEXTURE_2D, doku);
    gl.drawElements(gl.TRIANGLES, AG * AG * 6, gl.UNSIGNED_SHORT, 0);
  }

  private yerAc(gorunen: number): void {
    const sinir = Math.max(this.enCok, gorunen + 8);
    for (const [ad, { doku }] of this.karolar) {
      if (this.karolar.size <= sinir) return;
      this.karolar.delete(ad);
      this.gl.deleteTexture(doku);
    }
  }

  private indir(): void {
    this.sayac = 0;
    for (const k of this.istenen) {
      if (this.inen.size >= AYNI_ANDA) return; // biri bitince buraya yeniden gelinir
      const ad = adi(k);
      if (this.inen.has(ad) || this.karolar.has(ad) || this.inmeyen.has(ad)) continue;
      this.inen.add(ad);
      kabartmaKarosuAl(ad)
        .then((resim) => {
          this.karolar.set(ad, { doku: this.dokuKur(resim), geldi: performance.now() });
          resim.close();
          this.yenidenCiz();
        })
        .catch(() => {
          // Bağlantı koptuysa bir süre sonra yeniden denenir, o zamana kadar kabası görünür
          this.inmeyen.add(ad);
          setTimeout(() => this.inmeyen.delete(ad), 15000);
        })
        .finally(() => {
          this.inen.delete(ad);
          this.indir();
        });
    }
  }

  private dokuKur(resim: ImageBitmap): WebGLTexture {
    const { gl } = this;
    const doku = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, doku);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, resim);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    for (const [ayar, deger] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]
    ])
      gl.texParameteri(gl.TEXTURE_2D, ayar, deger);
    return doku;
  }
}
