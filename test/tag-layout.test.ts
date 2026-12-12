import { describe, expect, it } from 'vitest';
import { clearSpot, type TagBox } from '../src/web/overlay';

describe('name tags', () => {
  it('stack instead of covering each other', () => {
    const taken: TagBox[] = [];
    const a = clearSpot(100, 50, 80, 14, taken);
    const b = clearSpot(120, 52, 80, 14, taken);
    const c = clearSpot(300, 50, 80, 14, taken);
    expect(a).toBe(50);
    expect(b).toBeGreaterThanOrEqual(64);
    expect(c).toBe(50);
  });
});
