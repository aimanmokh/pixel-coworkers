import { describe, expect, it } from 'vitest';
import { defaultLayout } from '../src/core/layout-file';
import { importLayoutText, layoutJson } from '../src/web/layout-io';

describe('importing and exporting layouts', () => {
  it('reads back what it exports', () => {
    expect(importLayoutText(layoutJson(defaultLayout()))).toEqual({ ok: true, layout: defaultLayout() });
  });

  it('explains what is wrong with a bad import', () => {
    expect(importLayoutText('{nope')).toMatchObject({ ok: false, error: expect.stringMatching(/JSON/) });
    expect(importLayoutText('{"version":2,"furniture":[]}')).toMatchObject({ ok: false, error: expect.stringMatching(/layout/) });
    expect(importLayoutText(' '.repeat(70_000))).toMatchObject({ ok: false, error: expect.stringMatching(/too big/) });
  });

  it('loads a layout that still has problems, so it can be fixed in the editor', () => {
    const noDesks = { ...defaultLayout(), furniture: defaultLayout().furniture.filter((p) => p.kind !== 'desk') };
    expect(importLayoutText(JSON.stringify(noDesks)).ok).toBe(true);
  });
});
