import { describe, expect, it } from 'vitest';
import { isAutumn, litByLamp, PUDDLES } from '../src/web/ground-weather';
import { CROSSING, groundKind } from '../src/web/street-layout';

describe('weather on the ground', () => {
  it('lays puddles in the gutters and pavement dips, never on the crossing', () => {
    expect(PUDDLES.length).toBeGreaterThan(10);
    for (const p of PUDDLES) {
      expect(p.x >= CROSSING.from - 1 && p.x <= CROSSING.to + 2).toBe(false);
      expect(['road', 'sidewalk', 'kerb', 'kerb-far']).toContain(groundKind(Math.floor(p.x), Math.floor(p.y)));
    }
  });

  it('puts the lamps into some puddles at night', () => {
    expect(PUDDLES.some(litByLamp)).toBe(true);
    expect(PUDDLES.every(litByLamp)).toBe(false);
  });

  it('knows autumn', () => {
    expect(isAutumn(9)).toBe(true);
    expect(isAutumn(11)).toBe(false);
  });
});
