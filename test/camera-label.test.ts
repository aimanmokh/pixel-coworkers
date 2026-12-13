import { describe, expect, it } from 'vitest';
import { cameraLabel } from '../src/web/camera-label';

describe('the camera badge reads one way in every mode (PPL-15)', () => {
  it('names who is followed and how to stop', () => {
    expect(cameraLabel('auto', true, 'Haris')).toBe('Follow · Haris · Esc');
  });

  it('says how to get back from manual', () => {
    expect(cameraLabel('manual', false, '')).toBe('Manual · 1 for auto');
  });

  it('says how to take over from auto', () => {
    expect(cameraLabel('auto', false, '')).toBe('Auto · drag to look');
  });

  it('keeps the format when the followed name is unknown', () => {
    expect(cameraLabel('auto', true, '')).toBe('Follow · Esc');
  });

  it('every label is "MODE · hint" pieces', () => {
    for (const l of [cameraLabel('auto', true, 'Ann'), cameraLabel('manual', false, ''), cameraLabel('auto', false, '')]) expect(l.split(' · ').length).toBeGreaterThanOrEqual(2);
  });
});
