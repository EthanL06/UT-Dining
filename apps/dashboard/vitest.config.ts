import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

process.env.TZ = process.env.TEST_TZ ?? 'America/Chicago';

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('.', import.meta.url)) },
  },
  test: {
    isolate: false,
    include: ['**/*.test.ts'],
    exclude: ['node_modules/**', '.next/**'],
  },
});
