import { describe, expect, it } from 'vitest';
import { STATUS_COLOURS, toneOf } from '../src/web/status-tone';
import { hueOf } from '../src/web/swatch';

const base = { waiting: false, act: null, failStreak: 0 } as const;

describe('status tones', () => {
  it('reserves one colour per state (report-colour.md)', () => {
    expect(STATUS_COLOURS).toEqual({ working: '#3ccf7a', reading: '#4ea8de', needs: '#ffb224', thinking: '#8b7cf6', error: '#e5484d', idle: '#7d7a8c' });
  });

  it('shows thinking in violet, never red', () => {
    expect(toneOf({ ...base, act: 'think' })).toBe('thinking');
    expect(toneOf({ ...base, act: 'plan' })).toBe('thinking');
    expect(STATUS_COLOURS[toneOf({ ...base, act: 'think' })]).not.toBe(STATUS_COLOURS.error);
  });

  it('shows reading and talking in blue, writing code in green', () => {
    for (const act of ['read', 'browse', 'speak', 'message', 'report', 'note']) expect(toneOf({ ...base, act })).toBe('reading');
    expect(toneOf({ ...base, act: 'type' })).toBe('working');
    expect(toneOf({ ...base, act: 'bash' })).toBe('working');
  });

  it('keeps needs-you amber far from fail red', () => {
    const gap = Math.abs(hueOf(STATUS_COLOURS.needs) - hueOf(STATUS_COLOURS.error));
    expect(Math.min(gap, 360 - gap)).toBeGreaterThan(30);
  });

  it('needs you wins over everything, then errors, then work', () => {
    expect(toneOf({ waiting: true, act: 'think', failStreak: 3 })).toBe('needs');
    expect(toneOf({ ...base, act: 'type', failStreak: 2 })).toBe('error');
    expect(toneOf({ ...base, act: 'type' })).toBe('working');
    expect(toneOf(base)).toBe('idle');
  });
});
