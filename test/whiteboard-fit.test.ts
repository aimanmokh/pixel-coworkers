import { describe, expect, it } from 'vitest';
import { fitBoard, MIN_BOARD_FONT } from '../src/web/whiteboard-fit';

/** A fake font: every character is 0.55 of the size wide. */
const measure = (text: string, size: number): number => text.length * size * 0.55;

describe('whiteboard writing fits the board', () => {
  it('keeps the largest size when every row already fits', () => {
    const fit = fitBoard(['Fix bug', 'Ship'], 200, 12, 10.5, measure);
    expect(fit.size).toBe(10.5);
    expect(fit.lines).toEqual([['Fix bug'], ['Ship']]);
  });

  it('shrinks every row to one shared size so the longest task shows in full', () => {
    const long = 'Brief 14 research agents';
    const fit = fitBoard([long, 'Collect their reports'], 120, 12, 10.5, measure);
    expect(fit.size).toBeLessThan(10.5);
    expect(fit.size).toBeGreaterThanOrEqual(MIN_BOARD_FONT);
    expect(fit.lines[0]).toEqual([long]);
    expect(measure(long, fit.size)).toBeLessThanOrEqual(120);
  });

  it('wraps onto two lines at the smallest readable size instead of cutting words', () => {
    const long = 'Merge every report into a shortlist';
    const fit = fitBoard([long], 90, 14, 10.5, measure);
    expect(fit.lines[0]!.length).toBe(2);
    expect(fit.lines[0]!.join(' ')).toBe(long);
    for (const line of fit.lines[0]!) expect(measure(line, fit.size)).toBeLessThanOrEqual(90);
  });

  it('only as a last resort ends a row with an ellipsis', () => {
    const huge = 'x'.repeat(200);
    const fit = fitBoard([huge], 60, 14, 10.5, measure);
    expect(fit.lines[0]!.at(-1)!.endsWith('…')).toBe(true);
  });
});
