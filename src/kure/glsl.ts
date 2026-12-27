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

/** WebGL matrisi sütun sütun ister. */
export const satirdanSutuna = (m: number[]) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
