import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // site bir alt klasörde de açılabilsin
  build: { chunkSizeWarningLimit: 800 }
});
