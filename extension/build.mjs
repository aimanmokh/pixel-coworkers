import { build } from 'esbuild';
import { cpSync, existsSync, rmSync } from 'node:fs';

const web = new URL('../dist/web', import.meta.url);
if (!existsSync(web)) {
  console.error('Build the UI first: run `npm run build` in the project root.');
  process.exit(1);
}
rmSync(new URL('./web', import.meta.url), { recursive: true, force: true });
cpSync(web, new URL('./web', import.meta.url), { recursive: true });
cpSync(new URL('../fixtures/demo.jsonl', import.meta.url), new URL('./web/demo.jsonl', import.meta.url));

await build({
  entryPoints: ['src/extension.ts'],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node20',
  outfile: 'dist/extension.js',
  external: ['vscode', 'bufferutil', 'utf-8-validate'],
  minify: true,
  sourcemap: false,
});
