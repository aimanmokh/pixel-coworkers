import { describe, expect, it } from 'vitest';
import { samplePackJson } from '../scripts/make-sample-pack';
import { PackLoader, listPacks, type PackFetcher, type SheetImage } from '../src/web/people/pack-loader';

const SHEET: SheetImage = { width: 24 * 8, height: 32 * 16 };

function fetcher(files: Record<string, unknown>, images: Record<string, SheetImage> = { '/api/packs/sample/people.png': SHEET }): PackFetcher<SheetImage> & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    json: async (path) => {
      calls.push(path);
      if (!(path in files)) throw new Error(`404 ${path}`);
      return files[path];
    },
    image: async (path) => {
      calls.push(path);
      const img = images[path];
      if (!img) throw new Error(`404 ${path}`);
      return img;
    },
  };
}

const PACK_FILES = { '/api/packs/sample/pack.json': samplePackJson(2) };

describe('listPacks', () => {
  it('keeps only well-formed entries', async () => {
    const f = fetcher({ '/api/packs': [{ id: 'sample', name: 'S', license: 'L' }, { id: '../x', name: 'bad', license: '' }, 'junk', { id: 'n', name: 3 }] });
    expect(await listPacks(f)).toEqual([{ id: 'sample', name: 'S', license: 'L' }]);
  });

  it('returns an empty list when the server answers with something else', async () => {
    expect(await listPacks(fetcher({ '/api/packs': { evil: true } }))).toEqual([]);
  });
});

describe('PackLoader', () => {
  it('loads the chosen pack with its sheets, scale and head height', async () => {
    const notices: (string | null)[] = [];
    const loader = new PackLoader(fetcher(PACK_FILES), (n) => notices.push(n));
    await loader.apply({ version: 1, pack: 'sample' });
    const pack = loader.active()!;
    expect(pack.id).toBe('sample');
    expect(pack.scale).toBe(1);
    expect(pack.sheets.get('people.png')).toBe(SHEET);
    expect(loader.headLift(30)).toBe(30);
    expect(notices.at(-1)).toBeNull();
  });

  it('applies the user’s scale override and moves the head height with it', async () => {
    const loader = new PackLoader(fetcher(PACK_FILES), () => undefined);
    await loader.apply({ version: 1, pack: 'sample', scale: 2 });
    expect(loader.active()!.scale).toBe(2);
    expect(loader.headLift(30)).toBe(61);
  });

  it('uses the built-in people when no pack is chosen', async () => {
    const f = fetcher(PACK_FILES);
    const loader = new PackLoader(f, () => undefined);
    await loader.apply({ version: 1, pack: null });
    expect(loader.active()).toBeNull();
    expect(loader.headLift(30)).toBe(30);
    await loader.apply(null);
    expect(f.calls).toEqual([]);
  });

  it('falls back to the built-in people with a notice when the pack is missing or broken', async () => {
    const notices: (string | null)[] = [];
    const loader = new PackLoader(fetcher({ '/api/packs/bad/pack.json': { name: 'x' } }), (n) => notices.push(n));
    await loader.apply({ version: 1, pack: 'sample' });
    expect(loader.active()).toBeNull();
    expect(notices.at(-1)).toMatch(/sample.*built-in/i);
    await loader.apply({ version: 1, pack: 'bad' });
    expect(loader.active()).toBeNull();
    expect(notices.at(-1)).toMatch(/bad/);
  });

  it('falls back when a sheet fails to load or is too small for idle and walk', async () => {
    const notices: (string | null)[] = [];
    const missing = new PackLoader(fetcher(PACK_FILES, {}), (n) => notices.push(n));
    await missing.apply({ version: 1, pack: 'sample' });
    expect(missing.active()).toBeNull();
    const tiny = new PackLoader(fetcher(PACK_FILES, { '/api/packs/sample/people.png': { width: 24, height: 32 } }), (n) => notices.push(n));
    await tiny.apply({ version: 1, pack: 'sample' });
    expect(tiny.active()).toBeNull();
    expect(notices.filter((n) => n !== null)).toHaveLength(2);
  });

  it('switching back to built-in drops the pack; a slower earlier load never wins', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((ok) => (release = ok));
    const base = fetcher(PACK_FILES);
    const slow: PackFetcher<SheetImage> = { json: async (p) => (await gate, base.json(p)), image: base.image };
    const loader = new PackLoader(slow, () => undefined);
    const first = loader.apply({ version: 1, pack: 'sample' });
    await loader.apply({ version: 1, pack: null });
    release();
    await first;
    expect(loader.active()).toBeNull();
  });

  it('never asks for a pack whose name could walk a path', async () => {
    const f = fetcher(PACK_FILES);
    const loader = new PackLoader(f, () => undefined);
    await loader.apply({ version: 1, pack: '../../etc' } as never);
    expect(f.calls).toEqual([]);
    expect(loader.active()).toBeNull();
  });
});
