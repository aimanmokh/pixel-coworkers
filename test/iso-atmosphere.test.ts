import { describe, expect, it } from 'vitest';
import { withAlpha } from '../src/web/iso-atmosphere';

describe('atmosphere colours', () => {
  it('adds alpha to the sky colours the sky gradient produces', () => {
    expect(withAlpha('rgb(191,227,244)', 0.5)).toBe('rgba(191,227,244,0.5)');
    expect(withAlpha('#1c2448', 0)).toBe('rgba(28,36,72,0)');
  });
});
