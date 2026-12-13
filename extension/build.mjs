import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { README_LIMITS, checkReadme, githubUrls, stageReadme } from './readme.mjs';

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
 * `.stage/` holds exactly what ships, with the README rewritten for the marketplaces (readme.mjs).
 * There is no hand-written extension/README.md: the listing is generated from the repository's root
 * README.md (`stageReadme`: extension/media/ becomes media/, then the steps below), so the two cannot drift.
 * README images are linked over https, never shipped: by default to the raw files on GitHub at
 * package.json `repository` (url + directory) and BULLPEN_IMAGE_REF (default `main`), so
 * media/hero.gif becomes https://raw.githubusercontent.com/<owner>/<repo>/<ref>/extension/media/hero.gif.
 * BULLPEN_IMAGE_BASE=https://... overrides the image folder; BULLPEN_INLINE_IMAGES=1 embeds them as
 * data URIs instead (tiny images only: checkReadme fails the build otherwise).
 * `npm run package` runs vsce inside it.
 */
function stage() {
  const out = here('./.stage/');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out);
  for (const item of ['package.json', 'LICENSE', 'icon.png', '.vscodeignore', 'dist', 'web']) cpSync(here(`./${item}`), new URL(item, out), { recursive: true });
  if (existsSync(here('../CHANGELOG.md'))) cpSync(here('../CHANGELOG.md'), new URL('CHANGELOG.md', out));
  writeFileSync(new URL('ThirdPartyNotices.txt', out), thirdPartyNotices());
  const opts = readmeOptions();
  const { text, inlined, images } = stageReadme(readFileSync(here('../README.md'), 'utf8'), opts);
  checkReadme(text);
  writeFileSync(new URL('README.md', out), text);
  warnOnLargeMedia();
  const where = opts.inline ? `inlined: ${inlined.length}` : `${images.length} linked at ${opts.imageBase}`;
  console.log(`Staged the package in extension/.stage (README ${Math.round(Buffer.byteLength(text) / 1024)} KB; images ${where}).`);
}

function readmeOptions() {
  const { repository } = JSON.parse(readFileSync(here('./package.json'), 'utf8'));
  const { imageBase, linkBase } = githubUrls(repository, process.env.BULLPEN_IMAGE_REF || 'main');
  const readFile = (path) => readFileSync(here(`./${path}`));
  if (process.env.BULLPEN_INLINE_IMAGES === '1') return { readFile, linkBase, inline: true };
  return { readFile, linkBase, imageBase: process.env.BULLPEN_IMAGE_BASE || imageBase };
}

/** media/ is not shipped (see .vscodeignore), but every README view downloads it: keep it light. */
function warnOnLargeMedia() {
  const dir = here('./media/');
  if (!existsSync(dir)) return;
  const files = readdirSync(dir).map((name) => ({ name, bytes: statSync(new URL(name, dir)).size }));
  const total = files.reduce((sum, f) => sum + f.bytes, 0);
  if (total <= README_LIMITS.mediaWarnBytes) return;
  const mb = (n) => `${(n / 1024 / 1024).toFixed(1)} MB`;
  const biggest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 3).map((f) => `${f.name} ${mb(f.bytes)}`).join(', ');
  console.warn(`Warning: extension/media totals ${mb(total)} (over ${mb(README_LIMITS.mediaWarnBytes)}); README readers download it. Largest: ${biggest}.`);
}

/** The only third-party code in the package is `ws`, bundled into dist/extension.js. */
function thirdPartyNotices() {
  const ws = here('../node_modules/ws/');
  const { version } = JSON.parse(readFileSync(new URL('package.json', ws), 'utf8'));
  return [
    'Pixel Coworkers bundles the following third-party software in dist/extension.js.',
    '',
    `ws ${version} (https://github.com/websockets/ws), MIT License:`,
    '',
    readFileSync(new URL('LICENSE', ws), 'utf8').trim(),
    '',
  ].join('\n');
}

if (process.argv.includes('--stage')) stage();
