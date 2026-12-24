import { BUGUN } from './depo';

/** Yılı ekranda yazıldığı gibi verir: -500 için "MÖ 500", 100 için "MS 100". */
export function yilAdi(yil: number): string {
  if (yil === BUGUN) return 'Bugün';
  if (yil < 0) return `MÖ ${-yil}`;
  if (yil < 1000) return `MS ${yil}`;
  return String(yil);
}

/** Yazıyla verilen tarihin yılı: "28 Haziran 1914" için 1914, "MÖ 499–493" için -499. Bulunamazsa null. */
export function tarihinYili(tarih: string): number | null {
  const sayi = tarih.match(/\d{3,4}/) ?? tarih.match(/\d+/);
  return sayi && Number(sayi[0]) * (tarih.includes('MÖ') ? -1 : 1);
}
