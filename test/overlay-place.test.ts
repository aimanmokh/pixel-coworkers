import { describe, expect, it } from 'vitest';
import { buildingHitTest, chipBox, coveredBelow, placeStamp, placeTermCard, toCanvasBoxes, typedExtent, withChipRoom } from '../src/web/overlay-place';
import type { Furniture } from '../src/core/office';

const VIEW = { width: 800, height: 600, margin: 12 };
const hit = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('the floor under someone is covered by furniture (PPL-10)', () => {
  const desk: Furniture = { kind: 'desk', rect: { x: 5, y: 6, w: 2, h: 1 } };
  const rug: Furniture = { kind: 'rug', rect: { x: 0, y: 0, w: 20, h: 20 } };

  it('is covered when a desk stands just in front of the feet', () => {
    expect(coveredBelow([desk], 5.5, 5.6)).toBe(true);
  });

  it('is clear with the desk behind them', () => {
    expect(coveredBelow([desk], 5.5, 7.5)).toBe(false);
  });

  it('counts a tall cabinet a step further out, but not a low desk', () => {
    const cabinet: Furniture = { kind: 'cabinet', rect: { x: 7, y: 6, w: 1, h: 2 } };
    const far: Furniture = { kind: 'desk', rect: { x: 7, y: 6, w: 1, h: 1 } };
    expect(coveredBelow([cabinet], 5.5, 5.5)).toBe(true);
    expect(coveredBelow([far], 5.5, 5.5)).toBe(false);
  });

  it('ignores flat things on the floor', () => {
    expect(coveredBelow([rug], 5.5, 5.5)).toBe(false);
  });
});

describe('diff stamps take their own spot (PPL-07, ENG-15)', () => {
  const size = { w: 40, h: 10 };

  it('sits centred above its anchor with room to rise', () => {
    const b = placeStamp([400, 300], size, 14, [], [], VIEW)!;
    expect(b.x).toBe(380);
    expect(b.y + b.h).toBeLessThanOrEqual(300);
    expect(b.h).toBe(24);
  });

  it('steps clear of tags, cards and heads', () => {
    const tag = { x: 370, y: 270, w: 60, h: 30 };
    const head = { x: 390, y: 230, w: 20, h: 20 };
    const b = placeStamp([400, 300], size, 14, [tag, head], [], VIEW)!;
    expect(hit(b, tag) || hit(b, head)).toBe(false);
  });

  it('prefers to keep off soft boxes (monitors) when it can', () => {
    const monitor = { x: 385, y: 276, w: 30, h: 24 };
    const b = placeStamp([400, 300], size, 14, [], [monitor], VIEW)!;
    expect(hit(b, monitor)).toBe(false);
  });

  it('gives up rather than cover something', () => {
    expect(placeStamp([400, 300], size, 14, [{ x: 0, y: 0, w: 800, h: 600 }], [], VIEW)).toBeNull();
  });
});

describe('the terminal pop-up sits over sky or lawn (BACK-04)', () => {
  // The "building" is the middle of the view.
  const building = (x: number, y: number): boolean => x > 250 && x < 550 && y > 150 && y < 450;
  const size = { w: 200, h: 80 };

  it('never covers the building when there is open ground', () => {
    const b = placeTermCard([400, 300], size, VIEW, building, []);
    for (const [x, y] of [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]] as const) expect(building(x, y)).toBe(false);
  });

  it('stays inside the view', () => {
    const b = placeTermCard([400, 300], size, VIEW, building, []);
    expect(b.x).toBeGreaterThanOrEqual(12);
    expect(b.y).toBeGreaterThanOrEqual(12);
    expect(b.x + b.w).toBeLessThanOrEqual(788);
    expect(b.y + b.h).toBeLessThanOrEqual(588);
  });

  it('keeps off other overlay boxes', () => {
    const first = placeTermCard([400, 300], size, VIEW, building, []);
    const second = placeTermCard([400, 300], size, VIEW, building, [first]);
    expect(hit(first, second)).toBe(false);
  });

  it('falls back to a spot in view when everything is building', () => {
    const b = placeTermCard([400, 300], size, VIEW, () => true, []);
    expect(b.x).toBeGreaterThanOrEqual(12);
    expect(b.y + b.h).toBeLessThanOrEqual(588);
  });
});

describe('a typing bubble grows with its text (PPL-06)', () => {
  const lines = ['Shortlist ready: referral', 'loops win, then SEO.'];

  it('shows only the rows started so far', () => {
    expect(typedExtent(lines, 5, 6).rows).toBe(1);
    expect(typedExtent(lines, 30, 6).rows).toBe(2);
  });

  it('widens in steps, never past the full line', () => {
    expect(typedExtent(lines, 5, 6).chars).toEqual([6]);
    expect(typedExtent(lines, 13, 6).chars).toEqual([18]);
    expect(typedExtent(lines, 26, 6).chars).toEqual([25, 6]);
  });

  it('is the whole text once typed', () => {
    expect(typedExtent(lines, 999, 6)).toEqual({ rows: 2, chars: [25, 20] });
  });
});

describe('the "+N" chip is part of its bubble (PPL-05)', () => {
  it('adds a whole chip of room above and the overhang to the right', () => {
    expect(withChipRoom({ w: 100, h: 40 }, { w: 20, h: 14 }, 2, 1)).toEqual({ w: 102, h: 53, top: 13 });
  });

  it('sits above the bubble corner, so it never covers the end of the text (1.0.1)', () => {
    const bubble = { x: 200, y: 100, w: 90, h: 16 };
    const pad = 3;
    const text = { x: bubble.x + pad, y: bubble.y + pad, w: bubble.w - 2 * pad, h: bubble.h - 2 * pad };
    const chip = chipBox(bubble, { w: 20, h: 14 }, 2, 1);
    expect(hit(chip, text)).toBe(false);
    expect(chip.y + chip.h).toBe(bubble.y + 1);
    expect(chip.x + chip.w).toBe(bubble.x + bubble.w + 2);
  });

  it('stays inside the room the layout reserved for it', () => {
    const size = { w: 90, h: 16 };
    const room = withChipRoom(size, { w: 20, h: 14 }, 2, 1);
    const box = { x: 50, y: 60, w: room.w, h: room.h };
    const chip = chipBox({ x: box.x, y: box.y + room.top, ...size }, { w: 20, h: 14 }, 2, 1);
    expect(chip.x >= box.x && chip.y >= box.y && chip.x + chip.w <= box.x + box.w && chip.y + chip.h <= box.y + box.h).toBe(true);
  });

  it('adds nothing without a chip', () => {
    expect(withChipRoom({ w: 100, h: 40 }, null, 2)).toEqual({ w: 100, h: 40, top: 0 });
  });
});

describe('over the building, and the page controls', () => {
  const diamond = [[400, 100], [700, 250], [400, 400], [100, 250]] as const;
  const over = buildingHitTest([diamond], 54);

  it('counts the floor and the walls rising from it', () => {
    expect(over(400, 250)).toBe(true);
    expect(over(400, 80)).toBe(true);
    expect(over(400, 30)).toBe(false);
    expect(over(750, 250)).toBe(false);
  });

  it('maps page rectangles onto the canvas', () => {
    const out = toCanvasBoxes([{ left: 20, top: 960, width: 70, height: 26 }, { left: 0, top: 0, width: 0, height: 0 }], { left: 0, top: 50, width: 1260 }, 2520);
    expect(out).toEqual([{ x: 40, y: 1820, w: 140, h: 52 }]);
  });
});
