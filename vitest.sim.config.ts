import { defineConfig } from 'vitest/config';

// Configuración aparte para la simulación de progresión (npm run sim): es lenta y no forma parte de los tests.
export default defineConfig({ test: { include: ['scripts/**/*.sim.ts'], testTimeout: 600_000 } });
