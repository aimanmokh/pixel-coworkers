import { describe, expect, it } from 'vitest';
import { cameraScale, FIT, frameOffset, stepZoom } from '../src/web/camera';

describe('camera', () => {
  it('uses the largest whole zoom that fits, never blurring below 1x on auto', () => {
    expect(cameraScale(2400, 1400, 1100, 690, 0)).toBe(2);
    expect(cameraScale(1200, 300, 1100, 690, 0)).toBe(1);
  });

  it('keeps a chosen zoom', () => {
    expect(cameraScale(1200, 300, 1100, 690, 0.5)).toBe(0.5);
  });

  it('centres the content when it fits', () => {
    expect(frameOffset(1200, 800, 1100, 690, 1, 0, 0)).toEqual({ ox: 50, oy: 55 });
  });

  it('follows the focus but never shows past the content edge, on whole pixels', () => {
    expect(frameOffset(1200, 300, 1100, 690, 1, 550.4, 345)).toEqual({ ox: 50, oy: -195 });
    expect(frameOffset(600, 300, 1100, 690, 1, 0, 0)).toEqual({ ox: 0, oy: 0 });
    expect(frameOffset(600, 300, 1100, 690, 1, 1100, 690)).toEqual({ ox: -500, oy: -390 });
  });

  it('steps through zoom levels from the current scale', () => {
    expect(stepZoom(1, 1)).toBe(2);
    expect(stepZoom(1, -1)).toBe(0.5);
    expect(stepZoom(0.5, -1)).toBe(0.5);
    expect(stepZoom(4, 1)).toBe(4);
  });

  it('fits the whole office on screen when asked, even below 1x', () => {
    expect(cameraScale(1000, 700, 1344, 752, FIT)).toBe(0.625);
    expect(cameraScale(3000, 2000, 1344, 752, FIT)).toBe(2);
    expect(cameraScale(200, 100, 1344, 752, FIT)).toBe(0.25);
  });
});
