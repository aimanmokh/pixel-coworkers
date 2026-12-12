import { describe, expect, it } from 'vitest';
import { buildingRect, fitRect } from '../src/web/camera-frame';
import { groundPoint } from '../src/web/iso-proj';
import { BUS_DOOR_OFFSETS, BUS_STOP_X, NEAR_LANE_Y, SHELTER } from '../src/web/street-layout';

describe('the fit view', () => {
  const fit = fitRect();
  const inside = ([x, y]: [number, number]): boolean => x >= fit.x && x <= fit.x + fit.w && y >= fit.y && y <= fit.y + fit.h;

  it('takes in the shelter and the stopped bus as far as its middle door', () => {
    expect(inside(groundPoint(SHELTER.x, SHELTER.y + SHELTER.h))).toBe(true);
    expect(inside(groundPoint(BUS_STOP_X + BUS_DOOR_OFFSETS[0], NEAR_LANE_Y + 1.25))).toBe(true);
  });

  it('stays tight on the building: under a tenth wider than building plus a tile', () => {
    const b = buildingRect();
    expect(fit.w).toBeLessThan((b.w + 64) * 1.1);
    expect(fit.h).toBe(b.h + 32);
  });
});
