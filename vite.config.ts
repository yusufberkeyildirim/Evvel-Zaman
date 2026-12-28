import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { ayniYerleriBul } from './src/model/ayniYer.ts';

/** Klasördeki dosyaların içeriğinden kısa bir ad çıkarır. Dosyalardan biri değişince ad da değişir. */
function surum(klasor: string, altiDa: boolean): string {
  const ozet = createHash('sha256');
  const dosyalar = readdirSync(klasor, { recursive: altiDa, withFileTypes: true }).filter((d) => d.isFile());
  for (const yol of dosyalar.map((d) => `${d.parentPath}/${d.name}`).sort()) ozet.update(yol).update(readFileSync(yol));
  return ozet.digest('hex').slice(0, 8);
}

// Harita dosyaları "?v=sürüm" ile istenir. Böylece ziyaretçinin tarayıcısı saklanan eski haritayı göstermez.
const VERI = {
  harita: surum('public/veri', false),
  kabartma: surum('public/veri/kabartma', true),
  savas: surum('public/veri/savas', true)
};
const jsonOku = (yol: string) => JSON.parse(readFileSync(yol, 'utf8'));
const yazilar = readdirSync('src/icerik/ulkeler').map((ad) => jsonOku(`src/icerik/ulkeler/${ad}`));
const haritalar = new Map([...new Set<number>(yazilar.map((y) => y.yil))].map((yil) => [yil, jsonOku(`public/veri/${yil}.json`).ulke]));

/** Uygulamanın açılışta istediği dosyalar. sw.js bunları index.html'de görüp internetsiz açılış için saklar. */
const ACILIS = ['2026.json', '2026.webp', '2026.id.webp', 'kara.webp', 'kiyi.json', 'yer.json', 'iller.json'];

export default defineConfig({
  base: './', // site bir alt klasörde de açılabilsin
  define: { VERI_SURUMU: JSON.stringify(VERI), AYNI_YERLER: JSON.stringify(ayniYerleriBul(yazilar, haritalar)) },
  plugins: [
    {
      name: 'acilis-dosyalari',
      transformIndexHtml: () =>
        ACILIS.map((ad) => ({
          tag: 'link',
          attrs: { rel: 'internetsiz', href: `./veri/${ad}?v=${VERI.harita}` },
          injectTo: 'head' as const
        }))
    },
    {
      // Gazete gibi sonradan inen kod dosyalarının adları. sw.js bunları eski sürüm sanıp silmesin diye yazılır.
      name: 'sonradan-inenler',
      transformIndexHtml: {
        order: 'post',
        handler: (_, { bundle }) => {
          const adlar = Object.values(bundle ?? {}).flatMap((p) =>
            p.type === 'chunk' && p.isDynamicEntry ? [p.fileName.split('/').pop()] : []
          );
          return adlar.length
            ? [{ tag: 'meta', attrs: { name: 'sonradan-inenler', content: adlar.join(' ') }, injectTo: 'head' as const }]
            : [];
        }
      }
    }
  ],
  build: { chunkSizeWarningLimit: 800 }
});
