// Projedeki bilgilerin biçimi. Java'daki sınıf alanları gibi düşünebilirsin:
// src/icerik klasöründeki JSON dosyaları bu kalıplara uyar.

/** [boylam, enlem] derece olarak. Doğu ve kuzey artı, batı ve güney eksi. */
export type Konum = [boylam: number, enlem: number];

/** Bilginin ne kadar kesin olduğu. */
export type Kesinlik = 'kayitli' | 'tahmin' | 'tartismali' | 'guncel';

// ---------- Savaşlar ----------
export type TarafKodu = 'a' | 'b';

export interface Taraf {
  ad: string;
  /** Haritada boyanacak ülkeler, o yılın haritasındaki adlarıyla. */
  haritadakiAdlar: string[];
}

export interface Ok {
  taraf: TarafKodu;
  bas: Konum;
  son: Konum;
  /** Okun eğriliği. 0 düz, eksi değer öteki yana büker. */
  kavis: number;
}

export interface AdliYer {
  ad: string;
  konum: Konum;
}

export interface Evre {
  tarih: string;
  ad: string;
  metin: string;
  oklar: Ok[];
  yerler: AdliYer[];
}

export interface Savas {
  id: string;
  ad: string;
  tarih: string;
  yerAdi: string;
  konum: Konum;
  taraflar: Record<TarafKodu, Taraf>;
  sonuc: string;
  neOldu: string;
  nedenOnemli: string;
  /** Savaşın hangi ülkelerin sayfasında listeleneceği. */
  devletler: string[];
  /** Eski bir dönemin savaşı bugünkü hangi ülkelerin sayfasında da listelensin? */
  bugunkuDevletler?: string[];
  /** true ise dönemin genel listesinde değil, yalnızca ülkenin sayfasında görünür. */
  yalnizUlkede?: boolean;
  kesinlik: Kesinlik;
  not?: string;
  /** Bu savaşın bilgileri hangi kaynaklardan alındı? */
  kaynaklar?: Kaynak[];
  /** Evresi olmayan savaşta haritanın göstereceği alan. */
  cerceve?: Konum[];
  evreler: Evre[];
}

// ---------- Dönemler ----------
export interface Olay {
  tarih: string;
  metin: string;
  /** Olayın geçtiği yer. Yeri belli değilse ya da tek bir yer değilse yazılmaz. */
  yer?: AdliYer;
}

export interface Donem {
  /** Milattan önceki yıllar eksi yazılır: MÖ 500 için -500. */
  yil: number;
  kisaAd: string;
  baslik: string;
  cag: string;
  metin: string[];
  gelismeler: Olay[];
  /** İnsanlar o yıllarda nasıl yaşıyordu? Yazılınca dönem sayfasında "Gündelik hayat" sekmesi açılır. */
  gundelikHayat?: { bolumler: { baslik: string; metin: string }[]; kaynaklar: Kaynak[] };
  /** Dönem yazısının kaynakları, sayfanın sonunda listelenir. */
  kaynaklar?: Kaynak[];
  /** Bu yılın haritasında kaynak haritadan ayrılan sınırlar ve dayanakları. */
  haritaNotu?: { metin: string; kaynaklar: Kaynak[] };
  savasNotu?: string;
  savaslar: Savas[];
}

// ---------- Görseller ----------
/** Dönemin ya da ülkenin sayfasında en üstte görünen resim. Dosyası public/gorsel klasöründedir. */
export interface Gorsel {
  yil: number;
  /** Ülkenin haritadaki adı. Yazılmazsa resim dönemin sayfasında görünür. */
  ulke?: string;
  dosya: string;
  /** Resmin piksel olarak eni ve boyu. Yer baştan ayrılır, resim gelince yazı kaymaz. */
  en: number;
  boy: number;
  /** Resmi göremeyenler için, resimde ne olduğu. */
  alt: string;
  aciklama: string;
  /** Resmi yapan ya da çeken kişi, kurum. */
  yapan: string;
  lisans: string;
  /** Lisans metninin adresi. Kamu malı resimlerde yazılmaz. */
  lisansAdresi?: string;
  /** Resmin sahibinin ve lisansının yazdığı sayfa. */
  adres: string;
}

// ---------- Haritada devleti olmayan yerler ----------
/** Haritada sınır çizilmeyen bir bölge. Oraya tıklanınca kimlerin yaşadığını anlatan bu yazı açılır. */
export interface AdsizYer {
  ad: string;
  /** Yazının geçerli olduğu dönemler. */
  yillar: number[];
  /** Bölgeyi kabaca çevreleyen köşeler. 180. boylamı geçmez, gerekirse bölge iki kayıt olur. */
  sinir: Konum[];
  metin: string[];
  kaynaklar: Kaynak[];
}

// ---------- Ülke yazıları ----------
export interface Satir {
  ad: string;
  deger: string;
  not?: string;
  kaynak?: string;
  kesinlik?: Kesinlik;
}

/** Bir sekme, alt alta dizilen bloklardan oluşur. "tur" alanı bloğun nasıl çizileceğini söyler. */
export type Blok =
  | { tur: 'metin'; baslik?: string; paragraflar: string[] }
  | { tur: 'rakam' | 'satir' | 'guc'; baslik?: string; satirlar: Satir[] }
  | { tur: 'cubuk'; baslik?: string; kaynak: string; cubuklar: { ad: string; deger: number; yazi: string }[] }
  | { tur: 'olay'; baslik?: string; olaylar: Olay[]; /** Yeri olan olaylar düğme olur, basınca harita oraya gider. */ haritada?: boolean };

export interface Kaynak {
  ad: string;
  not: string;
  /** Kaynağın internet adresi (https). Varsa kaynak listesinde bağlantı olur. */
  adres?: string;
  /** Bilgi bu kaynakla karşılaştırıldı mı? */
  karsilastirildi: boolean;
}

export interface UlkeYazisi {
  yil: number;
  /** Ülkenin o yılın haritasındaki adı. */
  ad: string;
  altBaslik: string;
  konum: Konum;
  /** Sabit bir merkezi olmayan topluluklarda yazılmaz. */
  baskent?: AdliYer;
  sekmeler: Partial<Record<string, Blok[]>>;
  kaynaklar: Kaynak[];
}

// ---------- Haritadaki adlar ----------
export interface HaritaYeri extends AdliYer {
  /** Küçük olan daha uzaktan görünür. */
  onem: number;
  ilkYil: number;
  sonYil: number;
}
