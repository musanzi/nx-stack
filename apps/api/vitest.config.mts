import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'dotenv';
import { defineConfig } from 'vitest/config';

const envFile = join(import.meta.dirname, '../../.env');
const { AUTH_STORE_TEST_REDIS_URL = '' } = existsSync(envFile) ? parse(readFileSync(envFile)) : {};

export default defineConfig({
  root: import.meta.dirname,
  resolve: { tsconfigPaths: true },
  oxc: {
    decorator: { legacy: true, emitDecoratorMetadata: true }
  },
  test: {
    environment: 'node',
    env: { AUTH_STORE_TEST_REDIS_URL: process.env.AUTH_STORE_TEST_REDIS_URL ?? AUTH_STORE_TEST_REDIS_URL },
    include: ['src/**/*.spec.ts'],
    setupFiles: ['./test-setup.ts'],
    clearMocks: true,
    restoreMocks: true,
    unstubEnvs: true
  }
});
