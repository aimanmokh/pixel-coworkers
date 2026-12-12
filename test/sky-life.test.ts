import { describe, expect, it } from 'vitest';
import { moonLit, moonPhase, skylineVariant, STAR_BAND, starAt, STAR_COUNT } from '../src/web/iso-sky';
import { birdHour, cloudColours, twinkleOn } from '../src/web/sky-life';
import { HORIZON } from '../src/web/iso-atmosphere';

describe('the sky over the street', () => {
  it('shows the moon in its real phase', () => {
    expect(moonPhase(new Date(Date.UTC(2000, 0, 6, 18, 14)))).toBeCloseTo(0, 3);
    expect(moonPhase(new Date(Date.UTC(2024, 0, 25, 17, 54)))).toBeCloseTo(0.5, 1);
    expect(moonLit(0.9, 0.25)).toBe(true);
    expect(moonLit(-0.9, 0.25)).toBe(false);
    expect(moonLit(-0.9, 0.75)).toBe(true);
    expect(moonLit(0, 0.01)).toBe(false);
    expect(moonLit(0.99, 0.5)).toBe(true);
  });

  it('keeps stars in the sky band, clear of the skyline', () => {
    for (let i = 0; i < STAR_COUNT; i++) {
      const { y } = starAt(i);
      expect(y).toBeGreaterThanOrEqual(STAR_BAND.top);
      expect(y).toBeLessThan(HORIZON - 48);
    }
  });

  it('twinkles about one star in five, each on its own beat', () => {
    const twinklers = Array.from({ length: STAR_COUNT }, (_, i) => twinkleOn(i, 0)).filter((v) => v !== null);
    expect(twinklers.length).toBeGreaterThan(8);
    expect(twinklers.length).toBeLessThan(35);
  });

  it('never lights clouds white at night', () => {
    expect(cloudColours('cloudy', true).body).not.toBe(cloudColours('cloudy', false).body);
    expect(parseInt(cloudColours('cloudy', true).body.slice(1, 3), 16)).toBeLessThan(0x60);
  });

  it('mixes skyline strips irregularly, never a strict a/b rhythm', () => {
    const seq = Array.from({ length: 12 }, (_, i) => skylineVariant('iso-skyline-near', i));
    const alternating = seq.every((v, i) => v === i % 2);
    expect(alternating).toBe(false);
    expect(new Set(seq).size).toBe(2);
  });

  it('sends birds over at dawn and dusk only', () => {
    expect(birdHour(7)).toBe(true);
    expect(birdHour(18)).toBe(true);
    expect(birdHour(13)).toBe(false);
    expect(birdHour(23)).toBe(false);
  });
});
