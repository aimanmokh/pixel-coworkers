import { afterEach, describe, expect, it } from 'vitest';
import { DOOR } from '../src/core/building';
import { layerAt, splitOutdoors, type Walker } from '../src/web/outdoor-items';
import { BUILDING, PAVEMENT, streetDepth } from '../src/web/street-layout';
import { resetSite, SITES } from './helpers/sites';

afterEach(resetSite);
const draw = (): void => undefined;
const walker = (x: number, y: number, flat = false): Walker => ({ at: [x, y], depth: x + y, draw, ...(flat ? { flat } : {}) });

describe('where someone on foot is drawn', () => {
  it.each(SITES.map((s) => [s.name, s] as const))('with the office inside and in the door drum, with the street past it: %s', (_n, site) => {
    site.apply();
    expect(layerAt(DOOR.x + 0.5, DOOR.y - 1)).toBe('office');
    expect(layerAt(DOOR.x + 1, DOOR.y + 1.2)).toBe('office');
    expect(layerAt(DOOR.x + 1, PAVEMENT.from + 0.5)).toBe('front');
    expect(layerAt(BUILDING.x1 + 5, BUILDING.y0 + 8)).toBe('front');
    expect(layerAt(BUILDING.x0 - 6, BUILDING.y1 - 1)).toBe('back');
  });

  it('sorts among the street by the feet, with a marker on the ground under whoever stands there', () => {
    const at = [DOOR.x + 1, PAVEMENT.from + 0.5] as const;
    const { office, front, back } = splitOutdoors([walker(3, 5), walker(...at), walker(...at, true)]);
    expect([office.length, front.length, back.length]).toEqual([1, 2, 0]);
    expect(front[0]!.depth).toBe(streetDepth(at[0] - 0.3, at[1] - 0.3, 0.6, 0.6));
    expect(front[1]!.depth).toBeLessThan(front[0]!.depth);
  });
});
