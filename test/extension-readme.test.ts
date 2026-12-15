import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkReadme, githubUrls, listingReadme, processReadme, stageReadme } from '../extension/readme.mjs';

const PNG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const BASE = 'https://x.example/';
const LINKS = 'https://github.com/aimanmokh/pixel-coworkers/blob/HEAD/extension';
const files: Record<string, Buffer> = { 'media/office.png': PNG, 'media/shot.jpg': Buffer.from('jpg') };
const readFile = (path: string): Buffer => {
  const file = files[path];
  if (!file) throw new Error(`missing ${path}`);
  return file;
};

describe('the packaged README', () => {
  it('inlines relative images as data URIs only when asked to', () => {
    const { text, inlined } = processReadme('![The office](media/office.png "Pixel Coworkers")\n<img src="./media/shot.jpg" width="600">', { readFile, linkBase: LINKS, inline: true });
    expect(text).toContain(`<img src="data:image/png;base64,${PNG.toString('base64')}" alt="The office" title="Pixel Coworkers">`);
    expect(text).toContain(`<img src="data:image/jpeg;base64,${Buffer.from('jpg').toString('base64')}" width="600">`);
    expect([...inlined].sort()).toEqual(['media/office.png', 'media/shot.jpg']);
  });

  it('points images at an https base instead when one is given', () => {
    const { text, inlined } = processReadme('![x](media/office.png)', { readFile, linkBase: LINKS, imageBase: 'https://raw.githubusercontent.com/aimanmokh/pixel-coworkers/v1.0.0/extension' });
    expect(text).toBe('<img src="https://raw.githubusercontent.com/aimanmokh/pixel-coworkers/v1.0.0/extension/media/office.png" alt="x">');
    expect(inlined).toEqual([]);
  });

  it('needs an image base or an explicit inline opt-in', () => {
    expect(() => processReadme('![x](media/office.png)', { readFile, linkBase: LINKS })).toThrow(/imageBase/);
  });

  it('still checks that linked images exist, and reports their sizes', () => {
    const opts = { readFile, linkBase: LINKS, imageBase: 'https://x.example/' };
    expect(processReadme('![x](media/office.png)', opts).images).toEqual([{ path: 'media/office.png', bytes: PNG.length }]);
    expect(() => processReadme('![x](media/missing.png)', opts)).toThrow(/missing/);
  });

  it('makes relative links absolute and leaves absolute links and anchors alone', () => {
    const md = '[log](CHANGELOG.md) [site](https://example.com) [top](#use) [mail](mailto:a@b.c)';
    expect(processReadme(md, { readFile, linkBase: LINKS, imageBase: BASE }).text).toBe(
      `[log](${LINKS}/CHANGELOG.md) [site](https://example.com) [top](#use) [mail](mailto:a@b.c)`,
    );
  });

  it('keeps https images and refuses http, SVG, other types and paths outside the folder', () => {
    expect(processReadme('![b](https://img.example/b.png)', { readFile, linkBase: LINKS, imageBase: BASE }).text).toBe('<img src="https://img.example/b.png" alt="b">');
    expect(() => processReadme('![b](http://img.example/b.png)', { readFile, linkBase: LINKS, imageBase: BASE })).toThrow(/https/);
    expect(() => processReadme('![b](https://img.example/b.svg)', { readFile, linkBase: LINKS, imageBase: BASE })).toThrow(/SVG/);
    expect(() => processReadme('![b](media/b.svg)', { readFile, linkBase: LINKS, imageBase: BASE })).toThrow(/PNG/);
    expect(() => processReadme('![b](../docs/screenshot.png)', { readFile, linkBase: LINKS, imageBase: BASE })).toThrow(/outside/);
    expect(() => processReadme('![b](media/missing.png)', { readFile, linkBase: LINKS, imageBase: BASE })).toThrow(/missing/);
  });

  it('escapes alt text so it cannot break out of the attribute', () => {
    expect(processReadme('![a "quoted" <b>](media/office.png)', { readFile, linkBase: LINKS, imageBase: 'https://x.example/' }).text).toBe(
      '<img src="https://x.example/media/office.png" alt="a &quot;quoted&quot; &lt;b>">',
    );
  });
});

describe('the packaged README size guard', () => {
  const limits = { readmeBytes: 1000, dataUriBytes: 100 };
  it('passes a small README with a tiny data URI', () => {
    expect(() => checkReadme(`<img src="data:image/png;base64,${'A'.repeat(40)}">`, limits)).not.toThrow();
  });
  it('fails a README over the size limit', () => {
    expect(() => checkReadme('x'.repeat(1001), limits)).toThrow(/over the 1 KB limit/);
  });
  it('fails a data-URI image over the small limit', () => {
    expect(() => checkReadme(`<img src="data:image/gif;base64,${'A'.repeat(200)}">`, limits)).toThrow(/data-URI image/);
  });
  it('defaults to 200 KB for the README', () => {
    expect(() => checkReadme('x'.repeat(199 * 1024))).not.toThrow();
    expect(() => checkReadme('x'.repeat(201 * 1024))).toThrow(/200 KB/);
  });
});

