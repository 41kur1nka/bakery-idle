import { defineConfig } from 'vite';

export default defineConfig({
  // Относительные пути обязательны: Яндекс раздаёт игру из подпапки
  base: './',
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 2000,
  },
});
