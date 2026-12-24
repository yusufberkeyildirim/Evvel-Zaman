// Küre hareket ederken sınırları, nehirleri ve savaşın yakın planını ekran kartıyla çizer.
// Böylece yaklaşırken görüntü bulanık kalmaz, çizgiler durmayı beklemeden keskin görünür.
import { cizgiKatmanlari, haritaKenari, type CizgiKatmani, type CizgiSahnesi } from './cizgiler';
import { RADYAN } from './geometri';
import { degiskenYerleri, programKur } from './glsl';
import type { Gorunum } from './ressam';
import type { YakinPlan } from './veri';

// Her çizgi parçası (a ile b arası) ekranda ince bir dikdörtgendir. w, çizginin başından beri gidilen yoldur.
// w büyümüyorsa a ile b ayrı çizgilere aittir, arası çizilmez.
const CIZGI_TEPE = `attribute vec2 kose; attribute vec4 a, b; uniform mat3 M; uniform vec2 C, E; uniform float R, yarim, pay;
varying float kenar, yol;
void main() {
  vec3 p = M * a.xyz, q = M * b.xyz;
  if (p.z < .02 || q.z < .02 || b.w <= a.w) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec2 d = (q.xy - p.xy) * R;
  float boy = length(d);
  d = boy > 0. ? d / boy : vec2(1., 0.);
  kenar = kose.y * (yarim + pay);
  yol = mix(a.w, b.w, kose.x) * R;
  vec2 yer = mix(p.xy, q.xy, kose.x) * R + d * (kose.x - .5) * yarim + vec2(-d.y, d.x) * kenar;
  gl_Position = vec4(C + yer * 2. / E, 0., 1.);
}`;
const CIZGI_RENK = `uniform vec4 renk; uniform vec2 kesik; uniform float yarim, pay; varying float kenar, yol;
void main() {
  if (kesik.x > 0. && mod(yol, kesik.x + kesik.y) > kesik.x) discard;
  gl_FragColor = renk * clamp((yarim - abs(kenar)) / pay + .5, 0., 1.);
}`;
const PLAN_TEPE = `attribute vec2 a; uniform mat3 M; uniform vec2 C, O; uniform vec4 kutu; varying vec2 u;
void main() {
  float x = mix(kutu.x, kutu.z, a.x), y = mix(kutu.w, kutu.y, a.y);
  vec3 v = M * vec3(cos(y) * cos(x), cos(y) * sin(x), sin(y));
  u = a;
  gl_Position = vec4(C + v.xy * O, 1. - v.z, 1.);
}`;
const PLAN_RENK = `uniform sampler2D P; varying vec2 u;
void main() { gl_FragColor = texture2D(P, u); }`;

interface Depo {
  kaynak: object;
  tampon: WebGLBuffer;
  /** Eşiğe göre sıralı: [eşik, o eşiğe kadar olan nokta sayısı]. */
  sayilar: [number, number][];
}

/** Uzaktan bakınca birbirine bundan yakın noktalar (radyan) atlanır, yoksa ekran kartı görünmeyen ayrıntıyla yorulur. */
const KABA_ARALIK = [0.012, 0.004, 0.0013, 0];
/** Atlanan nokta ekranda en çok bu kadar piksel fark yaratabilir. */
const EN_COK_SAPMA = 1.8;

const satirdanSutuna = (m: number[]) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];

export class EkranKartiCizgileri {
  private cogalt: ANGLE_instanced_arrays | null;
  private cizgiP: WebGLProgram;
  private planP: WebGLProgram;
  private cizgiY;
  private planY;
  private kose: WebGLBuffer | null;
  private depolar = new Map<string, Depo>();
  private planDokusu: WebGLTexture | null = null;
  private plan: YakinPlan | null = null;

