import { describe, expect, it } from 'vitest';
import { fitWithin, type Insets } from '../src/web/camera';
import type { Cover } from '../src/web/stage-cover';
import { coverOf } from '../src/web/stage-cover';

const STAGE = { left: 0, top: 50, right: 1100, bottom: 900 };

describe('stage cover: what a page overlay hides of the stage', () => {
  it('is nothing when the overlay misses the stage', () => {
    expect(coverOf(STAGE, { left: 1110, top: 60, right: 1400, bottom: 800 })).toBeNull();
    expect(coverOf(STAGE, { left: 0, top: 0, right: 1100, bottom: 40 })).toBeNull();
  });

  it('takes the side that leaves the most of the stage free', () => {
    expect(coverOf(STAGE, { left: 180, top: 560, right: 920, bottom: 880 })).toEqual({ top: 0, right: 0, bottom: 340, left: 0 });
    expect(coverOf(STAGE, { left: 0, top: 60, right: 300, bottom: 890 })).toEqual({ top: 0, right: 0, bottom: 0, left: 300 });
    expect(coverOf(STAGE, { left: 100, top: 40, right: 1000, bottom: 200 })).toEqual({ top: 150, right: 0, bottom: 0, left: 0 });
  });
});

describe('camera: fitting the office into the uncovered part', () => {
  const FIT = { x: 0, y: 0, w: 800, h: 400 };
  // the welcome's cover, as the visible stage hands it to the camera
  const coveredFit = (w: number, h: number, frame: typeof FIT, c: Cover | null) => fitWithin(w, h, c ? ({ l: c.left, t: c.top, r: c.right, b: c.bottom } satisfies Insets) : { l: 0, t: 0, r: 0, b: 0 }, frame);

  it('is the plain fit with no cover', () => {
    expect(coveredFit(1000, 600, FIT, null)).toEqual({ scale: 1.25, cx: 400, cy: 200 });
  });

  it('fits above a dialog at the bottom, centred in what is left', () => {
    const f = coveredFit(1000, 600, FIT, { top: 0, right: 0, bottom: 200, left: 0 });
    expect(f.scale).toBe(1);
    // the frame's centre lands in the middle of the free 1000 x 400 band
    expect(600 / 2 - (f.cy - FIT.h / 2) * f.scale).toBe(200);
    expect(f.cy).toBe(300);
    expect(f.cx).toBe(400);
  });

  it('shifts sideways for a dialog on the left', () => {
    const f = coveredFit(1000, 600, FIT, { top: 0, right: 0, bottom: 0, left: 200 });
    expect(f.scale).toBe(1);
    expect(f.cx).toBe(300);
    expect(f.cy).toBe(200);
  });

  it('ignores a cover that leaves almost nothing free', () => {
    expect(coveredFit(1000, 600, FIT, { top: 0, right: 0, bottom: 560, left: 0 })).toEqual({ scale: 1.25, cx: 400, cy: 200 });
  });
});
