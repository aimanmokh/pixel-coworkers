import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { readConfig, validateConfig } from '../src/core/configs';
import { MAIN_SHELL } from '../src/core/floors/main';
import { buildingOf, defaultLayout, isOutdatedLayout, layoutNotice, readLayout, validateLayout } from '../src/core/layout-file';
import '../src/core/layout-register';
import { ConfigStore } from '../src/server/config-api';
import { importLayoutText } from '../src/web/layout-io';
import { TINY_PIECES, TINY_SHELL } from './helpers/tiny-office';

/** A layout saved by an older version of Pixel Coworkers: version 1, made for the building before the rotation. */
const OLD = { version: 1, furniture: [{ kind: 'desk', x: 3, y: 4 }, { kind: 'plant', x: 39, y: 27 }], floors: {} };

describe('layout documents name the building they were made for', () => {
  it('saves new layouts as version 2 for the current building', () => {
    expect(defaultLayout()).toMatchObject({ version: 2, building: buildingOf(MAIN_SHELL) });
    expect(buildingOf(MAIN_SHELL)).not.toBe(buildingOf(TINY_SHELL));
  });

  it('reads a layout for this building as it is', () => {
    expect(readLayout(defaultLayout())).toEqual(defaultLayout());
    const tiny = { version: 2, building: buildingOf(TINY_SHELL), furniture: TINY_PIECES, floors: {} };
    expect(readLayout(tiny, TINY_SHELL)).toEqual(tiny);
  });

  it('flags a version 1 layout (the old grid) as outdated instead of using it', () => {
    const read = readLayout(OLD);
    expect(isOutdatedLayout(read)).toBe(true);
    expect(validateLayout(OLD)).toBeNull();
  });

  it('flags a layout made for another building as outdated, even when its pieces would fit', () => {
    const other = { ...defaultLayout(), building: 'somewhere-else' };
    expect(isOutdatedLayout(readLayout(other))).toBe(true);
    expect(validateLayout(other)).toBeNull();
  });

  it('ignores documents that are not layouts at all', () => {
    for (const bad of [null, 3, 'x', {}, { version: 1 }, { version: 3, furniture: [] }, { version: 2, furniture: [] }]) {
      expect(readLayout(bad), JSON.stringify(bad)).toBeNull();
    }
  });

  it('explains the fallback in a notice, and says nothing for a current layout', () => {
    expect(layoutNotice(readLayout(OLD))).toMatch(/older building/i);
    expect(layoutNotice(defaultLayout())).toBeNull();
    expect(layoutNotice(null)).toBeNull();
  });

  it('never accepts the outdated marker as something to save', () => {
    expect(validateConfig('layout', readLayout(OLD))).toBeNull();
    expect(isOutdatedLayout(readConfig('layout', OLD))).toBe(true);
  });

  it('refuses to import an old layout file, saying why', () => {
    const got = importLayoutText(JSON.stringify(OLD));
    expect(got.ok).toBe(false);
    if (!got.ok) expect(got.error).toMatch(/older building/i);
  });
});

describe('a saved layout.json from before the rotation', () => {
  let dir = '';
  afterEach(async () => {
    if (dir) await rm(dir, { recursive: true, force: true });
  });

  it('loads as the outdated marker, so the page can fall back and say so', async () => {
    dir = await mkdtemp(join(tmpdir(), 'bullpen-layout-'));
    await writeFile(join(dir, 'layout.json'), JSON.stringify(OLD));
    const store = new ConfigStore(dir);
    expect(isOutdatedLayout(await store.load('layout'))).toBe(true);
    expect((await store.loadAll()).layout).toEqual(readLayout(OLD));
  });
});