  constructor(private gl: WebGLRenderingContext) {
    this.cogalt = gl.getExtension('ANGLE_instanced_arrays');
    this.cizgiP = programKur(gl, CIZGI_TEPE, CIZGI_RENK, ['kose', 'a', 'b']);
    this.planP = programKur(gl, PLAN_TEPE, PLAN_RENK, ['a']);
    this.cizgiY = degiskenYerleri(gl, this.cizgiP, ['M', 'C', 'E', 'R', 'yarim', 'pay', 'renk', 'kesik'] as const);
    this.planY = degiskenYerleri(gl, this.planP, ['M', 'C', 'O', 'kutu', 'P'] as const);
    this.kose = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.kose);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  ciz(g: Gorunum, olcek: number, sahne: CizgiSahnesi): void {
    const { gl, cogalt, cizgiY: yer } = this;
    if (!cogalt) return;
    gl.useProgram(this.cizgiP);
    gl.uniformMatrix3fv(yer.M, false, satirdanSutuna(g.matris));
    gl.uniform2f(yer.C, (2 * g.cx) / g.en - 1, 1 - (2 * g.cy) / g.boy);
    gl.uniform2f(yer.E, g.en, g.boy);
    gl.uniform1f(yer.R, g.yaricap);
    gl.uniform1f(yer.pay, 1 / olcek);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.kose);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    for (const i of [1, 2]) {
      gl.enableVertexAttribArray(i);
      cogalt.vertexAttribDivisorANGLE(i, 1);
    }
    const yakinlik = Math.log2((2 * Math.PI * g.yaricap) / 256);
    const aralik = KABA_ARALIK.find((a) => a * g.yaricap < EN_COK_SAPMA)!;
    for (const katman of cizgiKatmanlari(sahne, yakinlik)) {
      const { tampon, sayilar } = this.depoAl(katman, aralik);
      const { renk, kalinlik, kesik, esik = Infinity } = katman;
      const nokta = sayilar.findLast(([e]) => e <= esik)?.[1] ?? 0;
      if (nokta < 2) continue;
      const s = renk[3];
      gl.uniform4f(yer.renk, (renk[0] / 255) * s, (renk[1] / 255) * s, (renk[2] / 255) * s, s);
      gl.uniform2f(yer.kesik, kesik?.[0] ?? 0, kesik?.[1] ?? 0);
      gl.uniform1f(yer.yarim, kalinlik / 2);
      gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 16, 0);
      gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 16, 16);
      cogalt.drawArraysInstancedANGLE(gl.TRIANGLE_STRIP, 0, 4, nokta - 1);
    }
    for (const i of [1, 2]) {
      cogalt.vertexAttribDivisorANGLE(i, 0);
      gl.disableVertexAttribArray(i);
    }
  }

  /** Kürenin yüzeyindeki üçgenler savaş bölgesine sığdırılıp resim üzerlerine giydirilir. */
  yakinPlanCiz(g: Gorunum, plan: YakinPlan, ucgenSayisi: number): void {
    const { gl, planY: yer } = this;
    gl.activeTexture(gl.TEXTURE4);
    if (plan !== this.plan) {
      this.plan = plan;
      this.planDokusu ??= gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.planDokusu);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, plan.resim);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    } else gl.bindTexture(gl.TEXTURE_2D, this.planDokusu);
    gl.useProgram(this.planP);
    gl.uniform1i(yer.P, 4);
    gl.uniformMatrix3fv(yer.M, false, satirdanSutuna(g.matris));
    gl.uniform2f(yer.C, (2 * g.cx) / g.en - 1, 1 - (2 * g.cy) / g.boy);
    gl.uniform2f(yer.O, (2 * g.yaricap) / g.en, (2 * g.yaricap) / g.boy);
    gl.uniform4f(yer.kutu, plan.bati * RADYAN, plan.guney * RADYAN, plan.dogu * RADYAN, plan.kuzey * RADYAN);
    gl.drawElements(gl.TRIANGLES, ucgenSayisi, gl.UNSIGNED_SHORT, 0);
  }

  /** Çizgileri ekran kartına bir kez yükler, kaynağı değişene kadar yeniden kullanır. */
  private depoAl({ ad, kaynak, cizgiler, esik }: CizgiKatmani, aralik: number): Depo {
    const anahtar = `${ad} ${aralik}`;
    const eski = this.depolar.get(anahtar);
    if (eski?.kaynak === kaynak) return eski;
    const gl = this.gl;
    const liste = esik === undefined ? cizgiler() : [...cizgiler()].sort((a, b) => a[0] - b[0]);
    const noktalar = new Float32Array(liste.reduce((t, l) => t + (l.length - 1) / 2, 0) * 4);
    const sayilar: [number, number][] = [];
    let n = 0;
    for (const cizgi of liste) {
      let yol = 0;
      for (let i = 1; i < cizgi.length; i += 2) {
        const lon = (cizgi[i] * RADYAN) / 100;
        const lat = (cizgi[i + 1] * RADYAN) / 100;
        const kos = Math.cos(lat);
        const [x, y, z] = [kos * Math.cos(lon), kos * Math.sin(lon), Math.sin(lat)];
        if (haritaKenari(cizgi, i)) yol = 0;
        else if (i > 1) {
          const uzaklik = Math.hypot(x - noktalar[n - 4], y - noktalar[n - 3], z - noktalar[n - 2]);
          if (uzaklik < aralik && i < cizgi.length - 2) continue;
          yol += Math.max(1e-7, uzaklik);
        }
        noktalar.set([x, y, z, yol], n);
        n += 4;
      }
      sayilar.push([esik === undefined ? 0 : cizgi[0], n / 4]);
    }
    const tampon = eski?.tampon ?? gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
    gl.bufferData(gl.ARRAY_BUFFER, noktalar.subarray(0, n), gl.STATIC_DRAW);
    const depo = { kaynak, tampon, sayilar: esik === undefined ? sayilar.slice(-1) : sayilar };
    this.depolar.set(anahtar, depo);
    return depo;
  }
}
