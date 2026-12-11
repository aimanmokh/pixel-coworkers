import { describe, expect, it } from 'vitest';
import { pageMs, paginate, readingMs, wrapAll } from '../src/core/text';

describe('wrapAll', () => {
  it('wraps to a width and keeps paragraph breaks', () => {
    expect(wrapAll('one two three four\n\nfive', 9)).toEqual(['one two', 'three', 'four', '', 'five']);
  });

  it('breaks words longer than the width', () => {
    expect(wrapAll('abcdefghij', 4)).toEqual(['abcd', 'efgh', 'ij']);
  });
});

describe('paginate', () => {
  it('splits a long reply into pages of N lines', () => {
    const text = Array.from({ length: 20 }, (_, i) => `line${i}`).join('\n');
    const pages = paginate(text, 42, 7);
    expect(pages.map((p) => p.length)).toEqual([7, 7, 6]);
  });

  it('drops blank lines at the start of a page', () => {
    const pages = paginate('a\nb\n\nc', 42, 2);
    expect(pages).toEqual([['a', 'b'], ['c']]);
  });
});

describe('reading time', () => {
  it('gives each page time to type and to be read', () => {
    expect(pageMs(['short'])).toBeGreaterThanOrEqual(3000);
    const full = Array.from({ length: 7 }, () => 'x'.repeat(40));
    expect(pageMs(full)).toBeGreaterThan(8000);
  });

  it('adds up across pages, so a long reply is held long enough to read', () => {
    const long = 'word '.repeat(600);
    expect(readingMs(long)).toBeGreaterThan(60_000);
    expect(readingMs('Done.')).toBeLessThan(5000);
  });
});
