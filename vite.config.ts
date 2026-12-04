import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: { target: 'es2020', assetsInlineLimit: 100000 },
  test: { include: ['tests/**/*.test.ts'] },
});
