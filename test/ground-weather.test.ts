import { describe, expect, it } from 'vitest';
import { isAutumn, litByLamp, PUDDLES, snowSurface } from '../src/web/ground-weather';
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

describe('snow on the ground keeps its value structure', () => {
  const lum = (hex: string): number => {
    const n = parseInt(hex.slice(1), 16);
    return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255);
  };
  const blue = (hex: string): number => (parseInt(hex.slice(1), 16) & 255) - (parseInt(hex.slice(1), 16) >> 16);

  it('keeps the pavement clearly darker and bluer than the snowfield, by day and night', () => {
    for (const night of [false, true]) {
      const field = snowSurface('grass', night)!;
      for (const kind of ['sidewalk', 'paving'] as const) {
        const path = snowSurface(kind, night)!;
        expect(lum(field) - lum(path)).toBeGreaterThan(night ? 15 : 40);
        expect(blue(path)).toBeGreaterThan(blue(field) - 1);
        expect(blue(path)).toBeGreaterThan(0);
      }
    }
  });

  it('leaves the salted road clear', () => {
    expect(snowSurface('road', false)).toBeNull();
    expect(snowSurface('crossing', true)).toBeNull();
  });
});
