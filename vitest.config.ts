import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: {
    alias: {
      '@neuroread/shared': fileURLToPath(new URL('./shared/src/index.ts', import.meta.url)),
    },
  },
  test: {
    include: [
      'shared/src/**/*.test.ts',
      'server/src/**/*.test.ts',
      'client/src/**/*.test.{ts,tsx}',
    ],
    environment: 'node',
    reporters: 'default',
    setupFiles: ['./server/src/test/env-setup.ts'],
    // Integration tests share one database, so they must not run concurrently.
    fileParallelism: false,
    testTimeout: 20_000,
    coverage: {
      provider: 'v8',
      include: ['shared/src/**', 'server/src/**'],
      exclude: ['**/*.test.ts'],
    },
  },
});
