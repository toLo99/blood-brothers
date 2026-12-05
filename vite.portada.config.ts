import { defineConfig } from 'vite';

// Portada pública del juego (npm run sitio). Se genera en sitio/ y el juego va en sitio/jugar/.
export default defineConfig({
  root: 'portada',
  base: './',
  build: { outDir: '../sitio', emptyOutDir: true, target: 'es2020', assetsInlineLimit: 0 },
});
