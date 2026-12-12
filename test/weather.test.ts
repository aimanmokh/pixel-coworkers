import { describe, expect, it } from 'vitest';
import { weatherFor } from '../src/web/weather';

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
