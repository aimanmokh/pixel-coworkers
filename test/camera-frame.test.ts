import { describe, expect, it } from 'vitest';
import { buildingRect, fitRect } from '../src/web/camera-frame';
import { groundPoint, ISO_H, ISO_W } from '../src/web/iso-proj';
import { BUS_DOOR_OFFSETS, BUS_STOP_X, NEAR_LANE_Y, SHELTER } from '../src/web/street-layout';

describe('the fit view', () => {
  const fit = fitRect();
  const inside = ([x, y]: [number, number]): boolean => x >= fit.x && x <= fit.x + fit.w && y >= fit.y && y <= fit.y + fit.h;

  it('takes in the shelter and the stopped bus as far as its middle door', () => {
    expect(inside(groundPoint(SHELTER.x, SHELTER.y + SHELTER.h))).toBe(true);
    expect(inside(groundPoint(BUS_STOP_X + BUS_DOOR_OFFSETS[0], NEAR_LANE_Y + 1.25))).toBe(true);
  });

  it('stays tight on the building: a tile of pavement round it, widened only as far as the bus at its stop', () => {
    const b = buildingRect();
    expect(fit.h).toBe(b.h + 32);
    expect(fit.x + fit.w).toBe(b.x + b.w + 32);
    const [busX] = groundPoint(BUS_STOP_X, NEAR_LANE_Y + 1.25);
    expect(fit.x).toBeGreaterThanOrEqual(Math.min(b.x - 32, busX - 16));
  });

  it('fits inside the picture, so the fit view never shows past its edges', () => {
    expect(fit.x).toBeGreaterThanOrEqual(0);
    expect(fit.y).toBeGreaterThanOrEqual(0);
    expect(fit.x + fit.w).toBeLessThanOrEqual(ISO_W);
    expect(fit.y + fit.h).toBeLessThanOrEqual(ISO_H);
  });
});
