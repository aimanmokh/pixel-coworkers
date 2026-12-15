import { describe, expect, it } from 'vitest';
import {
  clampCentre,
  easeTo,
  takingIn,
  followScale,
  FOLLOW_ZOOM,
  nextFollowZoom,
  DRAG_PX,
  fitScale,
  MAX_SCALE,
  MIN_SCALE,
  offsetOf,
  panBy,
  passedThreshold,
  toAuto,
  wheelFactor,
  zoomAbout,
  type Cam,
} from '../src/web/camera';

const STAGE = { w: 1000, h: 600 };
const CANVAS = { x: 0, y: 0, w: 1400, h: 800 };
const BUILDING = { x: 100, y: 100, w: 1200, h: 600 };
const cam = (over: Partial<Cam> = {}): Cam => ({ mode: 'auto', scale: 1, cx: 700, cy: 400, ...over });
/** Content point under stage pixel (px, py). */
const under = (c: Cam, px: number, py: number): [number, number] => {
  const { ox, oy } = offsetOf(c, STAGE.w, STAGE.h);
  return [(px - ox) / c.scale, (py - oy) / c.scale];
};

describe('fit framing', () => {
  it('fits the frame (building plus a tile of pavement) and allows fractional scales', () => {
    expect(fitScale(1000, 600, { x: 0, y: 0, w: 800, h: 400 })).toBe(1.25);
    expect(fitScale(3000, 2000, { x: 0, y: 0, w: 800, h: 400 })).toBe(3.75);
  });

  it('never goes below or above the zoom limits', () => {
    expect(fitScale(100, 100, { x: 0, y: 0, w: 4000, h: 4000 })).toBe(MIN_SCALE);
    expect(fitScale(99999, 99999, { x: 0, y: 0, w: 10, h: 10 })).toBe(MAX_SCALE);
  });
});

describe('zoom about a point', () => {
  it('keeps the content point under the cursor fixed', () => {
    const before = cam({ scale: 1.5, cx: 600, cy: 380 });
    const [x0, y0] = under(before, 730, 210);
    const after = zoomAbout(before, 1.25, 730, 210, STAGE.w, STAGE.h);
    const [x1, y1] = under(after, 730, 210);
    expect(after.scale).toBeCloseTo(1.875, 6);
    expect(x1).toBeCloseTo(x0, 0);
    expect(y1).toBeCloseTo(y0, 0);
  });

  it('switches the camera to manual', () => {
    expect(zoomAbout(cam(), 1.25, 500, 300, STAGE.w, STAGE.h).mode).toBe('manual');
  });

  it('stops at the zoom limits', () => {
    expect(zoomAbout(cam({ scale: MAX_SCALE }), 2, 500, 300, STAGE.w, STAGE.h).scale).toBe(MAX_SCALE);
    expect(zoomAbout(cam({ scale: MIN_SCALE }), 0.5, 500, 300, STAGE.w, STAGE.h).scale).toBe(MIN_SCALE);
  });

  it('turns wheel and pinch steps into a gentle zoom factor', () => {
    expect(wheelFactor(-100, false)).toBeGreaterThan(1);
    expect(wheelFactor(100, false)).toBeLessThan(1);
    expect(wheelFactor(-100, false) * wheelFactor(100, false)).toBeCloseTo(1, 6);
    expect(wheelFactor(-10, true)).toBeGreaterThan(1);
  });
});

describe('pan', () => {
  it('moves the content with the pointer and switches to manual', () => {
    const moved = panBy(cam({ scale: 2 }), 100, -40);
    expect(moved).toMatchObject({ mode: 'manual', cx: 650, cy: 420 });
  });

  it('never lets the building leave the screen', () => {
    const lost = clampCentre(cam({ scale: 2, cx: -5000, cy: 9000 }), STAGE.w, STAGE.h, CANVAS, BUILDING);
    expect(lost.cx).toBeGreaterThanOrEqual(BUILDING.x);
    expect(lost.cy).toBeLessThanOrEqual(BUILDING.y + BUILDING.h);
  });

  it('lets a follow centre on someone outside the building, still inside the scene', () => {
    const boss: [number, number] = [60, 760];
    const centre = (keep: typeof BUILDING): Cam => clampCentre(cam({ scale: 6, cx: boss[0], cy: boss[1] }), STAGE.w, STAGE.h, CANVAS, keep);
    expect(centre(BUILDING).cy).toBe(BUILDING.y + BUILDING.h);
    const c = centre(takingIn(BUILDING, [boss]));
    expect(c.cy).toBeCloseTo(750);
    expect(c.cx).toBeCloseTo(1000 / 2 / 6);
    expect(takingIn(BUILDING, [[500, 400]])).toEqual(BUILDING);
  });

  it('never shows past the edge of the scene when it is bigger than the screen', () => {
    const c = clampCentre(cam({ scale: 2, cx: 120, cy: 120 }), STAGE.w, STAGE.h, CANVAS, BUILDING);
    const { ox, oy } = offsetOf(c, STAGE.w, STAGE.h);
    expect(ox).toBeLessThanOrEqual(0);
    expect(oy).toBeLessThanOrEqual(0);
  });

  it('centres a scene narrower than the screen, and sets a shorter one on the bottom edge (sky fills above)', () => {
    const c = clampCentre(cam({ scale: 0.5, cx: 0, cy: 0 }), STAGE.w, STAGE.h, CANVAS, BUILDING);
    expect(c.cx).toBe(700);
    const { oy } = offsetOf(c, STAGE.w, STAGE.h);
    expect(oy + CANVAS.h * 0.5).toBe(STAGE.h);
  });
});

describe('drag threshold', () => {
  it('treats a wobble under 4 px as a click, and more as a drag', () => {
    expect(DRAG_PX).toBe(4);
    expect(passedThreshold(2, 3)).toBe(false);
    expect(passedThreshold(3, 3)).toBe(true);
    expect(passedThreshold(0, -4)).toBe(true);
  });
});

describe('auto and manual', () => {
  it('returns to auto at the fit framing', () => {
    const back = toAuto(cam({ mode: 'manual', scale: 4, cx: 10, cy: 10 }), { scale: 1.2, cx: 650, cy: 380 });
    expect(back).toEqual({ mode: 'auto', scale: 1.2, cx: 650, cy: 380 });
  });
});

describe('following a clicked person', () => {
  it('zooms in about 2.2x from the fit, within the zoom limits', () => {
    expect(followScale(1)).toBeCloseTo(2.2);
    expect(followScale(4)).toBe(MAX_SCALE);
  });
  it('zooms in and out while following, keeping the follow (wheel and keys change the follow zoom)', () => {
    expect(followScale(1, 3)).toBeCloseTo(3);
    expect(nextFollowZoom(FOLLOW_ZOOM, 1.25)).toBeCloseTo(2.75);
    expect(nextFollowZoom(FOLLOW_ZOOM, 0.5)).toBeCloseTo(1.1);
  });
  it('never zooms a follow out past the fit or in past a close-up', () => {
    expect(nextFollowZoom(1.05, 0.5)).toBe(1);
    expect(nextFollowZoom(6, 4)).toBe(8);
  });
  it('eases toward a target instead of jumping', () => {
    expect(easeTo(1, 3, 0.25)).toBeCloseTo(1.5);
    expect(easeTo(1, 3, 1)).toBe(3);
  });
});
