import { randomBytes } from 'node:crypto';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: {
      JWT_SECRET: randomBytes(48).toString('hex'),
      CSRF_SECRET: randomBytes(48).toString('hex'),
      FILES_INTERNAL_SECRET: randomBytes(48).toString('hex'),
      COOKIE_SECURE: 'false',
      ALLOWED_ORIGINS: 'http://localhost',
      TRUST_PROXY: 'false',
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgresql://invalid:invalid@127.0.0.1:1/meaugo_test',
    },
    testTimeout: 30_000,
    hookTimeout: 30_000,
    coverage: {
      provider: 'v8',
      include: ['src/dominio/**/*.ts', 'src/aplicacion/casos-uso/**/*.ts'],
      reporter: ['text', 'json-summary', 'html'],
    },
  },
});
