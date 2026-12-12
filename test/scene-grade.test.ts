import { describe, expect, it } from 'vitest';
import { lampLevel, overcastSky, sceneGrade } from '../src/web/scene-grade';
import { skyColoursAt } from '../src/web/sky-colours';
import { hexChannels } from '../src/web/pixel-light';

const lum = (hex: string): number => {
  const [r, g, b] = hexChannels(hex);
  return 0.3 * r + 0.59 * g + 0.11 * b;
};
const chroma = (hex: string): number => Math.max(...hexChannels(hex)) - Math.min(...hexChannels(hex));

describe('scene grade: clear day and night stay as they are', () => {
  it('leaves a clear noon untouched, with the full sun', () => {
    const g = sceneGrade(13, 'clear');
    expect(g.outdoor).toBeNull();
    expect(g.indoor).toBeNull();
    expect(g.sun).toBe('full');
    expect(g.sky).toEqual(skyColoursAt(13));
    expect(g.lamps).toBe(0);
    expect(g.drops + g.flakes).toBe(0);
  });

  it('never grades the night (the night pass owns it) and keeps the lamps fully on', () => {
    for (const w of ['clear', 'cloudy', 'rain', 'snow'] as const) {
      const g = sceneGrade(21, w);
      expect(g.outdoor).toBeNull();
      expect(g.indoor).toBeNull();
      expect(g.ground).toBeNull();
      expect(g.lamps).toBe(1);
    }
  });
});

describe('scene grade: dusk and dawn', () => {
  it('warms and darkens the whole scene at dusk, more as night nears', () => {
    const early = sceneGrade(17.5, 'clear').outdoor!;
    const late = sceneGrade(19, 'clear').outdoor!;
    for (const c of [early, late]) {
      const [r, , b] = hexChannels(c);
      expect(r).toBeGreaterThan(b);
    }
    expect(lum(late)).toBeLessThan(lum(early));
    expect(sceneGrade(19.2, 'clear').outdoor).not.toBeNull();
  });

  it('warms the dawn too, and fades out by mid-morning', () => {
    const [r, , b] = hexChannels(sceneGrade(7, 'clear').outdoor!);
    expect(r).toBeGreaterThan(b);
    expect(sceneGrade(9, 'clear').outdoor).toBeNull();
  });

  it('keeps the inside lighter than the outside (the lights are on)', () => {
    const g = sceneGrade(19, 'clear');
    expect(lum(g.indoor!)).toBeGreaterThan(lum(g.outdoor!));
  });

  it('fades the street lamps in from dusk', () => {
    expect(lampLevel(16, 'clear')).toBe(0);
    expect(lampLevel(18.5, 'clear')).toBeGreaterThan(0);
    expect(lampLevel(18.5, 'clear')).toBeLessThan(1);
    expect(lampLevel(19, 'clear')).toBeGreaterThanOrEqual(0.75);
    expect(lampLevel(12, 'clear')).toBe(0);
    expect(lampLevel(6, 'clear')).toBe(1);
  });
});

describe('scene grade: rain', () => {
  const g = sceneGrade(16, 'rain');

  it('hides the sun behind an overcast grey sky', () => {
    expect(g.sun).toBe('none');
    expect(g.stars).toBe(false);
    const clear = skyColoursAt(16);
    expect(chroma(g.sky.top)).toBeLessThan(chroma(clear.top) / 2);
    expect(lum(g.sky.top)).toBeLessThan(lum(clear.top));
  });

  it('lays a cool grey multiply over the scene and darkens the wet ground', () => {
    const [r, , b] = hexChannels(g.outdoor!);
    expect(b).toBeGreaterThanOrEqual(r);
    expect(lum(g.outdoor!)).toBeLessThan(lum(sceneGrade(16, 'cloudy').outdoor!));
    expect(g.ground).not.toBeNull();
  });

  it('shows a wet sheen, dense streaks and early street lamps', () => {
    expect(g.sheen).toBeGreaterThan(0);
    expect(g.drops).toBeGreaterThanOrEqual(200);
    expect(g.lamps).toBeGreaterThanOrEqual(0.5);
  });
});

describe('scene grade: snow and cloud', () => {
  it('snow: no sun, a pale overcast lighter than rain, visible flakes, dry ground', () => {
    const g = sceneGrade(13, 'snow');
    expect(g.sun).toBe('none');
    expect(lum(g.sky.top)).toBeGreaterThan(lum(sceneGrade(13, 'rain').sky.top));
    expect(g.flakes).toBeGreaterThanOrEqual(150);
    expect(g.sheen).toBe(0);
    expect(g.outdoor).not.toBeNull();
  });

  it('cloud only dims the sun and greys the sky a little', () => {
    const g = sceneGrade(13, 'cloudy');
    expect(g.sun).toBe('dim');
    expect(chroma(g.sky.top)).toBeLessThan(chroma(skyColoursAt(13).top));
    expect(chroma(g.sky.top)).toBeGreaterThan(chroma(sceneGrade(13, 'rain').sky.top));
  });

  it('overcast keeps a clear sky as it is', () => {
    expect(overcastSky(skyColoursAt(10), 'clear')).toEqual(skyColoursAt(10));
  });
});
