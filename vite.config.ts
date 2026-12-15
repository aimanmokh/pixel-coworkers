import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

/** Recordings dropped into src/web/public/audio/ (docs/SOUND.md); the page asks for these files only. */
const AUDIO_DIR = fileURLToPath(new URL('./src/web/public/audio', import.meta.url));
const AUDIO_FILE = /^[a-z0-9-]+\.(opus|ogg|webm|m4a|mp3|wav)$/i;

function audioFiles(): Plugin {
  const id = 'virtual:bullpen-audio';
  return {
    name: 'bullpen-audio-files',
    resolveId: (source) => (source === id ? `\0${id}` : null),
    load(source) {
      if (source !== `\0${id}`) return null;
      const files = existsSync(AUDIO_DIR) ? readdirSync(AUDIO_DIR).filter((f) => AUDIO_FILE.test(f)).sort() : [];
      return `export default ${JSON.stringify(files)};`;
    },
  };
}

export default defineConfig({
  root: 'src/web',
  base: './',
  plugins: [audioFiles()],
  build: { outDir: '../../dist/web', emptyOutDir: true },
  server: {
    port: 5173,
    proxy: { '/ws': { target: 'ws://127.0.0.1:4317', ws: true } },
  },
  test: { root: '.', include: ['test/**/*.test.ts'], testTimeout: 30_000 },
} as Parameters<typeof defineConfig>[0]);