describe('the GitHub image and link bases', () => {
  const repository = { type: 'git', url: 'https://github.com/aimanmokh/pixel-coworkers.git', directory: 'extension' };
  it('points images at raw files and links at blobs, inside the extension folder', () => {
    expect(githubUrls(repository, 'main')).toEqual({
      imageBase: 'https://raw.githubusercontent.com/aimanmokh/pixel-coworkers/main/extension/',
      linkBase: 'https://github.com/aimanmokh/pixel-coworkers/blob/main/extension/',
    });
    expect(githubUrls({ url: 'https://github.com/o/r' }, 'v1.0.0').imageBase).toBe('https://raw.githubusercontent.com/o/r/v1.0.0/');
  });
  it('takes the shipped extension to the public pixel-coworkers repository', () => {
    const pkg = JSON.parse(readFileSync(new URL('../extension/package.json', import.meta.url), 'utf8')) as { repository: { url: string; directory?: string } };
    expect(githubUrls(pkg.repository, 'v1.0.0').imageBase).toBe('https://raw.githubusercontent.com/aimanmokh/pixel-coworkers/v1.0.0/extension/');
  });
  it('refuses non-GitHub repositories and unsafe refs', () => {
    expect(() => githubUrls({ url: 'https://gitlab.com/o/r.git' }, 'main')).toThrow(/github/);
    expect(() => githubUrls(repository, '../x')).toThrow(/ref/);
    expect(() => githubUrls(repository, 'a b')).toThrow(/ref/);
  });
});

describe('the listing README, generated from the root README', () => {
  it('moves extension/media images to media/ and changes nothing else', () => {
    const md = '![a](extension/media/hero.gif) <img src="extension/media/dog.png"> [docs](https://github.com/o/r/blob/main/docs/x.md) [top](#use) extension/media/ in prose';
    expect(listingReadme(md)).toBe('![a](media/hero.gif) <img src="media/dog.png"> [docs](https://github.com/o/r/blob/main/docs/x.md) [top](#use) extension/media/ in prose');
  });

  it('refuses relative links and images outside extension/media, which would differ between GitHub and the listing', () => {
    expect(() => listingReadme('[docs](docs/EDITOR.md)')).toThrow(/absolute/);
    expect(() => listingReadme('[licence](LICENSE)')).toThrow(/absolute/);
    expect(() => listingReadme('![x](docs/screenshot.jpg)')).toThrow(/extension\/media/);
  });
});

describe('the real root README as the listing', () => {
  const root = readFileSync(new URL('../README.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  const extension = new URL('../extension/', import.meta.url);
  const IMAGES = 'https://raw.githubusercontent.com/aimanmokh/pixel-coworkers/v1.0.0/extension/';
  const MARKETPLACE = 'https://marketplace.visualstudio.com/items?itemName=aimanmokh.pixel-coworkers';
  const OPEN_VSX = 'https://open-vsx.org/extension/aimanmokh/pixel-coworkers';
  /** Badge hosts in use; both are on vsce's list of trusted SVG sources (TrustedSVGSources). */
  const BADGE = /^https:\/\/(?:img\.shields\.io|flat\.badgen\.net)\//;
  const opts = {
    readFile: (path: string): Buffer => readFileSync(new URL(path, extension)),
    linkBase: 'https://github.com/aimanmokh/pixel-coworkers/blob/v1.0.0/extension/',
    imageBase: IMAGES,
  };

  it('has no hand-written extension/README.md that could drift from it', () => {
    expect(existsSync(new URL('README.md', extension))).toBe(false);
  });

  it('differs from the listing input only in the image paths', () => {
    const listing = listingReadme(root).split('\n');
    const lines = root.split('\n');
    expect(listing).toHaveLength(lines.length);
    lines.forEach((line, i) => expect(listing[i]).toBe(line.replaceAll('](extension/media/', '](media/')));
  });

  it('stages with every media file linked over https and no relative links left', () => {
    const { text, images, inlined } = stageReadme(root, opts);
    expect(() => checkReadme(text)).not.toThrow();
    expect(inlined).toEqual([]);
    expect(text).not.toMatch(/data:image/);
    const media = readdirSync(new URL('media/', extension)).sort();
    expect([...new Set(images.map((i) => i.path))].sort()).toEqual(media.map((f) => `media/${f}`));
    const sources = [...text.matchAll(/<img src="([^"]+)"/g)].map((m) => m[1] ?? '');
    for (const src of sources.filter((s) => !BADGE.test(s))) expect(src.startsWith(`${IMAGES}media/`)).toBe(true);
    for (const [, link] of text.matchAll(/(?<!!)\[[^\]]*\]\(([^)\s]+)\)/g)) expect(link).toMatch(/^(https:\/\/|#)/);
  });

  it('shows four badges from trusted hosts under the title, each linked', () => {
    const row = root.split('\n').slice(1, 8).filter((line) => line.startsWith('[!['));
    const badges = row.map((line) => /^\[!\[[^\]]+\]\(([^)\s]+)\)\]\(([^)\s]+)\)$/.exec(line));
    for (const badge of badges) expect(badge?.[1]).toMatch(BADGE);
    expect(badges.map((b) => b?.[2])).toEqual([MARKETPLACE, OPEN_VSX, OPEN_VSX, 'https://github.com/aimanmokh/pixel-coworkers/blob/main/LICENSE']);
  });

  it('sends readers to both stores in the Quick start', () => {
    const quickStart = root.slice(root.indexOf('## Quick start'), root.indexOf('### In the browser (CLI)'));
    expect(quickStart).toContain(MARKETPLACE);
    expect(quickStart).toContain(OPEN_VSX);
  });

  it('keeps the product name, the Open VSX install and the not-affiliated note', () => {
    expect(root.startsWith('# Pixel Coworkers\n')).toBe(true);
    expect(root).toContain('https://open-vsx.org/extension/aimanmokh/pixel-coworkers');
    expect(root).toMatch(/not made by or affiliated with Anthropic/);
  });
});
