/**
 * Wrapping, paging and reading-time maths shared by the Director (how long a
 * report takes to present) and the overlay (what each page shows).
 */

export const REPLY_WIDTH = 42;
export const REPLY_LINES = 7;

/** Typing speed for a page, then time for a person to actually read it. */
const TYPE_MS_PER_CHAR = 35;
const READ_MS_PER_WORD = 320;
const PAGE_MIN_MS = 3000;
const PAGE_PAUSE_MS = 1200;
const MAX_READING_MS = 6 * 60_000;

/** Every line of `text` wrapped to `width`, with paragraph breaks kept as empty lines. */
export function wrapAll(text: string, width: number): string[] {
  const out: string[] = [];
  for (const paragraph of text.replace(/\r/g, '').split('\n')) {
    if (paragraph.trim() === '') {
      if (out.length > 0 && out.at(-1) !== '') out.push('');
      continue;
    }
    let line = '';
    for (const word of paragraph.trim().split(/\s+/)) {
      for (const piece of chunks(word, width)) {
        const next = line ? `${line} ${piece}` : piece;
        if (next.length > width && line) {
          out.push(line);
          line = piece;
        } else {
          line = next;
        }
      }
    }
    if (line) out.push(line);
  }
  while (out.at(-1) === '') out.pop();
  return out;
}

function chunks(word: string, width: number): string[] {
  if (word.length <= width) return [word];
  const parts: string[] = [];
  for (let i = 0; i < word.length; i += width) parts.push(word.slice(i, i + width));
  return parts;
}

export function paginate(text: string, width = REPLY_WIDTH, lines = REPLY_LINES): string[][] {
  const pages: string[][] = [];
  let page: string[] = [];
  for (const line of wrapAll(text, width)) {
    if (page.length === 0 && line === '') continue;
    page.push(line);
    if (page.length === lines) {
      pages.push(page);
      page = [];
    }
  }
  if (page.some((l) => l !== '')) pages.push(page);
  return pages;
}

export function pageMs(page: readonly string[]): number {
  const chars = page.reduce((n, l) => n + l.length, 0);
  const words = page.join(' ').split(/\s+/).filter(Boolean).length;
  return Math.max(PAGE_MIN_MS, chars * TYPE_MS_PER_CHAR + words * READ_MS_PER_WORD + PAGE_PAUSE_MS);
}

/** How long it takes to present `text` page by page, typed out and given time to be read. */
export function readingMs(text: string): number {
  const total = paginate(text).reduce((ms, page) => ms + pageMs(page), 0);
  return Math.min(MAX_READING_MS, Math.max(PAGE_MIN_MS, total));
}

/**
 * How long to hold a bubble that shows all of `text` at once (bubbles no longer cut or page it):
 * typed out and read word by word like a page, never under `floor`, never over `cap` (a line said
 * mid-task should not hold the work up for minutes; the final reply may take longer).
 */
export function holdToRead(text: string, floor: number, cap = MAX_READING_MS): number {
  const words = text.split(/\s+/).filter(Boolean).length;
  const read = text.length * TYPE_MS_PER_CHAR + words * READ_MS_PER_WORD + PAGE_PAUSE_MS;
  return Math.min(cap, Math.max(floor, words > 0 ? read : 0));
}

/** Which page is showing `elapsed` ms into a presentation, and how far into that page. */
export function pageAt(pages: readonly (readonly string[])[], elapsed: number): { index: number; into: number } {
  let start = 0;
  for (let i = 0; i < pages.length; i++) {
    const ms = pageMs(pages[i]!);
    if (elapsed < start + ms || i === pages.length - 1) return { index: i, into: Math.max(0, elapsed - start) };
    start += ms;
  }
  return { index: 0, into: elapsed };
}
