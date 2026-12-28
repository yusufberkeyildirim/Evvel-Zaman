/// <reference types="vite/client" />

/** Harita dosyalarının sürümleri, vite.config.ts içinde hesaplanır. */
declare const VERI_SURUMU: Record<'harita' | 'kabartma' | 'savas', string>;

/** Aynı toprakları anlatan yazılar, vite.config.ts içinde hesaplanır. Nasıl seçildiği: src/model/ayniYer.ts */
declare const AYNI_YERLER: import('./model/ayniYer').AyniYer;
