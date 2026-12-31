import { BUGUN } from './depo';

/** Yılı ekranda yazıldığı gibi verir: -500 için "MÖ 500", 100 için "MS 100". */
export function yilAdi(yil: number): string {
  if (yil === BUGUN) return 'Bugün';
  if (yil < 0) return `MÖ ${-yil}`;
  if (yil < 1000) return `MS ${yil}`;
  return String(yil);
}

/** Siteden çıkan yazıda "Bugün" yerine yılın kendisi yazılır ki yıllar sonra da anlaşılsın. */
export const yilYaz = (yil: number): string => (yil === BUGUN ? String(yil) : yilAdi(yil));
