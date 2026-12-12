import { describe, expect, it } from 'vitest';
import { STATUS_COLOURS, toneOf } from '../src/web/status-tone';

const base = { waiting: false, act: null, failStreak: 0 } as const;

describe('status tones', () => {
  it('reserves one colour per state (report-colour.md)', () => {
    expect(STATUS_COLOURS).toEqual({ working: '#3ccf7a', needs: '#ffb224', thinking: '#8b7cf6', error: '#e5484d', idle: '#7d7a8c' });
  });

  it('shows thinking in violet, never red', () => {
    expect(toneOf({ ...base, act: 'think' })).toBe('thinking');
    expect(toneOf({ ...base, act: 'plan' })).toBe('thinking');
    expect(STATUS_COLOURS[toneOf({ ...base, act: 'think' })]).not.toBe(STATUS_COLOURS.error);
  });

  it('needs you wins over everything, then errors, then work', () => {
    expect(toneOf({ waiting: true, act: 'think', failStreak: 3 })).toBe('needs');
    expect(toneOf({ ...base, act: 'type', failStreak: 2 })).toBe('error');
    expect(toneOf({ ...base, act: 'type' })).toBe('working');
    expect(toneOf(base)).toBe('idle');
  });
});
