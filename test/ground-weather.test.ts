import { describe, expect, it } from 'vitest';
import { isAutumn, litByLamp, PUDDLES, snowSurface } from '../src/web/ground-weather';
import { CROSSING, groundKind } from '../src/web/street-layout';

describe('weather on the ground', () => {
  it('lays puddles in the gutters, pavement dips and garden paving, never on the crossing', () => {
    expect(PUDDLES.length).toBeGreaterThan(10);
    for (const p of PUDDLES) {
      expect(p.x >= CROSSING.from - 1 && p.x <= CROSSING.to + 2).toBe(false);
      expect(['road', 'sidewalk', 'kerb', 'kerb-far', 'paving']).toContain(groundKind(Math.floor(p.x), Math.floor(p.y)));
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

describe('trodden ways through the snow (SITE-04, SITE-F03)', () => {
  it('walks the garden walk along y and the pavements, branch and plaza along x; the lawn is untrodden', async () => {
    const { treadAxis } = await import('../src/web/ground-weather');
    const { SITE_PATHS } = await import('../src/web/site-garden');
    const { PAVEMENT, BUILDING } = await import('../src/web/street-layout');
    const walk = SITE_PATHS[0]!;
    expect(treadAxis(walk.x, walk.y + 5)).toBe('y');
    expect(treadAxis(SITE_PATHS[1]!.x, SITE_PATHS[1]!.y)).toBe('x');
    expect(treadAxis(10, PAVEMENT.from)).toBe('x');
    expect(treadAxis(BUILDING.x0 - 6, BUILDING.y0 + 4)).toBeNull();
  }, 60_000);
});

describe('rain on the garden (SITE-17)', () => {
  it('leaves puddles on the garden walk, its branch and the plaza, all on the paving', async () => {
    const { PUDDLES } = await import('../src/web/ground-weather');
    const { SITE_PATHS } = await import('../src/web/site-garden');
    const { groundKind } = await import('../src/web/street-layout');
    const onPaths = PUDDLES.filter((p) => SITE_PATHS.some((r) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h));
    expect(onPaths.length).toBeGreaterThanOrEqual(6);
    for (const p of onPaths) expect(groundKind(Math.floor(p.x), Math.floor(p.y))).toBe('paving');
  }, 60_000);
});

describe('weather on the terrace deck (BACK-15)', () => {
  it('lays snow over the boards in snow, darkens them in the wet, and leaves them alone when dry', async () => {
    const { deckWeatherLook } = await import('../src/web/ground-weather');
    expect(deckWeatherLook(false, 0)).toBeNull();
    const snow = deckWeatherLook(true, 0)!;
    expect(snow.cover).not.toBeNull();
    const wet = deckWeatherLook(false, 1)!;
    expect(wet.cover).toBeNull();
    expect(wet.wet).toBeGreaterThan(0);
    expect(deckWeatherLook(false, 0.6)!.wet).toBeLessThan(wet.wet);
  }, 60_000);
});
