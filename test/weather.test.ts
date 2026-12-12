import { describe, expect, it } from 'vitest';
import { cloudPlace, fallingPoint, weatherFor } from '../src/web/weather';

describe('weather', () => {
  it('is the same all through a three-hour block', () => {
    expect(weatherFor(new Date(2026, 5, 3, 9, 5))).toBe(weatherFor(new Date(2026, 5, 3, 11, 55)));
  });

  it('is mostly clear, sometimes cloudy or rainy', () => {
    const counts = { clear: 0, cloudy: 0, rain: 0, snow: 0 };
    for (let day = 0; day < 365; day++) for (let h = 0; h < 24; h += 3) counts[weatherFor(new Date(2026, 0, 1 + day, h))]++;
    const total = 365 * 8;
    expect(counts.clear / total).toBeGreaterThan(0.6);
    expect(counts.cloudy / total).toBeGreaterThan(0.1);
    expect(counts.rain).toBeGreaterThan(0);
  });

  it('only snows in winter', () => {
    for (let day = 0; day < 365; day++) {
      for (let h = 0; h < 24; h += 3) {
        const d = new Date(2026, 0, 1 + day, h);
        if (weatherFor(d) === 'snow') expect([11, 0, 1]).toContain(d.getMonth());
      }
    }
  });
});

describe('weather particles', () => {
  it('keeps every drop and cloud on screen at any time', () => {
    for (const now of [0, 1234, 9.9e7, 1.7e12]) {
      for (let i = 0; i < 128; i++) {
        const [x, y] = fallingPoint(i, now, 0.25, 640, 400);
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThan(640);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThan(400);
        const c = cloudPlace(i, now, 640, 150);
        expect(c.y).toBeGreaterThanOrEqual(18);
        expect(c.x).toBeGreaterThanOrEqual(-120);
      }
    }
  });
});

describe('clouds in frame', () => {
  it('float in the band of sky the fit view shows, above the skyline tops', async () => {
    const { CLOUD_BAND } = await import('../src/web/weather');
    for (let i = 0; i < 8; i++) {
      const { y } = cloudPlace(i, 5000, 1328, 150);
      expect(y - 10).toBeGreaterThanOrEqual(150 - CLOUD_BAND.above - 10);
      expect(y + 8).toBeLessThanOrEqual(150 - 48);
    }
  });
});
