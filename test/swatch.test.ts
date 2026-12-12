import { describe, expect, it } from 'vitest';
import { displaySwatch, hueOf, isAlarmHue } from '../src/web/swatch';
import { STATUS_COLOURS } from '../src/web/status-tone';

describe('roster and tag swatches (round 2 colour review)', () => {
  it('reads hue from a hex colour', () => {
    expect(hueOf('#ff0000')).toBeCloseTo(0);
    expect(hueOf('#00ff00')).toBeCloseTo(120);
    expect(hueOf('#0000ff')).toBeCloseTo(240);
  });

  it('treats saturated reds, corals, pinks and oranges as alarm hues', () => {
    for (const c of ['#e5484d', '#ff7f6e', '#f06292', '#e07a3a', '#d94f70', STATUS_COLOURS.needs]) expect(isAlarmHue(c)).toBe(true);
    for (const c of ['#3a7bd5', '#2e9e6a', '#6d5acd', '#8a7f74', '#ece7f5']) expect(isAlarmHue(c)).toBe(false);
  });

  it('moves alarm-coloured shirts out of the red and amber band, keeps others as they are', () => {
    for (const c of ['#e5484d', '#ff7f6e', '#f06292', '#e07a3a']) {
      const out = displaySwatch(c);
      expect(isAlarmHue(out)).toBe(false);
      expect(out).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(displaySwatch('#3a7bd5')).toBe('#3a7bd5');
    expect(displaySwatch('#8a7f74')).toBe('#8a7f74');
  });

  it('keeps distinct alarm shirts distinct after the move', () => {
    expect(displaySwatch('#e5484d')).not.toBe(displaySwatch('#f06292'));
  });
});
