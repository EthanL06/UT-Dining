import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

process.env.TZ = process.env.TEST_TZ ?? 'America/Chicago';

export default defineConfig({
  resolve: {
    alias: { '~': fileURLToPath(new URL('.', import.meta.url)) },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          isolate: false,
          include: ['**/*.test.ts'],
          exclude: [
            'node_modules/**',
            'e2e/**',
            'ios/**',
            'android/**',
            'services/database/sync*.test.ts',
          ],
        },
      },
      {
        extends: true,
        test: {
          name: 'sync',
          isolate: true,
          include: ['services/database/sync*.test.ts'],
        },
      },
    ],
  },
});
