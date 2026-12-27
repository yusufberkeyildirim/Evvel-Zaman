// highp şart: telefonlarda mediump 4096 noktalık haritayı seçmeye yetmez, görüntü kare kare olur.
const HASSASIYET = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;

/** Ekran kartında çalışacak programı derler. ozellikler sırayla 0, 1, 2... numarasını alır. */
export function programKur(gl: WebGLRenderingContext, tepe: string, renk: string, ozellikler: string[]): WebGLProgram {
  const program = gl.createProgram()!;
  for (const [tur, kod] of [
    [gl.VERTEX_SHADER, tepe],
    [gl.FRAGMENT_SHADER, HASSASIYET + renk]
  ] as const) {
    const parca = gl.createShader(tur)!;
    gl.shaderSource(parca, kod);
    gl.compileShader(parca);
    if (!gl.getShaderParameter(parca, gl.COMPILE_STATUS) && !gl.isContextLost())
      throw new Error(gl.getShaderInfoLog(parca) ?? 'GLSL hatası');
    gl.attachShader(program, parca);
  }
  ozellikler.forEach((ad, i) => gl.bindAttribLocation(program, i, ad));
  gl.linkProgram(program);
  return program;
}

export function degiskenYerleri<A extends string>(
  gl: WebGLRenderingContext,
  program: WebGLProgram,
  adlar: readonly A[]
): Record<A, WebGLUniformLocation | null> {
  return Object.fromEntries(adlar.map((ad) => [ad, gl.getUniformLocation(program, ad)])) as Record<A, WebGLUniformLocation | null>;
}

/** Denizin ve göllerin rengi. */
export const SU = [62, 88, 93] as const;

/** Kürenin eğimine göre aydınlık. v, ekrana dönük eksenlerdeki noktadır. */
export const ISIK = `float aydinlik(vec3 v) { return .60 + .52 * max(0., dot(v, vec3(-.42, .45, .788))); }
`;

/**
 * Yüzeyin rengi: A yeni, B eski yılın haritası, S seçili ülkelerin renkleri. Haritada renkler kıyının biraz açığına taşar,
 * bu yüzden kıyının nereden geçtiğini kara (0 su, 1 kara) söyler. isik ince kabartmanın ışığıdır, 1 haritayı değiştirmez.
 */
export const YUZEY = `uniform sampler2D A, B, S; uniform float gecis, sec;
vec3 yuzey(vec2 yer, float kara, float isik) {
  vec3 su = vec3(${SU.map((n) => (n / 255).toFixed(4)).join()});
  vec3 c = texture2D(A, yer).rgb;
  if (gecis < 1.) c = mix(texture2D(B, yer).rgb, c, gecis);
  c = min(c * isik, 1.);
  if (sec > 0.) {
    vec4 s = texture2D(S, yer);
    s = vec4(s.rgb / max(s.a, .01), 1.) * smoothstep(.38, .62, s.a);
    float l = dot(c, vec3(.3, .59, .11));
    c = mix(c, mix(vec3(l), c, .62) * .74 * (1. - s.a) + s.rgb * l / .45, sec);
    su = mix(su, mix(vec3(dot(su, vec3(.3, .59, .11))), su, .62) * .74, sec);
  }
  return mix(su, c, kara);
}
`;

/** WebGL matrisi sütun sütun ister. */
export const satirdanSutuna = (m: number[]) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
