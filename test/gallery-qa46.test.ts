import { describe, expect, it } from 'vitest';
import { TEMPLATES } from '../src/core/templates';
import { galleryMove } from '../src/web/editor-ui/gallery';
import { thumbScale } from '../src/web/editor-ui/plan-thumb';

describe('QA-46: the template gallery', () => {
  it('draws every thumbnail at one scale, so a bigger building looks bigger', () => {
    const docs = TEMPLATES.map((t) => t.doc());
    const shared = thumbScale(docs, 168, 104);
    for (const d of docs) expect(thumbScale([d], 168, 104)).toBeGreaterThanOrEqual(shared);
    // the largest building sets it: it still fits the card
    expect(shared).toBe(Math.min(...docs.map((d) => thumbScale([d], 168, 104))));
    expect(shared).toBeGreaterThanOrEqual(1);
  });

  it('moves down a row with ArrowDown and up a row with ArrowUp, along the row with left and right', () => {
    // 5 cards, 3 to a row
    expect(galleryMove(0, 5, 3, 'ArrowDown')).toBe(3);
    expect(galleryMove(4, 5, 3, 'ArrowUp')).toBe(1);
    expect(galleryMove(0, 5, 3, 'ArrowRight')).toBe(1);
    expect(galleryMove(2, 5, 3, 'ArrowDown')).toBe(4);
  });

  it('stays put at the top row instead of leaving the grid', () => {
    expect(galleryMove(1, 5, 3, 'ArrowUp')).toBe(1);
    expect(galleryMove(0, 5, 3, 'Enter')).toBeNull();
  });
});
