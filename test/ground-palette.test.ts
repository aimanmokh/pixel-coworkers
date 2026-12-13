import { describe, expect, it } from 'vitest';
import { GROUND_TARGETS, rekey } from '../src/web/ground-palette';

describe('ground palette', () => {
  it('moves the commonest colour onto the target and keeps the ratios of the rest', () => {
    const map = rekey(
      [
        { hex: '#6f9a5c', count: 400 },
        { hex: '#7fae6a', count: 30 },
        { hex: '#5b8048', count: 20 },
      ],
      '#5a9a52',
    );
    expect(map.get('#6f9a5c')).toBe('#5a9a52');
    const [lighter, darker] = [map.get('#7fae6a')!, map.get('#5b8048')!];
    expect(parseInt(lighter.slice(3, 5), 16)).toBeGreaterThan(0x9a);
    expect(parseInt(darker.slice(3, 5), 16)).toBeLessThan(0x9a);
  });

  it('clamps colours that would overflow', () => {
    expect(rekey([{ hex: '#202020', count: 9 }, { hex: '#ffffff', count: 1 }], '#808080').get('#ffffff')).toBe('#ffffff');
  });

  it('caps how much brighter a speck may be than its tile, for a calm night lawn', () => {
    expect(rekey([{ hex: '#404040', count: 9 }, { hex: '#ffffff', count: 1 }], '#202020', 1.3).get('#ffffff')).toBe('#2a2a2a');
  });

  it('uses the colour judge night ground', () => {
    expect(GROUND_TARGETS.night['iso-grass']).toBe('#1e2b36');
    expect(GROUND_TARGETS.night['iso-road']).toBe('#1d2030');
    expect(GROUND_TARGETS.day['iso-grass']).toBe('#5a9a52');
  });
});

describe('the lawn through the year (SITE-07)', () => {
  it('turns a drier, duller green in winter by day', () => {
    const ch = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const sat = (hex: string): number => Math.max(...ch(hex)) - Math.min(...ch(hex));
    const winter = GROUND_TARGETS.winter['iso-grass']!;
    expect(winter).not.toBe(GROUND_TARGETS.day['iso-grass']);
    expect(sat(winter)).toBeLessThan(sat(GROUND_TARGETS.day['iso-grass']!));
    expect(ch(winter)[0]!).toBeGreaterThan(ch(GROUND_TARGETS.day['iso-grass']!)[0]!);
  });
});

