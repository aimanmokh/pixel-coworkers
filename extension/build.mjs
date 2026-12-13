import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { processReadme } from './readme.mjs';

const here = (path) => new URL(path, import.meta.url);

const web = here('../dist/web');
if (!existsSync(web)) {
  console.error('Build the UI first: run `npm run build` in the project root.');
  process.exit(1);
}
rmSync(here('./web'), { recursive: true, force: true });
cpSync(web, here('./web'), { recursive: true, filter: (src) => !src.endsWith('.gitkeep') });
cpSync(here('../fixtures/demo.jsonl'), here('./web/demo.jsonl'));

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

/**
 * `.stage/` holds exactly what ships, with the README rewritten for the marketplaces (readme.mjs):
 * images inlined by default, or BULLPEN_IMAGE_BASE=https://... to link them instead.
 * `npm run package` runs vsce inside it.
 */
function stage() {
  const out = here('./.stage/');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out);
  for (const item of ['package.json', 'LICENSE', 'icon.png', '.vscodeignore', 'dist', 'web']) cpSync(here(`./${item}`), new URL(item, out), { recursive: true });
  if (existsSync(here('../CHANGELOG.md'))) cpSync(here('../CHANGELOG.md'), new URL('CHANGELOG.md', out));
  writeFileSync(new URL('ThirdPartyNotices.txt', out), thirdPartyNotices());
  const repo = JSON.parse(readFileSync(here('./package.json'), 'utf8')).repository.url.replace(/\.git$/, '');
  const { text, inlined } = processReadme(readFileSync(here('./README.md'), 'utf8'), {
    readFile: (path) => readFileSync(here(`./${path}`)),
    linkBase: `${repo}/blob/HEAD/extension/`,
    imageBase: process.env.BULLPEN_IMAGE_BASE || undefined,
  });
  writeFileSync(new URL('README.md', out), text);
  console.log(`Staged the package in extension/.stage (README images inlined: ${inlined.length}).`);
}

/** The only third-party code in the package is `ws`, bundled into dist/extension.js. */
function thirdPartyNotices() {
  const ws = here('../node_modules/ws/');
  const { version } = JSON.parse(readFileSync(new URL('package.json', ws), 'utf8'));
  return [
    'Bullpen bundles the following third-party software in dist/extension.js.',
    '',
    `ws ${version} (https://github.com/websockets/ws), MIT License:`,
    '',
    readFileSync(new URL('LICENSE', ws), 'utf8').trim(),
    '',
  ].join('\n');
}

if (process.argv.includes('--stage')) stage();
