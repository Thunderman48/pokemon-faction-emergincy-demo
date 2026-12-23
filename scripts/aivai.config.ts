import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['scripts/aivai.test.ts'], disableConsoleIntercept: true } });
