import { describe, expect, it } from 'vitest';
import { processReadme } from '../extension/readme.mjs';

const PNG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const LINKS = 'https://github.com/aimanmokh/bullpen/blob/HEAD/extension';
const files: Record<string, Buffer> = { 'media/office.png': PNG, 'media/shot.jpg': Buffer.from('jpg') };
const readFile = (path: string): Buffer => {
  const file = files[path];
  if (!file) throw new Error(`missing ${path}`);
  return file;
};

describe('the packaged README', () => {
  it('inlines relative images as data URIs so they render before the repository is public', () => {
    const { text, inlined } = processReadme('![The office](media/office.png "Bullpen")\n<img src="./media/shot.jpg" width="600">', { readFile, linkBase: LINKS });
    expect(text).toContain(`<img src="data:image/png;base64,${PNG.toString('base64')}" alt="The office" title="Bullpen">`);
    expect(text).toContain(`<img src="data:image/jpeg;base64,${Buffer.from('jpg').toString('base64')}" width="600">`);
    expect([...inlined].sort()).toEqual(['media/office.png', 'media/shot.jpg']);
  });

  it('points images at an https base instead when one is given', () => {
    const { text, inlined } = processReadme('![x](media/office.png)', { readFile, linkBase: LINKS, imageBase: 'https://raw.githubusercontent.com/aimanmokh/bullpen/v0.9.0/extension' });
    expect(text).toBe('<img src="https://raw.githubusercontent.com/aimanmokh/bullpen/v0.9.0/extension/media/office.png" alt="x">');
    expect(inlined).toEqual([]);
  });

  it('makes relative links absolute and leaves absolute links and anchors alone', () => {
    const md = '[log](CHANGELOG.md) [site](https://example.com) [top](#use) [mail](mailto:a@b.c)';
    expect(processReadme(md, { readFile, linkBase: LINKS }).text).toBe(
      `[log](${LINKS}/CHANGELOG.md) [site](https://example.com) [top](#use) [mail](mailto:a@b.c)`,
    );
  });

  it('keeps https images and refuses http, SVG, other types and paths outside the folder', () => {
    expect(processReadme('![b](https://img.example/b.png)', { readFile, linkBase: LINKS }).text).toBe('<img src="https://img.example/b.png" alt="b">');
    expect(() => processReadme('![b](http://img.example/b.png)', { readFile, linkBase: LINKS })).toThrow(/https/);
    expect(() => processReadme('![b](https://img.example/b.svg)', { readFile, linkBase: LINKS })).toThrow(/SVG/);
    expect(() => processReadme('![b](media/b.svg)', { readFile, linkBase: LINKS })).toThrow(/PNG/);
    expect(() => processReadme('![b](../docs/screenshot.png)', { readFile, linkBase: LINKS })).toThrow(/outside/);
    expect(() => processReadme('![b](media/missing.png)', { readFile, linkBase: LINKS })).toThrow(/missing/);
  });

  it('escapes alt text so it cannot break out of the attribute', () => {
    expect(processReadme('![a "quoted" <b>](media/office.png)', { readFile, linkBase: LINKS, imageBase: 'https://x.example/' }).text).toBe(
      '<img src="https://x.example/media/office.png" alt="a &quot;quoted&quot; &lt;b>">',
    );
  });
});
