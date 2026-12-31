// Sayfanın adresi: "?yil=1530&ulke=osmanli-imparatorlugu". Paylaşılan bağlantı aynı sayfayı açar.
// Yayılan adresler geri alınamaz. Bir ülkenin ya da savaşın adı değişirse eskisini ESKI_ADLAR'a yaz.
import { BUGUN, donemBul, savasinYili, YILLAR } from './depo';
import { GAZETE_GUNLERI } from './gazete';
import type { Konum } from './turler';

/** Sitenin yayındaki adresi. Site taşınırsa index.html'deki resmin adresiyle birlikte değişmeli. */
export const SITE = 'https://yusufberkeyildirim.github.io/Evvel-Zaman/';

/** Adresin anlattığı yer. Hiçbir sayfa yazmıyorsa o yılın dünyasıdır. */
export interface Adres {
  yil: number;
  /** Ülkenin adı. Adresten okununca sade hâlidir: "osmanli-imparatorlugu". */
  ulke?: string | null;
  savasId?: string | null;
  /** Haritada devleti olmayan bir yer. */
  yer?: Konum | null;
  /** Ülke yokken yazılırsa dönem sayfasının sekmesidir. */
  sekme?: string;
  gazeteGunu?: string | null;
}

/** "yıl/eski sade ad" → yeni ad. Örnek: '1530/moskova-carligi': 'Moskova Knezliği' */
export const ESKI_ADLAR: { ulke: Record<string, string>; savas: Record<string, string> } = { ulke: {}, savas: {} };

/** Adreste geçebilen sekmeler. */
export const SEKMELER = ['Dönem', 'Gündelik hayat', 'Özet', 'Savaşlar', 'Siyaset', 'Ekonomi', 'Toplum', 'Coğrafya', 'Kaynaklar'];

/** Adı adrese uygun yazar: "İstanbul’un Fethi" → "istanbulun-fethi". */
export function sade(ad: string): string {
  return ad
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** O dönemin savaşlarının adresteki adları. Aynı adlı ikinci savaşa tarihi eklenir, ilkinin adresi değişmez. */
export function savasAdlari(savaslar: { id: string; ad: string; tarih: string }[]): Map<string, string> {
  const adlar = new Map<string, string>();
  for (const s of savaslar) {
    let ad = sade(s.ad);
    if (adlar.has(ad)) ad += `-${sade(s.tarih)}`;
    while (adlar.has(ad)) ad += '-2';
    adlar.set(ad, s.id);
  }
  return adlar;
}

function savasIdBul(yil: number, ad: string): string | undefined {
  const adlar = savasAdlari(donemBul(yil).savaslar);
  return adlar.get(sade(ESKI_ADLAR.savas[`${yil}/${ad}`] ?? '')) ?? adlar.get(ad);
}

/** Sayfanın adresi, "?" ile başlar. Bugünün dünyası için boştur. */
export function adresYaz({ yil, ulke, savasId, yer, sekme, gazeteGunu }: Adres): string {
  if (gazeteGunu) return `?gazete=${gazeteGunu}`;
  const parcalar = [`yil=${yil}`];
  const savas = savasId && [...savasAdlari(donemBul(yil).savaslar)].find(([, id]) => id === savasId)?.[0];
  if (savas) parcalar.push(`savas=${savas}`);
  else if (ulke) parcalar.push(`ulke=${sade(ulke)}`);
  else if (yer) parcalar.push(`yer=${yer.map((s) => s.toFixed(2)).join(',')}`);
  if (sekme && !savas && !yer && !(ulke && sekme === 'Özet')) parcalar.push(`sekme=${sade(sekme)}`);
  return parcalar.length === 1 && yil === BUGUN ? '' : `?${parcalar.join('&')}`;
}

/** Yanlış ya da eski adreste hata vermez, anladığı kadarını döndürür. Listede olmayan yılda en yakın dönem açılır. */
export function adresOku(arama: string): Adres {
  const p = new URLSearchParams(arama);
  if (p.has('gazete')) {
    const gun = p.get('gazete')!;
    return { yil: BUGUN, sekme: 'Gazete', gazeteGunu: GAZETE_GUNLERI.includes(gun) ? gun : GAZETE_GUNLERI[GAZETE_GUNLERI.length - 1] };
  }
  const yazilan = p.get('yil')?.trim() ? Number(p.get('yil')) : NaN;
  const uzaklik = (y: number) => Math.abs(y - yazilan);
  const yil = Number.isFinite(yazilan) ? YILLAR.reduce((iyi, y) => (uzaklik(y) < uzaklik(iyi) ? y : iyi)) : BUGUN;

  const savas = sade(p.get('savas') ?? '');
  if (savas) {
    // Savaş sonradan başka bir dönemin dosyasına taşındıysa orada bulunur
    const savasId = [yil, ...YILLAR].map((y) => savasIdBul(y, savas)).find((id) => id !== undefined);
    return savasId === undefined ? { yil } : { yil: savasIdBul(yil, savas) ? yil : savasinYili(savasId)!, savasId };
  }
  const sekme = SEKMELER.find((s) => sade(s) === sade(p.get('sekme') ?? ''));
  const ulke = sade(p.get('ulke') ?? '');
  if (ulke) return { yil, ulke: sade(ESKI_ADLAR.ulke[`${yil}/${ulke}`] ?? ulke), ...(sekme && { sekme }) };
  const [lon, lat, ...fazla] = (p.get('yer') ?? '').split(',').map((s) => (s.trim() ? Number(s) : NaN));
  if (!fazla.length && Math.abs(lon) <= 180 && Math.abs(lat) <= 90) return { yil, yer: [lon, lat] };
  return { yil, ...(sekme && { sekme }) };
}
