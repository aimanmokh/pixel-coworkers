import { defineConfig } from 'vite';

export default defineConfig({
  root: 'src/web',
  base: './',
  build: { outDir: '../../dist/web', emptyOutDir: true },
  server: {
    port: 5173,
    proxy: { '/ws': { target: 'ws://127.0.0.1:4317', ws: true } },
  },
  test: { root: '.', include: ['test/**/*.test.ts'] },
} as Parameters<typeof defineConfig>[0]);
